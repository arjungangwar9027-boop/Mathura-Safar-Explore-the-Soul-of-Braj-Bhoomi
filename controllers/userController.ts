import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { DEMO_USER_ID } from '../database/seed.ts';
import { isNonEmptyString, isValidEmail } from '../middleware/validateRequest.ts';
import { serializeUserRow } from '../utils/serializers.ts';

function getProfileWithCounts(userId: string) {
  const row = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;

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

  return {
    ...serializeUserRow(row),
    saved_places_count,
    trip_plans_count,
    suggestions_count,
  };
}

export function getProfile(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const profile = getProfileWithCounts(req.user.user_id);
  if (!profile) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }
  res.json({ user: profile });
}

export function updateProfile(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { name, email, bio, preferred_home_base } = req.body || {};
  const currentRow = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(req.user.user_id) as Record<string, unknown> | undefined;

  if (!currentRow) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const nextName = isNonEmptyString(name, 100) ? name.trim() : String(currentRow.name);
  const nextBio = typeof bio === 'string' ? bio.trim().slice(0, 400) : String(currentRow.bio || '');
  const nextHomeBase = isNonEmptyString(preferred_home_base, 120)
    ? preferred_home_base.trim()
    : String(currentRow.preferred_home_base || 'GLA University / Mathura');

  let nextEmail = String(currentRow.email);
  if (typeof email === 'string' && email.trim() && email.trim().toLowerCase() !== nextEmail.toLowerCase()) {
    if (req.user.user_id === DEMO_USER_ID || req.user.is_demo) {
      res.status(403).json({
        error: 'Email modifications are disabled on the shared public demo student account.',
      });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    const candidateEmail = email.trim().toLowerCase();
    const conflict = db
      .prepare('SELECT user_id FROM users WHERE LOWER(email) = ? AND user_id != ?')
      .get(candidateEmail, req.user.user_id) as { user_id: string } | undefined;
    if (conflict) {
      res.status(409).json({ error: 'That email address is already registered to another account.' });
      return;
    }
    nextEmail = candidateEmail;
  }

  db.prepare(
    `UPDATE users
     SET name = ?, email = ?, bio = ?, preferred_home_base = ?, updated_at = CURRENT_TIMESTAMP
     WHERE user_id = ?`
  ).run(nextName, nextEmail, nextBio, nextHomeBase, req.user.user_id);

  res.json({
    message: 'Profile updated successfully.',
    user: getProfileWithCounts(req.user.user_id),
  });
}

export function updatePassword(req: Request, res: Response): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (req.user.user_id === DEMO_USER_ID || req.user.is_demo) {
    res.status(403).json({
      error:
        'Password changes are disabled on the shared public demo student account so all visitors can access it.',
    });
    return;
  }

  const { current_password, new_password } = req.body || {};
  if (typeof current_password !== 'string' || !current_password) {
    res.status(400).json({ error: 'Current password is required.' });
    return;
  }
  if (typeof new_password !== 'string' || new_password.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const userRow = db
    .prepare('SELECT password_hash FROM users WHERE user_id = ?')
    .get(req.user.user_id) as { password_hash: string } | undefined;

  if (!userRow || !bcrypt.compareSync(current_password, userRow.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const newHash = bcrypt.hashSync(new_password, 10);
  db.prepare(
    'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?'
  ).run(newHash, req.user.user_id);

  res.json({ message: 'Password updated successfully.' });
}
