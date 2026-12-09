import type { NextFunction, Request, Response } from 'express';

export function errorHandler(
  err: Error & { status?: number },
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  console.error('[API Error]', err.message);
  res.status(status).json({
    error: status === 500 ? 'An unexpected server error occurred.' : err.message,
  });
}
