import crypto from 'crypto';
import type {NextFunction, Request, Response} from 'express';
import {db} from './db.ts';

export interface AuthenticatedUser {
  id: number;
  full_name: string;
  username: string;
  email: string;
  email_verified: number;
  two_factor_enabled: number;
  login_alerts: number;
  wallet_balance_cents: number;
  total_deposits_cents: number;
  total_spent_cents: number;
  created_at: string;
}

export interface AuthedRequest extends Request {
  user?: AuthenticatedUser;
  sessionId?: number;
  isAdmin?: boolean;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function generateToken(): {raw: string; hash: string} {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = hashToken(raw);
  return {raw, hash};
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket.remoteAddress || '127.0.0.1').slice(0, 64);
}

export function getDeviceLabel(req: Request): string {
  const ua = String(req.headers['user-agent'] || 'Unknown Browser');
  if (ua.includes('Android')) return 'Android Mobile Browser';
  if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS Safari / Mobile';
  if (ua.includes('Windows')) return 'Windows Desktop Browser';
  if (ua.includes('Mac OS')) return 'macOS Desktop Browser';
  if (ua.includes('Linux')) return 'Linux Desktop Browser';
  return 'Web Browser';
}

export function requireUserAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const raw = extractBearer(req);
  if (!raw) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }
  const tokenHash = hashToken(raw);
  const session = db
    .prepare(
      `SELECT id, user_id, expires_at, revoked FROM sessions WHERE token_hash = ? LIMIT 1`,
    )
    .get(tokenHash) as {id: number; user_id: number; expires_at: string; revoked: number} | undefined;

  if (!session || session.revoked === 1 || new Date(session.expires_at).getTime() <= Date.now()) {
    res.status(401).json({error: 'Session expired or revoked. Please sign in again.'});
    return;
  }

  const user = db
    .prepare(
      `SELECT id, full_name, username, email, email_verified, two_factor_enabled, login_alerts,
              wallet_balance_cents, total_deposits_cents, total_spent_cents, created_at
       FROM users WHERE id = ? LIMIT 1`,
    )
    .get(session.user_id) as AuthenticatedUser | undefined;

  if (!user) {
    res.status(401).json({error: 'Account not found.'});
    return;
  }

  db.prepare(`UPDATE sessions SET last_active_at = datetime('now') WHERE id = ?`).run(session.id);

  req.user = user;
  req.sessionId = session.id;
  next();
}

export function verifyAdminPasscode(inputPasscode: string): boolean {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    const a = Buffer.from(inputPasscode, 'utf8');
    const b = Buffer.from(envPasscode, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const row = db.prepare('SELECT password_hash FROM admin_credentials WHERE id = 1').get() as
    | {password_hash: string}
    | undefined;
  if (!row) return false;
  return verifyPassword(inputPasscode, row.password_hash);
}

export function isAdminConfigured(): boolean {
  if ((process.env.ADMIN_PASSCODE || '').trim().length > 0) return true;
  const row = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
  return Boolean(row);
}

export function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const raw = extractBearer(req);
  if (!raw) {
    res.status(401).json({error: 'Admin authentication required.'});
    return;
  }
  const tokenHash = hashToken(raw);
  const session = db
    .prepare(`SELECT id, expires_at FROM admin_sessions WHERE token_hash = ? LIMIT 1`)
    .get(tokenHash) as {id: number; expires_at: string} | undefined;

  if (!session || new Date(session.expires_at).getTime() <= Date.now()) {
    res.status(401).json({error: 'Admin session expired.'});
    return;
  }

  req.isAdmin = true;
  next();
}
