import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const ADMIN_COOKIE_NAME = 'p2p_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Runtime secret: uses SESSION_SECRET env var when supplied, otherwise generates
// an ephemeral per-process CSPRNG secret so nothing is hardcoded in source.
const RUNTIME_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export type SessionRole = 'admin' | 'seller' | 'user';

export interface SessionPayload {
  id: string;
  username: string;
  role: SessionRole;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  admin?: SessionPayload;
  seller?: SessionPayload;
  user?: SessionPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  expectedRole?: SessionRole
): SessionPayload | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!decoded.id || !decoded.username || !decoded.role || typeof decoded.exp !== 'number') {
      return null;
    }
    if (Date.now() > decoded.exp) {
      return null;
    }
    if (expectedRole && decoded.role !== expectedRole) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      out[key] = decodeURIComponent(val);
    }
  }
  return out;
}

export function setAdminSessionCookie(res: Response, token: string): void {
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAdminSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

export function getBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

export function getSessionFromRequest(
  req: Request,
  expectedRole?: SessionRole
): SessionPayload | null {
  const bearer = getBearerToken(req);
  if (bearer) {
    const verified = verifySessionToken(bearer, expectedRole);
    if (verified) return verified;
  }
  if (!expectedRole || expectedRole === 'admin') {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[ADMIN_COOKIE_NAME];
    if (cookieToken) {
      const verified = verifySessionToken(cookieToken, expectedRole ?? 'admin');
      if (verified) return verified;
    }
  }
  return null;
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = getSessionFromRequest(req, 'admin');
  if (!session) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  req.admin = session;
  next();
}

export function requireSeller(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = getSessionFromRequest(req, 'seller');
  if (!session) {
    res.status(401).json({ error: 'Seller authentication required.' });
    return;
  }
  req.seller = session;
  next();
}

export function requireUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = getSessionFromRequest(req, 'user');
  if (!session) {
    res.status(401).json({ error: 'User authentication required.' });
    return;
  }
  req.user = session;
  next();
}

export function sanitizeSafeUrl(raw: unknown, allowRelativePath = false): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  if (allowRelativePath && (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/'))) {
    if (trimmed.includes('..')) return '';
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}
