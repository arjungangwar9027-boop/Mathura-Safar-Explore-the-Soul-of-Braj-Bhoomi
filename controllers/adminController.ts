import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { isNonEmptyString, isValidHttpUrl } from '../middleware/validateRequest.ts';
import { serializePlaceRow } from '../utils/serializers.ts';

function resolveFallbackPhotorealisticImage(category: string): string {
  if (category.includes('Food')) {
    return '/src/assets/images/mvt_restaurant_vrindavan_1796806908039.jpg';
  }
  if (category.includes('Hotels')) {
    return '/src/assets/images/upstdc_rahi_mathura_1796806908151.jpg';
  }
  if (category.includes('Kunds')) {
    return '/src/assets/images/kusum_sarovar_govardhan_1796802403254.jpg';
  }
  if (category.includes('Van') || category.includes('Nature')) {
    return '/src/assets/images/gokul_yamuna_groves_1796802405160.jpg';
  }
  if (category.includes('Ghats')) {
    return '/src/assets/images/braj_hero_banner_1796802403666.jpg';
  }
  return '/src/assets/images/vrindavan_temple_heritage_1796802402577.jpg';
}

function recordAudit(
  adminId: string,
  action: string,
  targetType: string,
  targetId: string,
  details?: string
) {
  db.prepare(
    `INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?)`
  ).run(adminId, action, targetType, targetId, details || null);
}

export function getAllSuggestions(_req: Request, res: Response): void {
  const rows = db
    .prepare(
      `SELECT s.*, u.name as user_name, u.email as user_email
       FROM suggestions s
       LEFT JOIN users u ON u.user_id = s.user_id
       ORDER BY CASE s.status WHEN 'pending_review' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END ASC, s.created_at DESC`
    )
    .all();

  res.json({ suggestions: rows });
}

export function updateSuggestionStatus(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = Number(req.params.id);
  const { status, admin_feedback } = req.body || {};

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid suggestion ID.' });
    return;
  }

  if (status !== 'pending_review' && status !== 'approved' && status !== 'rejected') {
    res.status(400).json({ error: 'Invalid status. Must be pending_review, approved, or rejected.' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM suggestions WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Suggestion not found.' });
    return;
  }

  db.prepare(
    `UPDATE suggestions
     SET status = ?, admin_feedback = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(status, typeof admin_feedback === 'string' ? admin_feedback.trim() : null, id);

  recordAudit(
    req.user.user_id,
    `SUGGESTION_${status.toUpperCase()}`,
    'suggestion',
    String(id),
    `Updated suggestion "${existing.name}" to ${status}`
  );

  const updated = db.prepare('SELECT * FROM suggestions WHERE id = ?').get(id);
  res.json({ suggestion: updated });
}

export function approveSuggestionToPlace(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid suggestion ID.' });
    return;
  }

  const suggestion = db
    .prepare('SELECT * FROM suggestions WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!suggestion) {
    res.status(404).json({ error: 'Suggestion not found.' });
    return;
  }

  const body = req.body || {};
  const name = isNonEmptyString(body.name, 140) ? body.name.trim() : String(suggestion.name);
  const area = isNonEmptyString(body.area, 80)
    ? body.area.trim()
    : String(suggestion.area || 'Mathura City');
  const category = isNonEmptyString(body.category, 80)
    ? body.category.trim()
    : String(suggestion.category || 'Cultural Heritage');
  const description = isNonEmptyString(body.description, 2000)
    ? body.description.trim()
    : String(suggestion.description || suggestion.note);

  const lat = Number(body.latitude);
  const lng = Number(body.longitude);
  const safeLat = Number.isFinite(lat) ? lat : 27.5048;
  const safeLng = Number.isFinite(lng) ? lng : 77.6696;

  const verificationStatus =
    body.verification_status === 'Verified' ||
    body.verification_status === 'Partially Verified' ||
    body.verification_status === 'Information Not Verified'
      ? body.verification_status
      : 'Partially Verified';

  const sourceUrl =
    isValidHttpUrl(body.source_url)
      ? body.source_url.trim()
      : isValidHttpUrl(suggestion.source_url)
        ? String(suggestion.source_url)
        : 'https://mathura.nic.in/';

  const slug = `${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-5)}`;

  const mapUrl = `https://www.openstreetmap.org/?mlat=${safeLat}&mlon=${safeLng}#map=16/${safeLat}/${safeLng}`;

  const result = db
    .prepare(
      `INSERT INTO places (
        slug, name, hindi_name, area, district, state, category, description,
        access_note, source_url, checked_on, is_verified, verification_status,
        verification_note, timings_info, entry_fee_info, circuit_tag,
        is_hidden_gem, latitude, longitude, coordinate_accuracy, map_url, image_url, image_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      name,
      body.hindi_name || suggestion.hindi_name || null,
      area,
      body.district || suggestion.district || 'Mathura',
      body.state || suggestion.state || 'Uttar Pradesh',
      category,
      description,
      body.access_note || `Located in ${area}; verify exact approach road locally.`,
      sourceUrl,
      new Date().toISOString().slice(0, 10),
      verificationStatus === 'Verified' ? 1 : 0,
      verificationStatus,
      body.verification_note || 'Approved from community suggestion via Admin Moderation Panel.',
      body.timings_info || 'Not confirmed – check locally',
      body.entry_fee_info || 'Not confirmed – check locally',
      body.circuit_tag || 'circuit_mathura_core',
      body.is_hidden_gem ? 1 : 0,
      safeLat,
      safeLng,
      body.coordinate_accuracy === 'Exact Landmark'
        ? 'Exact Landmark'
        : 'Approximate Village/Area Center',
      mapUrl,
      isValidHttpUrl(body.image_url) ? body.image_url.trim() : resolveFallbackPhotorealisticImage(category),
      isValidHttpUrl(body.image_url) && body.image_type === 'photograph' ? 'photograph' : 'ai_illustration'
    );

  db.prepare(
    `UPDATE suggestions
     SET status = 'approved', admin_feedback = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(
    typeof body.admin_feedback === 'string' && body.admin_feedback.trim()
      ? body.admin_feedback.trim()
      : 'Approved and published to Braj Mandal catalog.',
    id
  );

  recordAudit(
    req.user.user_id,
    'SUGGESTION_APPROVED_TO_PLACE',
    'place',
    String(result.lastInsertRowid),
    `Published suggestion #${id} (${name}) into places`
  );

  const createdPlace = db
    .prepare('SELECT * FROM places WHERE id = ?')
    .get(result.lastInsertRowid) as Record<string, unknown>;

  res.status(201).json({
    message: 'Suggestion approved and added to the Braj catalog.',
    place: serializePlaceRow(createdPlace),
  });
}

export function createPlace(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const b = req.body || {};
  if (!isNonEmptyString(b.name, 140) || !isNonEmptyString(b.area, 80) || !isNonEmptyString(b.category, 80)) {
    res.status(400).json({ error: 'Name, area, and category are required.' });
    return;
  }

  const lat = Number(b.latitude);
  const lng = Number(b.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).json({ error: 'Valid numeric latitude and longitude are required.' });
    return;
  }

  const slug = `${b.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-5)}`;

  const verificationStatus =
    b.verification_status === 'Verified' ||
    b.verification_status === 'Partially Verified' ||
    b.verification_status === 'Information Not Verified'
      ? b.verification_status
      : 'Partially Verified';

  const sourceUrl = isValidHttpUrl(b.source_url) ? b.source_url.trim() : 'https://mathura.nic.in/';
  const mapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

  const result = db
    .prepare(
      `INSERT INTO places (
        slug, name, hindi_name, area, district, state, category, description,
        access_note, source_url, checked_on, is_verified, verification_status,
        verification_note, timings_info, entry_fee_info, visitor_guidelines,
        food_hotel_info, circuit_tag, is_hidden_gem, latitude, longitude,
        coordinate_accuracy, map_url, image_url, image_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      b.name.trim(),
      b.hindi_name || null,
      b.area.trim(),
      b.district || 'Mathura',
      b.state || 'Uttar Pradesh',
      b.category.trim(),
      b.description || `${b.name.trim()} in ${b.area.trim()}.`,
      b.access_note || `Located in ${b.area.trim()}.`,
      sourceUrl,
      new Date().toISOString().slice(0, 10),
      verificationStatus === 'Verified' ? 1 : 0,
      verificationStatus,
      b.verification_note || 'Added by server-verified admin.',
      b.timings_info || 'Not confirmed – check locally',
      b.entry_fee_info || 'Not confirmed – check locally',
      b.visitor_guidelines || null,
      b.food_hotel_info || null,
      b.circuit_tag || 'circuit_mathura_core',
      b.is_hidden_gem ? 1 : 0,
      lat,
      lng,
      b.coordinate_accuracy === 'Exact Landmark'
        ? 'Exact Landmark'
        : 'Approximate Village/Area Center',
      mapUrl,
      isValidHttpUrl(b.image_url) ? b.image_url.trim() : resolveFallbackPhotorealisticImage(b.category.trim()),
      isValidHttpUrl(b.image_url) && b.image_type === 'photograph' ? 'photograph' : 'ai_illustration'
    );

  recordAudit(
    req.user.user_id,
    'PLACE_CREATED',
    'place',
    String(result.lastInsertRowid),
    `Created place "${b.name.trim()}"`
  );

  const created = db
    .prepare('SELECT * FROM places WHERE id = ?')
    .get(result.lastInsertRowid) as Record<string, unknown>;

  res.status(201).json({ place: serializePlaceRow(created) });
}

export function updatePlace(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT * FROM places WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Place not found.' });
    return;
  }

  const b = req.body || {};
  const verificationStatus =
    b.verification_status === 'Verified' ||
    b.verification_status === 'Partially Verified' ||
    b.verification_status === 'Information Not Verified'
      ? b.verification_status
      : String(existing.verification_status);

  db.prepare(
    `UPDATE places SET
      name = ?,
      area = ?,
      category = ?,
      description = ?,
      timings_info = ?,
      entry_fee_info = ?,
      verification_status = ?,
      is_verified = ?,
      verification_note = ?,
      checked_on = ?
     WHERE id = ?`
  ).run(
    isNonEmptyString(b.name, 140) ? b.name.trim() : String(existing.name),
    isNonEmptyString(b.area, 80) ? b.area.trim() : String(existing.area),
    isNonEmptyString(b.category, 80) ? b.category.trim() : String(existing.category),
    isNonEmptyString(b.description, 2500) ? b.description.trim() : String(existing.description),
    isNonEmptyString(b.timings_info, 500) ? b.timings_info.trim() : String(existing.timings_info),
    isNonEmptyString(b.entry_fee_info, 500)
      ? b.entry_fee_info.trim()
      : String(existing.entry_fee_info),
    verificationStatus,
    verificationStatus === 'Verified' ? 1 : 0,
    isNonEmptyString(b.verification_note, 1000)
      ? b.verification_note.trim()
      : String(existing.verification_note),
    new Date().toISOString().slice(0, 10),
    id
  );

  recordAudit(
    req.user.user_id,
    'PLACE_UPDATED',
    'place',
    String(id),
    `Updated place #${id} (${b.name || existing.name})`
  );

  const updated = db
    .prepare('SELECT * FROM places WHERE id = ?')
    .get(id) as Record<string, unknown>;

  res.json({ place: serializePlaceRow(updated) });
}

export function getAuditLogs(_req: Request, res: Response): void {
  const logs = db
    .prepare(
      `SELECT l.*, u.name as admin_name
       FROM admin_audit_logs l
       LEFT JOIN users u ON u.user_id = l.admin_id
       ORDER BY l.log_id DESC
       LIMIT 100`
    )
    .all();
  res.json({ logs });
}
