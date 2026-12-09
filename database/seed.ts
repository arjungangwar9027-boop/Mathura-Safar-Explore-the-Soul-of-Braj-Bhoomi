import 'dotenv/config';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db, initializeDatabase } from '../config/db.ts';
import { BRAJ_CIRCUITS, BRAJ_ITINERARIES, BRAJ_PLACES } from '../src/data/brajData.ts';

export const DEMO_USER_ID = 'user_101';
export const DEMO_USER_EMAIL = 'arjun.gla@mathurasafar.in';
export const DEMO_DEFAULT_SAVED_IDS = [1, 2, 5, 11, 19];

export function seedDemoStudentData(forceReset = false): void {
  const existingUser = db
    .prepare('SELECT user_id FROM users WHERE user_id = ?')
    .get(DEMO_USER_ID) as { user_id: string } | undefined;

  if (!existingUser) {
    // Public demo student login uses /api/auth/demo-login directly; random unusable password hash
    const randomHash = bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10);
    db.prepare(
      `INSERT INTO users (user_id, name, email, password_hash, bio, preferred_home_base, role, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 'student', 1)`
    ).run(
      DEMO_USER_ID,
      'Arjun – GLA Student',
      DEMO_USER_EMAIL,
      randomHash,
      'B.Tech student at GLA University, Mathura exploring Braj Bhoomi heritage circuits on weekends.',
      'GLA University / Chaumuhan, Mathura'
    );
  } else if (forceReset) {
    db.prepare(
      `UPDATE users SET name = ?, bio = ?, preferred_home_base = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`
    ).run(
      'Arjun – GLA Student',
      'B.Tech student at GLA University, Mathura exploring Braj Bhoomi heritage circuits on weekends.',
      'GLA University / Chaumuhan, Mathura',
      DEMO_USER_ID
    );
  }

  if (forceReset) {
    db.prepare('DELETE FROM saved_places WHERE user_id = ?').run(DEMO_USER_ID);
    db.prepare('DELETE FROM trip_plans WHERE user_id = ?').run(DEMO_USER_ID);
  }

  const savedCount = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM saved_places WHERE user_id = ?')
      .get(DEMO_USER_ID) as { cnt: number }
  ).cnt;

  if (savedCount === 0) {
    const insertSaved = db.prepare(
      'INSERT OR IGNORE INTO saved_places (user_id, place_id) VALUES (?, ?)'
    );
    for (const pid of DEMO_DEFAULT_SAVED_IDS) {
      insertSaved.run(DEMO_USER_ID, pid);
    }
  }

  const tripCount = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM trip_plans WHERE user_id = ?')
      .get(DEMO_USER_ID) as { cnt: number }
  ).cnt;

  if (tripCount === 0) {
    const defaultDays = [
      {
        day: 1,
        title: 'Day 1: Govardhan & Mathura Evening Ghat',
        stops: [
          {
            id: 'stop-demo-1',
            place_id: 1,
            slot: 'Morning',
            note: 'Arrive at Kusum Sarovar early morning for sandstone pavilion photos.',
          },
          {
            id: 'stop-demo-2',
            place_id: 2,
            slot: 'Afternoon',
            note: 'Walk along Mansi Ganga Kund & Haridev Ji Temple.',
          },
          {
            id: 'stop-demo-3',
            place_id: 7,
            slot: 'Evening',
            note: 'Return via Mathura for sunset Yamuna Aarti at Vishram Ghat.',
          },
        ],
      },
    ];
    db.prepare(
      `INSERT INTO trip_plans (client_sync_id, user_id, title, start_date, end_date, duration_days, days_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'demo-seed-trip-101',
      DEMO_USER_ID,
      'GLA Weekend Govardhan & Vishram Ghat Loop',
      '2026-12-12',
      '2026-12-12',
      1,
      JSON.stringify(defaultDays),
      new Date().toISOString()
    );
  }
}

export function provisionEnvAdminIfConfigured(): void {
  const adminEmail = process.env.ADMIN_BOOT_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_BOOT_PASSWORD?.trim();
  if (!adminEmail || !adminPassword) {
    return;
  }

  const passwordHash = bcrypt.hashSync(adminPassword, 10);
  const existing = db
    .prepare('SELECT user_id FROM users WHERE LOWER(email) = ?')
    .get(adminEmail) as { user_id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE users SET password_hash = ?, role = 'admin', updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`
    ).run(passwordHash, existing.user_id);
  } else {
    const adminId = `admin_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO users (user_id, name, email, password_hash, bio, preferred_home_base, role, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 'admin', 0)`
    ).run(
      adminId,
      'Braj Curatorial Admin',
      adminEmail,
      passwordHash,
      'Server-provisioned Mathura Safar database curator.',
      'Mathura City'
    );
  }
}

export function runSeed(): void {
  initializeDatabase();

  const upsertPlace = db.prepare(`
    INSERT INTO places (
      id, slug, name, hindi_name, area, district, state, category,
      description, access_note, source_url, checked_on, is_verified,
      verification_status, verification_note, timings_info, entry_fee_info,
      visitor_guidelines, food_hotel_info, circuit_tag, is_hidden_gem,
      latitude, longitude, coordinate_accuracy, map_url, image_url, image_type
    ) VALUES (
      @id, @slug, @name, @hindi_name, @area, @district, @state, @category,
      @description, @access_note, @source_url, @checked_on, @is_verified,
      @verification_status, @verification_note, @timings_info, @entry_fee_info,
      @visitor_guidelines, @food_hotel_info, @circuit_tag, @is_hidden_gem,
      @latitude, @longitude, @coordinate_accuracy, @map_url, @image_url, @image_type
    )
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      name = excluded.name,
      hindi_name = excluded.hindi_name,
      area = excluded.area,
      district = excluded.district,
      state = excluded.state,
      category = excluded.category,
      description = excluded.description,
      access_note = excluded.access_note,
      source_url = excluded.source_url,
      checked_on = excluded.checked_on,
      is_verified = excluded.is_verified,
      verification_status = excluded.verification_status,
      verification_note = excluded.verification_note,
      timings_info = excluded.timings_info,
      entry_fee_info = excluded.entry_fee_info,
      visitor_guidelines = excluded.visitor_guidelines,
      food_hotel_info = excluded.food_hotel_info,
      circuit_tag = excluded.circuit_tag,
      is_hidden_gem = excluded.is_hidden_gem,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      coordinate_accuracy = excluded.coordinate_accuracy,
      map_url = excluded.map_url,
      image_url = excluded.image_url,
      image_type = excluded.image_type
  `);

  const upsertCircuit = db.prepare(`
    INSERT INTO travel_circuits (id, title, areas_covered, description, place_ids_json, travel_tips)
    VALUES (@id, @title, @areas_covered, @description, @place_ids_json, @travel_tips)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      areas_covered = excluded.areas_covered,
      description = excluded.description,
      place_ids_json = excluded.place_ids_json,
      travel_tips = excluded.travel_tips
  `);

  const upsertItinerary = db.prepare(`
    INSERT INTO ready_itineraries (
      id, slug, title, duration_days, route_type, summary,
      transport_guidance, visitor_cautions, days_json
    ) VALUES (
      @id, @slug, @title, @duration_days, @route_type, @summary,
      @transport_guidance, @visitor_cautions, @days_json
    )
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      title = excluded.title,
      duration_days = excluded.duration_days,
      route_type = excluded.route_type,
      summary = excluded.summary,
      transport_guidance = excluded.transport_guidance,
      visitor_cautions = excluded.visitor_cautions,
      days_json = excluded.days_json
  `);

  const transaction = db.transaction(() => {
    for (const p of BRAJ_PLACES) {
      upsertPlace.run({
        ...p,
        image_type: p.image_type || 'ai_illustration',
        is_verified: p.is_verified ? 1 : 0,
        is_hidden_gem: p.is_hidden_gem ? 1 : 0,
      });
    }

    for (const c of BRAJ_CIRCUITS) {
      upsertCircuit.run({
        id: c.id,
        title: c.title,
        areas_covered: c.areas_covered,
        description: c.description,
        place_ids_json: JSON.stringify(c.place_ids),
        travel_tips: c.travel_tips,
      });
    }

    for (const it of BRAJ_ITINERARIES) {
      upsertItinerary.run({
        id: it.id,
        slug: it.slug,
        title: it.title,
        duration_days: it.duration_days,
        route_type: it.route_type,
        summary: it.summary,
        transport_guidance: it.transport_guidance,
        visitor_cautions: it.visitor_cautions,
        days_json: JSON.stringify(it.days),
      });
    }

    seedDemoStudentData(false);
    provisionEnvAdminIfConfigured();
  });

  transaction();
}

// Allow direct CLI execution via `npm run seed`
const isDirectCli =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('seed');

if (isDirectCli) {
  runSeed();
  const placeCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM places').get() as { cnt: number }
  ).cnt;
  const circuitCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM travel_circuits').get() as { cnt: number }
  ).cnt;
  const itineraryCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM ready_itineraries').get() as { cnt: number }
  ).cnt;
  console.log(
    `[Mathura Safar Seed] Complete: ${placeCount} places, ${circuitCount} circuits, ${itineraryCount} ready-made itineraries.`
  );
}
