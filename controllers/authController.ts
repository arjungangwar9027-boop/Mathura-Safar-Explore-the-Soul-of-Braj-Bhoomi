import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { DEMO_USER_ID, seedDemoStudentData } from '../database/seed.ts';
import { isNonEmptyString, isValidEmail } from '../middleware/validateRequest.ts';
import { serializeUserRow } from '../utils/serializers.ts';
import { signAuthToken } from '../utils/tokenGenerator.ts';

function getActivityCounts(userId: string) {
  const saved_places_count = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM saved_places WHERE user_id = ?')
      .get(userId) as { cnt: number }
  ).cnt;
  const trip_plans_count = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM trip_plans WHERE user_id = ?')
      .get(userId) as { cnt: number }
  ).cnt;
  const suggestions_count = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM suggestions WHERE user_id = ?')
      .get(userId) as { cnt: number }
  ).cnt;
  return { saved_places_count, trip_plans_count, suggestions_count };
}

export function signup(req: Request, res: Response): void {
  const { name, email, password, preferred_home_base } = req.body || {};

  if (!isNonEmptyString(name, 100)) {
    res.status(400).json({ error: 'Please provide a valid display name (1–100 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters long.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db
    .prepare('SELECT user_id FROM users WHERE LOWER(email) = ?')
    .get(normalizedEmail) as { user_id: string } | undefined;

  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = `user_${crypto.randomUUID().slice(0, 10)}`;
  const passwordHash = bcrypt.hashSync(password, 10);
  const homeBase = isNonEmptyString(preferred_home_base, 120)
    ? preferred_home_base.trim()
    : 'GLA University / Mathura';

  db.prepare(
    `INSERT INTO users (user_id, name, email, password_hash, bio, preferred_home_base, role, is_demo)
     VALUES (?, ?, ?, ?, '', ?, 'student', 0)`
  ).run(userId, name.trim(), normalizedEmail, passwordHash, homeBase);

  const userRow = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(userId) as Record<string, unknown>;

  const { token } = signAuthToken({
    user_id: userId,
    role: 'student',
    is_demo: false,
  });

  res.status(201).json({
    user: { ...serializeUserRow(userRow), ...getActivityCounts(userId) },
    token,
  });
}

export function login(req: Request, res: Response): void {
  const { email, password } = req.body || {};
  if (!isValidEmail(email) || typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Valid email and password are required.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const userRow = db
    .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
    .get(normalizedEmail) as Record<string, unknown> | undefined;

  if (!userRow || !bcrypt.compareSync(password, String(userRow.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = serializeUserRow(userRow);
  const { token } = signAuthToken({
    user_id: user.user_id,
    role: user.role,
    is_demo: user.is_demo,
  });

  res.json({
    user: { ...user, ...getActivityCounts(user.user_id) },
    token,
  });
}

export function demoLogin(_req: Request, res: Response): void {
  seedDemoStudentData(false);
  const userRow = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(DEMO_USER_ID) as Record<string, unknown> | undefined;

  if (!userRow) {
    res.status(500).json({ error: 'Demo student account could not be initialized.' });
    return;
  }

  const user = serializeUserRow(userRow);
  const { token } = signAuthToken({
    user_id: user.user_id,
    role: user.role,
    is_demo: true,
  });

  res.json({
    user: { ...user, ...getActivityCounts(user.user_id) },
    token,
  });
}

export function demoReset(req: Request, res: Response): void {
  if (!req.user || req.user.user_id !== DEMO_USER_ID || !req.user.is_demo) {
    res.status(403).json({
      error: 'Demo reset is strictly restricted to the public demo student session.',
    });
    return;
  }

  seedDemoStudentData(true);
  const userRow = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(DEMO_USER_ID) as Record<string, unknown>;

  res.json({
    message: 'Demo student data reset to default curated sample.',
    user: { ...serializeUserRow(userRow), ...getActivityCounts(DEMO_USER_ID) },
  });
}

export function logout(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  db.prepare(
    'INSERT OR IGNORE INTO revoked_tokens (jti, user_id, expires_at) VALUES (?, ?, ?)'
  ).run(req.user.jti, req.user.user_id, req.user.exp);

  // Clean up already-expired revoked token entries
  const nowEpoch = Math.floor(Date.now() / 1000);
  db.prepare('DELETE FROM revoked_tokens WHERE expires_at < ?').run(nowEpoch);

  res.json({ logged_out: true });
}

export function me(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(req.user.user_id) as Record<string, unknown> | undefined;

  if (!userRow) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const user = serializeUserRow(userRow);
  res.json({
    user: { ...user, ...getActivityCounts(user.user_id) },
  });
}
