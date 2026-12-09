import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { db } from '../config/db.ts';

let cachedSecret: string | null = null;

/**
 * Resolves the JWT signing secret in priority order:
 * 1. Explicit JWT_SECRET env var (>= 16 chars)
 * 2. Persisted random 256-bit secret stored in SQLite app_settings (survives server restarts)
 */
function getJwtSecret(): string {
  if (cachedSecret) return cachedSecret;

  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    cachedSecret = envSecret;
    return cachedSecret;
  }

  db.exec(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)'
  );
  const existing = db
    .prepare("SELECT value FROM app_settings WHERE key = 'jwt_secret'")
    .get() as { value: string } | undefined;

  if (existing?.value && existing.value.length >= 32) {
    cachedSecret = existing.value;
    return cachedSecret;
  }

  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(
    "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('jwt_secret', ?)"
  ).run(generated);
  cachedSecret = generated;
  return cachedSecret;
}

export interface JwtPayloadData {
  sub: string;
  role: 'student' | 'admin';
  is_demo: boolean;
  jti: string;
  exp?: number;
  iat?: number;
}

export function signAuthToken(payload: {
  user_id: string;
  role: 'student' | 'admin';
  is_demo: boolean;
}): { token: string; jti: string; expiresAt: number } {
  const jti = crypto.randomUUID();
  const expiresInSeconds = 7 * 24 * 60 * 60; // 7 days
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  const token = jwt.sign(
    {
      sub: payload.user_id,
      role: payload.role,
      is_demo: payload.is_demo,
      jti,
    },
    getJwtSecret(),
    { expiresIn: expiresInSeconds }
  );

  return { token, jti, expiresAt };
}

export function verifyAuthToken(token: string): JwtPayloadData {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded === 'string' || !decoded || !decoded.sub || !decoded.jti) {
    throw new Error('Invalid token payload');
  }
  return decoded as unknown as JwtPayloadData;
}
