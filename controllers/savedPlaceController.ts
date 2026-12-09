import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { serializePlaceRow } from '../utils/serializers.ts';

export function getSavedPlaces(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const rows = db
    .prepare(
      `SELECT p.*, sp.saved_at
       FROM saved_places sp
       INNER JOIN places p ON p.id = sp.place_id
       WHERE sp.user_id = ?
       ORDER BY sp.saved_at DESC`
    )
    .all(req.user.user_id) as Record<string, unknown>[];

  res.json({
    saved_places: rows.map((r) => ({
      ...serializePlaceRow(r),
      saved_at: String(r.saved_at),
    })),
  });
}

export function savePlace(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const placeId = Number(req.body?.place_id);
  if (!Number.isInteger(placeId) || placeId <= 0) {
    res.status(400).json({ error: 'Valid place_id is required.' });
    return;
  }

  const placeExists = db
    .prepare('SELECT id FROM places WHERE id = ?')
    .get(placeId) as { id: number } | undefined;

  if (!placeExists) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  db.prepare('INSERT OR IGNORE INTO saved_places (user_id, place_id) VALUES (?, ?)').run(
    req.user.user_id,
    placeId
  );

  res.status(201).json({ saved: true, place_id: placeId });
}

export function removeSavedPlace(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const placeId = Number(req.params.place_id);
  if (!Number.isInteger(placeId) || placeId <= 0) {
    res.status(400).json({ error: 'Valid place_id parameter is required.' });
    return;
  }

  db.prepare('DELETE FROM saved_places WHERE user_id = ? AND place_id = ?').run(
    req.user.user_id,
    placeId
  );

  res.json({ removed: true, place_id: placeId });
}

export function clearSavedPlaces(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  db.prepare('DELETE FROM saved_places WHERE user_id = ?').run(req.user.user_id);
  res.json({ cleared: true });
}
