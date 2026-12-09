import type { NextFunction, Request, Response } from 'express';
import { db } from '../config/db.ts';
import { verifyAuthToken } from '../utils/tokenGenerator.ts';

export interface AuthenticatedUser {
  user_id: string;
  name: string;
  email: string;
  role: 'student' | 'admin';
  is_demo: boolean;
  jti: string;
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Empty token.' });
    return;
  }

  try {
    const payload = verifyAuthToken(token);

    // Check token revocation list
    const revoked = db
      .prepare('SELECT jti FROM revoked_tokens WHERE jti = ?')
      .get(payload.jti) as { jti: string } | undefined;

    if (revoked) {
      res.status(401).json({ error: 'Session has been logged out or revoked. Please sign in again.' });
      return;
    }

    // Verify user exists and pull authoritative role from SQLite
    const userRow = db
      .prepare('SELECT user_id, name, email, role, is_demo FROM users WHERE user_id = ?')
      .get(payload.sub) as
      | { user_id: string; name: string; email: string; role: 'student' | 'admin'; is_demo: number }
      | undefined;

    if (!userRow) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }

    req.user = {
      user_id: userRow.user_id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role === 'admin' ? 'admin' : 'student',
      is_demo: Boolean(userRow.is_demo),
      jti: payload.jti,
      exp: payload.exp || Math.floor(Date.now() / 1000) + 3600,
    };

    next();
  } catch (err) {
    const isExpired =
      err instanceof Error && (err.name === 'TokenExpiredError' || err.message.includes('expired'));
    res.status(401).json({
      error: isExpired
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid or expired authentication token.',
    });
  }
}
