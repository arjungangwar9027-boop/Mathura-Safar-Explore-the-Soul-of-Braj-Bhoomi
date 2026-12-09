import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { serializePlaceRow, serializeTripPlanRow } from '../utils/serializers.ts';

interface IncomingTripPlan {
  id?: number;
  client_sync_id?: string | null;
  title?: string;
  start_date?: string | null;
  end_date?: string | null;
  duration_days?: number;
  days?: unknown[];
  updated_at?: string;
}

interface IncomingSuggestion {
  client_sync_id?: string | null;
  name?: string;
  hindi_name?: string | null;
  area?: string | null;
  district?: string | null;
  state?: string | null;
  category?: string | null;
  description?: string | null;
  source_url?: string | null;
  note?: string;
}

export function syncOfflineData(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required for synchronization.' });
    return;
  }

  const userId = req.user.user_id;
  const {
    saved_place_ids = [],
    deleted_saved_place_ids = [],
    trip_plans = [],
    suggestions = [],
  } = req.body || {};

  const tx = db.transaction(() => {
    // 1. Saved places: process explicit deletions first, then INSERT OR IGNORE valid place IDs
    if (Array.isArray(deleted_saved_place_ids)) {
      const delStmt = db.prepare('DELETE FROM saved_places WHERE user_id = ? AND place_id = ?');
      for (const rawId of deleted_saved_place_ids) {
        const pid = Number(rawId);
        if (Number.isInteger(pid) && pid > 0) {
          delStmt.run(userId, pid);
        }
      }
    }

    if (Array.isArray(saved_place_ids)) {
      const checkPlace = db.prepare('SELECT id FROM places WHERE id = ?');
      const insSaved = db.prepare(
        'INSERT OR IGNORE INTO saved_places (user_id, place_id) VALUES (?, ?)'
      );
      for (const rawId of saved_place_ids) {
        const pid = Number(rawId);
        if (Number.isInteger(pid) && pid > 0 && checkPlace.get(pid)) {
          insSaved.run(userId, pid);
        }
      }
    }

    // 2. Trip plans: match by id (owned by user) or client_sync_id, compare updated_at timestamps
    if (Array.isArray(trip_plans)) {
      for (const rawPlan of trip_plans as IncomingTripPlan[]) {
        if (!rawPlan || typeof rawPlan.title !== 'string' || !rawPlan.title.trim()) {
          continue;
        }
        const incomingUpdated =
          typeof rawPlan.updated_at === 'string' && !Number.isNaN(Date.parse(rawPlan.updated_at))
            ? rawPlan.updated_at
            : new Date().toISOString();

        const syncId =
          typeof rawPlan.client_sync_id === 'string' && rawPlan.client_sync_id.trim()
            ? rawPlan.client_sync_id.trim().slice(0, 120)
            : null;

        let existing: Record<string, unknown> | undefined;
        if (typeof rawPlan.id === 'number' && Number.isInteger(rawPlan.id) && rawPlan.id > 0) {
          existing = db
            .prepare('SELECT * FROM trip_plans WHERE id = ? AND user_id = ?')
            .get(rawPlan.id, userId) as Record<string, unknown> | undefined;
        }
        if (!existing && syncId) {
          existing = db
            .prepare('SELECT * FROM trip_plans WHERE client_sync_id = ? AND user_id = ?')
            .get(syncId, userId) as Record<string, unknown> | undefined;
        }

        const safeDays = Array.isArray(rawPlan.days) ? rawPlan.days : [];
        const duration = Math.max(1, Number(rawPlan.duration_days) || safeDays.length || 1);

        if (existing) {
          const existingMs = Date.parse(String(existing.updated_at || '')) || 0;
          const incomingMs = Date.parse(incomingUpdated) || 0;
          if (incomingMs > existingMs) {
            db.prepare(
              `UPDATE trip_plans
               SET title = ?, start_date = ?, end_date = ?, duration_days = ?, days_json = ?, updated_at = ?
               WHERE id = ? AND user_id = ?`
            ).run(
              rawPlan.title.trim().slice(0, 140),
              rawPlan.start_date || null,
              rawPlan.end_date || null,
              duration,
              JSON.stringify(safeDays),
              incomingUpdated,
              Number(existing.id),
              userId
            );
          }
        } else {
          const finalSyncId =
            syncId || `sync-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          db.prepare(
            `INSERT OR IGNORE INTO trip_plans (
              client_sync_id, user_id, title, start_date, end_date, duration_days, days_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            finalSyncId,
            userId,
            rawPlan.title.trim().slice(0, 140),
            rawPlan.start_date || null,
            rawPlan.end_date || null,
            duration,
            JSON.stringify(safeDays),
            incomingUpdated
          );
        }
      }
    }

    // 3. Suggestions: deduplicate by client_sync_id or (user_id, LOWER(name))
    if (Array.isArray(suggestions)) {
      for (const sug of suggestions as IncomingSuggestion[]) {
        if (!sug || typeof sug.name !== 'string' || !sug.name.trim() || !sug.note?.trim()) {
          continue;
        }
        const trimmedName = sug.name.trim().slice(0, 140);
        const syncId =
          typeof sug.client_sync_id === 'string' && sug.client_sync_id.trim()
            ? sug.client_sync_id.trim().slice(0, 120)
            : null;

        const duplicateBySync = syncId
          ? db.prepare('SELECT id FROM suggestions WHERE client_sync_id = ?').get(syncId)
          : undefined;
        const duplicateByName = db
          .prepare('SELECT id FROM suggestions WHERE user_id = ? AND LOWER(name) = LOWER(?)')
          .get(userId, trimmedName);

        if (!duplicateBySync && !duplicateByName) {
          db.prepare(
            `INSERT INTO suggestions (
              client_sync_id, user_id, name, hindi_name, area, district, state,
              category, description, source_url, note, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review')`
          ).run(
            syncId || `sug-sync-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            userId,
            trimmedName,
            sug.hindi_name || null,
            sug.area || null,
            sug.district || 'Mathura',
            sug.state || 'Uttar Pradesh',
            sug.category || null,
            sug.description || null,
            sug.source_url || null,
            sug.note.trim().slice(0, 1000)
          );
        }
      }
    }
  });

  tx();

  const savedRows = db
    .prepare(
      `SELECT p.*, sp.saved_at
       FROM saved_places sp
       INNER JOIN places p ON p.id = sp.place_id
       WHERE sp.user_id = ?
       ORDER BY sp.saved_at DESC`
    )
    .all(userId) as Record<string, unknown>[];

  const tripRows = db
    .prepare('SELECT * FROM trip_plans WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
    .all(userId) as Record<string, unknown>[];

  const suggestionRows = db
    .prepare('SELECT * FROM suggestions WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(userId);

  res.json({
    synced: true,
    timestamp: new Date().toISOString(),
    saved_places: savedRows.map((r) => ({
      ...serializePlaceRow(r),
      saved_at: String(r.saved_at),
    })),
    trip_plans: tripRows.map(serializeTripPlanRow),
    suggestions: suggestionRows,
  });
}
