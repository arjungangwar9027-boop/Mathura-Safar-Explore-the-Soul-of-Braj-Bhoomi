import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { isNonEmptyString, isValidHttpUrl } from '../middleware/validateRequest.ts';

export function createSuggestion(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const {
    name,
    hindi_name,
    area,
    district,
    state,
    category,
    description,
    source_url,
    note,
    client_sync_id,
  } = req.body || {};

  if (!isNonEmptyString(name, 140)) {
    res.status(400).json({ error: 'Place name is required (1–140 characters).' });
    return;
  }
  if (!isNonEmptyString(note, 1000)) {
    res.status(400).json({ error: 'Please include a short note describing the destination or reason.' });
    return;
  }
  if (source_url && typeof source_url === 'string' && source_url.trim() && !isValidHttpUrl(source_url)) {
    res.status(400).json({ error: 'Source URL must begin with http:// or https://.' });
    return;
  }

  const syncId =
    typeof client_sync_id === 'string' && client_sync_id.trim()
      ? client_sync_id.trim().slice(0, 120)
      : `sug-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const existing = db
    .prepare('SELECT * FROM suggestions WHERE client_sync_id = ?')
    .get(syncId) as Record<string, unknown> | undefined;

  if (existing) {
    res.status(200).json({ suggestion: existing });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO suggestions (
        client_sync_id, user_id, name, hindi_name, area, district, state,
        category, description, source_url, note, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review')`
    )
    .run(
      syncId,
      req.user.user_id,
      name.trim(),
      typeof hindi_name === 'string' && hindi_name.trim() ? hindi_name.trim().slice(0, 140) : null,
      typeof area === 'string' && area.trim() ? area.trim().slice(0, 80) : null,
      typeof district === 'string' && district.trim() ? district.trim().slice(0, 80) : 'Mathura',
      typeof state === 'string' && state.trim() ? state.trim().slice(0, 80) : 'Uttar Pradesh',
      typeof category === 'string' && category.trim() ? category.trim().slice(0, 80) : null,
      typeof description === 'string' && description.trim()
        ? description.trim().slice(0, 1500)
        : null,
      typeof source_url === 'string' && source_url.trim() ? source_url.trim().slice(0, 500) : null,
      note.trim()
    );

  const created = db
    .prepare('SELECT * FROM suggestions WHERE id = ?')
    .get(result.lastInsertRowid);

  res.status(201).json({
    message: 'Suggestion submitted for curatorial review.',
    suggestion: created,
  });
}

export function getMySuggestions(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const rows = db
    .prepare('SELECT * FROM suggestions WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(req.user.user_id);

  res.json({ suggestions: rows });
}
