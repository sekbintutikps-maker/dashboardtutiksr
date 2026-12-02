import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_FALLBACK_SECRET;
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
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHmac('sha256', getSigningSecret()).update(token).digest('hex');
}

export function createSession(userId: number): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt
  );
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(userId);
  return rawToken;
}

export function revokeSession(rawToken: string): void {
  const tokenHash = hashToken(rawToken);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  nip: string;
  role_code: 'pengawas' | 'kepala_sekolah' | 'guru' | 'dinas';
  role_name: string;
  school_id: number | null;
  school_name: string | null;
  avatar_url: string;
  permissions: Record<
    string,
    { can_view: boolean; can_create: boolean; can_edit: boolean; can_delete: boolean; can_validate: boolean }
  >;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  rawToken?: string;
}

export function getUserPermissions(roleCode: string): AuthUser['permissions'] {
  const rows = db
    .prepare(
      'SELECT module_key, can_view, can_create, can_edit, can_delete, can_validate FROM permissions WHERE role_code = ?'
    )
    .all(roleCode) as Array<{
    module_key: string;
    can_view: number;
    can_create: number;
    can_edit: number;
    can_delete: number;
    can_validate: number;
  }>;

  const map: AuthUser['permissions'] = {};
  for (const r of rows) {
    map[r.module_key] = {
      can_view: r.can_view === 1,
      can_create: r.can_create === 1,
      can_edit: r.can_edit === 1,
      can_delete: r.can_delete === 1,
      can_validate: r.can_validate === 1,
    };
  }
  return map;
}

export function loadAuthUserById(userId: number): AuthUser | null {
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.nip, u.role_code, r.name as role_name, u.school_id, s.name as school_name, u.avatar_url
       FROM users u
       JOIN roles r ON r.code = u.role_code
       LEFT JOIN schools s ON s.id = u.school_id
       WHERE u.id = ? AND u.is_active = 1 AND u.deleted_at IS NULL`
    )
    .get(userId) as
    | {
        id: number;
        name: string;
        email: string;
        nip: string;
        role_code: 'pengawas' | 'kepala_sekolah' | 'guru' | 'dinas';
        role_name: string;
        school_id: number | null;
        school_name: string | null;
        avatar_url: string;
      }
    | undefined;

  if (!row) return null;
  return {
    ...row,
    permissions: getUserPermissions(row.role_code),
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk terlebih dahulu.' });
    return;
  }

  const rawToken = match[1].trim();
  const tokenHash = hashToken(rawToken);
  const sessionRow = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: number; expires_at: string } | undefined;

  if (!sessionRow) {
    res.status(401).json({ error: 'Token sesi tidak ditemukan atau sudah keluar.' });
    return;
  }

  if (new Date(sessionRow.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    res.status(401).json({ error: 'Sesi telah kedaluwarsa. Silakan masuk kembali.' });
    return;
  }

  const user = loadAuthUserById(sessionRow.user_id);
  if (!user) {
    res.status(401).json({ error: 'Akun pengguna tidak aktif.' });
    return;
  }

  req.user = user;
  req.rawToken = rawToken;
  next();
}

export type PermissionAction = 'can_view' | 'can_create' | 'can_edit' | 'can_delete' | 'can_validate';

export function requirePermission(moduleKey: string, action: PermissionAction) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    const perm = req.user.permissions[moduleKey];
    if (!perm || !perm[action]) {
      res.status(403).json({
        error: `Akses ditolak: peran ${req.user.role_name} tidak memiliki izin ${action} pada modul ${moduleKey}.`,
      });
      return;
    }
    next();
  };
}

export function checkSchoolScope(user: AuthUser, targetSchoolId: number): boolean {
  if (user.role_code === 'pengawas' || user.role_code === 'dinas') return true;
  if (user.school_id === null) return false;
  return Number(user.school_id) === Number(targetSchoolId);
}

export function logAudit(
  user: AuthUser | undefined,
  action: string,
  moduleKey: string,
  entityId: string | number,
  details: string
): void {
  db.prepare(
    'INSERT INTO audit_logs (user_id, user_name, role_code, action, module_key, entity_id, details) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    user?.id ?? null,
    user?.name ?? 'Anonim',
    user?.role_code ?? '',
    action,
    moduleKey,
    String(entityId),
    details
  );
}
