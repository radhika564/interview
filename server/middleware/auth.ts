import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db/store.ts';
import type { SafeUser } from '../types.ts';

const JWT_SECRET = process.env.JWT_SECRET?.trim() || 'interviewpro-dev-secret-change-in-production';

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): { sub: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { sub: string };
  } catch {
    return null;
  }
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const cookieToken = req.cookies?.interviewpro_token as string | undefined;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const token = bearerToken || cookieToken || queryToken;

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const payload = verifyToken(token);
  if (!payload?.sub) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }

  const userRecord = await db.findUserById(payload.sub);
  if (!userRecord) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }

  const { passwordHash: _pw, ...safeUser } = userRecord;
  req.user = safeUser;
  next();
}
