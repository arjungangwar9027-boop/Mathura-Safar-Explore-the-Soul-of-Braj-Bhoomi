import type { NextFunction, Request, Response } from 'express';

export function isValidEmail(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) && trimmed.length <= 254;
}

export function isNonEmptyString(val: unknown, maxLen = 2000): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

export function isValidHttpUrl(val: unknown): boolean {
  if (typeof val !== 'string' || !val.trim()) return false;
  try {
    const parsed = new URL(val.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function requireFields(fields: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const missing: string[] = [];
    for (const f of fields) {
      const val = req.body?.[f];
      if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) {
        missing.push(f);
      }
    }
    if (missing.length > 0) {
      res.status(400).json({
        error: `Missing required field(s): ${missing.join(', ')}`,
      });
      return;
    }
    next();
  };
}
