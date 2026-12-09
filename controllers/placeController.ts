import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { calculateDistanceKm } from '../utils/distance.ts';
import { serializePlaceRow } from '../utils/serializers.ts';

export function listPlaces(req: Request, res: Response): void {
  const {
    search,
    area,
    district,
    state,
    category,
    verification_status,
    circuit,
    hidden_gem,
    sort,
    page,
    limit,
  } = req.query;

  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (typeof search === 'string' && search.trim()) {
    const q = `%${search.trim()}%`;
    whereClauses.push(
      '(name LIKE ? OR hindi_name LIKE ? OR area LIKE ? OR category LIKE ? OR description LIKE ? OR district LIKE ? OR state LIKE ?)'
    );
    params.push(q, q, q, q, q, q, q);
  }

  if (typeof area === 'string' && area.trim() && area !== 'All') {
    whereClauses.push('area = ?');
    params.push(area.trim());
  }

  if (typeof district === 'string' && district.trim() && district !== 'All') {
    whereClauses.push('district = ?');
    params.push(district.trim());
  }

  if (typeof state === 'string' && state.trim() && state !== 'All') {
    whereClauses.push('state = ?');
    params.push(state.trim());
  }

  if (typeof category === 'string' && category.trim() && category !== 'All') {
    whereClauses.push('category = ?');
    params.push(category.trim());
  }

  if (
    typeof verification_status === 'string' &&
    verification_status.trim() &&
    verification_status !== 'All'
  ) {
    whereClauses.push('verification_status = ?');
    params.push(verification_status.trim());
  }

  if (typeof circuit === 'string' && circuit.trim() && circuit !== 'All') {
    whereClauses.push('circuit_tag = ?');
    params.push(circuit.trim());
  }

  if (hidden_gem === 'true' || hidden_gem === '1') {
    whereClauses.push('is_hidden_gem = 1');
  } else if (hidden_gem === 'false' || hidden_gem === '0') {
    whereClauses.push('is_hidden_gem = 0');
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  let orderSql = 'ORDER BY id ASC';
  if (sort === 'name_asc') {
    orderSql = 'ORDER BY name ASC';
  } else if (sort === 'area_asc') {
    orderSql = 'ORDER BY area ASC, name ASC';
  } else if (sort === 'verified_first') {
    orderSql =
      "ORDER BY CASE verification_status WHEN 'Verified' THEN 1 WHEN 'Partially Verified' THEN 2 ELSE 3 END ASC, id ASC";
  }

  const totalRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM places ${whereSql}`)
    .get(...params) as { cnt: number };

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(200, Math.max(1, Number(limit) || 120));
  const offset = (pageNum - 1) * limitNum;

  const rows = db
    .prepare(`SELECT * FROM places ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
    .all(...params, limitNum, offset) as Record<string, unknown>[];

  res.json({
    places: rows.map(serializePlaceRow),
    total: totalRow.cnt,
    page: pageNum,
    limit: limitNum,
  });
}

export function getMeta(_req: Request, res: Response): void {
  const areas = db
    .prepare('SELECT area as name, COUNT(*) as count FROM places GROUP BY area ORDER BY area ASC')
    .all();
  const categories = db
    .prepare(
      'SELECT category as name, COUNT(*) as count FROM places GROUP BY category ORDER BY category ASC'
    )
    .all();
  const states = db
    .prepare('SELECT state as name, COUNT(*) as count FROM places GROUP BY state ORDER BY state ASC')
    .all();
  const districts = db
    .prepare(
      'SELECT district as name, COUNT(*) as count FROM places GROUP BY district ORDER BY district ASC'
    )
    .all();
  const circuits = db
    .prepare('SELECT id, title, areas_covered FROM travel_circuits ORDER BY id ASC')
    .all();

  res.json({ areas, categories, states, districts, circuits });
}

export function getPlaceById(req: Request, res: Response): void {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid place ID.' });
    return;
  }

  const row = db
    .prepare('SELECT * FROM places WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const place = serializePlaceRow(row);
  const allOtherRows = db
    .prepare('SELECT * FROM places WHERE id != ?')
    .all(id) as Record<string, unknown>[];

  const nearby_places = allOtherRows
    .map(serializePlaceRow)
    .map((other) => ({
      ...other,
      distance_km: calculateDistanceKm(
        place.latitude,
        place.longitude,
        other.latitude,
        other.longitude
      ),
    }))
    .sort((a, b) => (a.distance_km ?? 999) - (b.distance_km ?? 999))
    .slice(0, 6);

  res.json({ place, nearby_places });
}
