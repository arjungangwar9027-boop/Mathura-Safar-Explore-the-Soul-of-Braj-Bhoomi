import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { isNonEmptyString } from '../middleware/validateRequest.ts';
import { serializeTripPlanRow } from '../utils/serializers.ts';

export function listTripPlans(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const rows = db
    .prepare('SELECT * FROM trip_plans WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
    .all(req.user.user_id) as Record<string, unknown>[];

  res.json({
    trip_plans: rows.map(serializeTripPlanRow),
  });
}

export function getTripPlanById(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid trip plan ID.' });
    return;
  }

  const row = db
    .prepare('SELECT * FROM trip_plans WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Trip plan not found.' });
    return;
  }

  if (String(row.user_id) !== req.user.user_id) {
    res.status(403).json({ error: 'Forbidden: You do not own this trip plan.' });
    return;
  }

  res.json({ trip_plan: serializeTripPlanRow(row) });
}

export function createTripPlan(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { title, start_date, end_date, duration_days, days, client_sync_id } = req.body || {};

  if (!isNonEmptyString(title, 140)) {
    res.status(400).json({ error: 'Trip plan title is required (1–140 characters).' });
    return;
  }

  const safeDays = Array.isArray(days) ? days : [{ day: 1, title: 'Day 1', stops: [] }];
  const safeDuration = Math.max(1, Number(duration_days) || safeDays.length || 1);
  const nowIso = new Date().toISOString();
  const syncId =
    typeof client_sync_id === 'string' && client_sync_id.trim()
      ? client_sync_id.trim().slice(0, 120)
      : `trip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const existingBySync = db
    .prepare('SELECT * FROM trip_plans WHERE client_sync_id = ?')
    .get(syncId) as Record<string, unknown> | undefined;

  if (existingBySync) {
    if (String(existingBySync.user_id) !== req.user.user_id) {
      res.status(403).json({ error: 'Forbidden sync identifier.' });
      return;
    }
    res.status(200).json({ trip_plan: serializeTripPlanRow(existingBySync) });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO trip_plans (client_sync_id, user_id, title, start_date, end_date, duration_days, days_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      syncId,
      req.user.user_id,
      title.trim(),
      typeof start_date === 'string' && start_date.trim() ? start_date.trim() : null,
      typeof end_date === 'string' && end_date.trim() ? end_date.trim() : null,
      safeDuration,
      JSON.stringify(safeDays),
      nowIso
    );

  const created = db
    .prepare('SELECT * FROM trip_plans WHERE id = ?')
    .get(result.lastInsertRowid) as Record<string, unknown>;

  res.status(201).json({ trip_plan: serializeTripPlanRow(created) });
}

export function updateTripPlan(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid trip plan ID.' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM trip_plans WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Trip plan not found.' });
    return;
  }

  if (String(existing.user_id) !== req.user.user_id) {
    res.status(403).json({ error: 'Forbidden: You do not own this trip plan.' });
    return;
  }

  const { title, start_date, end_date, duration_days, days } = req.body || {};
  const nextTitle = isNonEmptyString(title, 140) ? title.trim() : String(existing.title);
  const nextStart =
    start_date === null
      ? null
      : typeof start_date === 'string'
        ? start_date.trim() || null
        : (existing.start_date as string | null);
  const nextEnd =
    end_date === null
      ? null
      : typeof end_date === 'string'
        ? end_date.trim() || null
        : (existing.end_date as string | null);
  const nextDaysJson = Array.isArray(days) ? JSON.stringify(days) : String(existing.days_json);
  const parsedDaysLen = Array.isArray(days) ? days.length : Number(existing.duration_days || 1);
  const nextDuration = Math.max(1, Number(duration_days) || parsedDaysLen || 1);
  const nowIso = new Date().toISOString();

  db.prepare(
    `UPDATE trip_plans
     SET title = ?, start_date = ?, end_date = ?, duration_days = ?, days_json = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(nextTitle, nextStart, nextEnd, nextDuration, nextDaysJson, nowIso, id, req.user.user_id);

  const updated = db
    .prepare('SELECT * FROM trip_plans WHERE id = ?')
    .get(id) as Record<string, unknown>;

  res.json({ trip_plan: serializeTripPlanRow(updated) });
}

export function deleteTripPlan(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid trip plan ID.' });
    return;
  }

  const existing = db
    .prepare('SELECT user_id FROM trip_plans WHERE id = ?')
    .get(id) as { user_id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Trip plan not found.' });
    return;
  }

  if (existing.user_id !== req.user.user_id) {
    res.status(403).json({ error: 'Forbidden: You do not own this trip plan.' });
    return;
  }

  db.prepare('DELETE FROM trip_plans WHERE id = ? AND user_id = ?').run(id, req.user.user_id);
  res.json({ deleted: true, id });
}
