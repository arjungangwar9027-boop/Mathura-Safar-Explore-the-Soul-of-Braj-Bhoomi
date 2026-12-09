import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import type { ItineraryDay, Place } from '../src/types/braj.ts';
import { serializePlaceRow, serializeTripPlanRow } from '../utils/serializers.ts';

function getPlaceMap(): Map<number, Place> {
  const rows = db.prepare('SELECT * FROM places').all() as Record<string, unknown>[];
  const map = new Map<number, Place>();
  for (const r of rows) {
    const p = serializePlaceRow(r);
    map.set(p.id, p);
  }
  return map;
}

function hydrateCircuit(row: Record<string, unknown>, placeMap: Map<number, Place>) {
  let placeIds: number[] = [];
  try {
    placeIds = JSON.parse(String(row.place_ids_json || '[]'));
  } catch {
    placeIds = [];
  }
  const places = placeIds
    .map((pid) => placeMap.get(Number(pid)))
    .filter((p): p is Place => Boolean(p));

  return {
    id: String(row.id),
    title: String(row.title),
    areas_covered: String(row.areas_covered),
    description: String(row.description),
    place_ids: placeIds,
    travel_tips: String(row.travel_tips),
    places,
  };
}

function hydrateItinerary(row: Record<string, unknown>, placeMap: Map<number, Place>) {
  let days: ItineraryDay[] = [];
  try {
    days = JSON.parse(String(row.days_json || '[]'));
  } catch {
    days = [];
  }
  const hydratedDays = days.map((d) => ({
    ...d,
    stops: (d.stops || []).map((s) => ({
      ...s,
      place: placeMap.get(Number(s.place_id)),
    })),
  }));

  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    duration_days: Number(row.duration_days),
    route_type: String(row.route_type),
    summary: String(row.summary),
    transport_guidance: String(row.transport_guidance),
    visitor_cautions: String(row.visitor_cautions),
    days: hydratedDays,
  };
}

export function listCircuits(_req: Request, res: Response): void {
  const placeMap = getPlaceMap();
  const rows = db
    .prepare('SELECT * FROM travel_circuits ORDER BY id ASC')
    .all() as Record<string, unknown>[];

  res.json({
    circuits: rows.map((r) => hydrateCircuit(r, placeMap)),
  });
}

export function getCircuitById(req: Request, res: Response): void {
  const row = db
    .prepare('SELECT * FROM travel_circuits WHERE id = ?')
    .get(req.params.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Travel circuit not found.' });
    return;
  }

  const placeMap = getPlaceMap();
  res.json({ circuit: hydrateCircuit(row, placeMap) });
}

export function listItineraries(_req: Request, res: Response): void {
  const placeMap = getPlaceMap();
  const rows = db
    .prepare('SELECT * FROM ready_itineraries ORDER BY id ASC')
    .all() as Record<string, unknown>[];

  res.json({
    itineraries: rows.map((r) => hydrateItinerary(r, placeMap)),
  });
}

export function getItineraryById(req: Request, res: Response): void {
  const id = Number(req.params.id);
  const row = db
    .prepare('SELECT * FROM ready_itineraries WHERE id = ? OR slug = ?')
    .get(Number.isInteger(id) ? id : -1, req.params.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Ready-made itinerary not found.' });
    return;
  }

  const placeMap = getPlaceMap();
  res.json({ itinerary: hydrateItinerary(row, placeMap) });
}

export function cloneItinerary(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required to copy itineraries.' });
    return;
  }

  const id = Number(req.params.id);
  const row = db
    .prepare('SELECT * FROM ready_itineraries WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Itinerary template not found.' });
    return;
  }

  let rawDays: ItineraryDay[] = [];
  try {
    rawDays = JSON.parse(String(row.days_json || '[]'));
  } catch {
    rawDays = [];
  }

  const personalDays = rawDays.map((d, dIdx) => ({
    day: d.day || dIdx + 1,
    title: d.title,
    stops: (d.stops || []).map((s, sIdx) => ({
      id: `stop-${Date.now()}-${dIdx}-${sIdx}`,
      place_id: Number(s.place_id),
      slot: s.slot || 'Morning',
      note: s.note || '',
    })),
  }));

  const title =
    typeof req.body?.custom_title === 'string' && req.body.custom_title.trim()
      ? req.body.custom_title.trim().slice(0, 140)
      : `${String(row.title)} (My Plan)`;

  const startDate =
    typeof req.body?.start_date === 'string' && req.body.start_date.trim()
      ? req.body.start_date.trim()
      : null;

  const endDate =
    typeof req.body?.end_date === 'string' && req.body.end_date.trim()
      ? req.body.end_date.trim()
      : null;

  const clientSyncId = `clone-${row.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();

  const result = db
    .prepare(
      `INSERT INTO trip_plans (client_sync_id, user_id, title, start_date, end_date, duration_days, days_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      clientSyncId,
      req.user.user_id,
      title,
      startDate,
      endDate,
      Number(row.duration_days || personalDays.length || 1),
      JSON.stringify(personalDays),
      nowIso
    );

  const createdRow = db
    .prepare('SELECT * FROM trip_plans WHERE id = ?')
    .get(result.lastInsertRowid) as Record<string, unknown>;

  res.status(201).json({
    message: 'Itinerary copied to your personal Trip Planner.',
    trip_plan: serializeTripPlanRow(createdRow),
  });
}
