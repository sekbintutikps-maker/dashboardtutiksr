import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { db, seedDemoDataset } from './db';
import {
  AuthenticatedRequest,
  checkSchoolScope,
  createSession,
  hashPassword,
  loadAuthUserById,
  logAudit,
  requireAuth,
  requirePermission,
  revokeSession,
  verifyPassword,
} from './auth';
import {
  calculateSchoolProgress,
  classifyQualityScore,
  computeRaporDelta,
  DEFAULT_SCALE_THRESHOLD,
  isSafeHttpUrl,
  isValidGoogleDriveUrl,
  ScaleThreshold,
  validateNPSN,
} from '../src/utils/qualityMath';

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf']);
const ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext) && ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipe file tidak diizinkan. Hanya PNG, JPG, WEBP, atau PDF (maks. 5 MB).'));
    }
  },
});

function getSetting(key: string, fallback = ''): string {
  const row = db
    .prepare('SELECT setting_value FROM app_settings WHERE setting_key = ?')
    .get(key) as { setting_value: string } | undefined;
  return row ? row.setting_value : fallback;
}

function getScaleThresholds(): ScaleThreshold {
  try {
    const parsed = JSON.parse(getSetting('scale_thresholds', '{}'));
    return {
      baikMin: Number(parsed.baikMin) || DEFAULT_SCALE_THRESHOLD.baikMin,
      cukupMin: Number(parsed.cukupMin) || DEFAULT_SCALE_THRESHOLD.cukupMin,
      perluPenguatanMin: Number(parsed.perluPenguatanMin) || DEFAULT_SCALE_THRESHOLD.perluPenguatanMin,
    };
  } catch {
    return DEFAULT_SCALE_THRESHOLD;
  }
}

function getParamId(raw: string | string[] | undefined): number {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // ========================
  // AUTHENTICATION ROUTES
  // ========================
  router.get('/auth/status', (_req, res) => {
    const demoMode = getSetting('demo_mode', '1') === '1';
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    const adminHasPassRow = db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE role_code = 'pengawas' AND password_hash IS NOT NULL AND deleted_at IS NULL")
      .get() as { cnt: number };
    const needsBootstrap = !hasEnvPasscode && adminHasPassRow.cnt === 0;

    const demoAccounts = demoMode
      ? (db
          .prepare(
            `SELECT u.role_code, u.name, u.email, r.name as role_name, s.name as school_name
             FROM users u
             JOIN roles r ON r.code = u.role_code
             LEFT JOIN schools s ON s.id = u.school_id
             WHERE u.is_demo = 1 AND u.is_active = 1 AND u.deleted_at IS NULL
             ORDER BY u.id ASC`
          )
          .all() as Array<{ role_code: string; name: string; email: string; role_name: string; school_name: string | null }>)
      : [];

    res.json({
      demoMode,
      needsBootstrap,
      institutionName: getSetting('institution_name', 'Korwil Bidang Pendidikan'),
      demoAccounts,
    });
  });

  router.post('/auth/setup-admin', (req, res) => {
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    const adminHasPassRow = db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE role_code = 'pengawas' AND password_hash IS NOT NULL AND deleted_at IS NULL")
      .get() as { cnt: number };

    if (hasEnvPasscode || adminHasPassRow.cnt > 0) {
      res.status(403).json({ error: 'Akun administrator sudah diaktivasi.' });
      return;
    }

    const { name, email, password } = req.body as { name?: string; email?: string; password?: string };
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Kata sandi administrator minimal 8 karakter.' });
      return;
    }

    const existingAdmin = db
      .prepare("SELECT id FROM users WHERE role_code = 'pengawas' AND deleted_at IS NULL ORDER BY id ASC LIMIT 1")
      .get() as { id: number } | undefined;

    const passHash = hashPassword(password);
    let adminId: number;

    if (existingAdmin) {
      adminId = existingAdmin.id;
      db.prepare(
        "UPDATE users SET password_hash = ?, name = COALESCE(NULLIF(?, ''), name), email = COALESCE(NULLIF(?, ''), email), updated_at = datetime('now') WHERE id = ?"
      ).run(passHash, (name || '').trim(), (email || '').trim().toLowerCase(), adminId);
    } else {
      const cleanEmail = (email || '').trim().toLowerCase() || 'pengawas@sekolahbina.id';
      const cleanName = (name || '').trim() || 'Pengawas Sekolah Administrator';
      const ins = db
        .prepare("INSERT INTO users (name, email, role_code, password_hash, is_active, is_demo) VALUES (?, ?, 'pengawas', ?, 1, 0)")
        .run(cleanName, cleanEmail, passHash);
      adminId = Number(ins.lastInsertRowid);
    }

    const token = createSession(adminId);
    const user = loadAuthUserById(adminId);
    logAudit(user || undefined, 'ADMIN_BOOTSTRAP_CLAIM', 'manajemen_pengguna', adminId, 'Aktivasi kata sandi administrator pertama.');
    res.json({ token, user });
  });

  router.post('/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const row = db
      .prepare('SELECT id, password_hash, role_code, is_active FROM users WHERE LOWER(email) = ? AND deleted_at IS NULL')
      .get(cleanEmail) as { id: number; password_hash: string | null; role_code: string; is_active: number } | undefined;

    if (!row || row.is_active !== 1) {
      res.status(401).json({ error: 'Email atau kata sandi tidak valid.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    let valid = false;
    if (row.role_code === 'pengawas' && envPasscode && password === envPasscode) {
      valid = true;
    } else if (row.password_hash && verifyPassword(password, row.password_hash)) {
      valid = true;
    }

    if (!valid) {
      res.status(401).json({ error: 'Email atau kata sandi tidak valid.' });
      return;
    }

    const token = createSession(row.id);
    const user = loadAuthUserById(row.id);
    logAudit(user || undefined, 'LOGIN', 'manajemen_pengguna', row.id, 'Masuk melalui kredensial akun.');
    res.json({ token, user });
  });

  router.post('/auth/demo-login', (req, res) => {
    if (getSetting('demo_mode', '1') !== '1') {
      res.status(403).json({ error: 'Mode demonstrasi telah dinonaktifkan oleh administrator.' });
      return;
    }
    const { roleCode } = req.body as { roleCode?: string };
    const row = db
      .prepare('SELECT id FROM users WHERE role_code = ? AND is_demo = 1 AND is_active = 1 AND deleted_at IS NULL ORDER BY id ASC LIMIT 1')
      .get(roleCode || '') as { id: number } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Akun demonstrasi untuk peran tersebut tidak tersedia.' });
      return;
    }

    const token = createSession(row.id);
    const user = loadAuthUserById(row.id);
    logAudit(user || undefined, 'DEMO_LOGIN', 'manajemen_pengguna', row.id, `Masuk akun demonstrasi (${roleCode}).`);
    res.json({ token, user });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  router.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.rawToken) revokeSession(req.rawToken);
    logAudit(req.user, 'LOGOUT', 'manajemen_pengguna', req.user?.id || '', 'Keluar dari sesi aplikasi.');
    res.json({ ok: true });
  });

  router.put('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const { name, nip } = req.body as { name?: string; nip?: string };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    db.prepare("UPDATE users SET name = ?, nip = ?, updated_at = datetime('now') WHERE id = ?").run(
      name.trim(),
      (nip || '').trim(),
      req.user!.id
    );
    const updated = loadAuthUserById(req.user!.id);
    logAudit(req.user, 'UPDATE_PROFILE', 'manajemen_pengguna', req.user!.id, 'Memperbarui profil akun pribadi.');
    res.json({ user: updated });
  });

  router.post('/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as { password_hash: string | null };
    if (row.password_hash) {
      if (!currentPassword || !verifyPassword(currentPassword, row.password_hash)) {
        res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
        return;
      }
    }
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      hashPassword(newPassword),
      req.user!.id
    );
    logAudit(req.user, 'CHANGE_PASSWORD', 'manajemen_pengguna', req.user!.id, 'Mengganti kata sandi akun.');
    res.json({ ok: true });
  });

  // ========================
  // FILE UPLOAD (SECURED)
  // ========================
  router.post('/upload', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Gagal mengunggah berkas.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Tidak ada berkas yang dikirim.' });
        return;
      }
      const url = `/uploads/${req.file.filename}`;
      logAudit(req.user, 'UPLOAD_FILE', 'dokumen_drive', req.file.filename, `Unggah berkas ${req.file.originalname}`);
      res.json({ url, filename: req.file.originalname, size: req.file.size });
    });
  });

  // ========================
  // MODULE A: DASHBOARD UTAMA
  // ========================
  router.get('/dashboard', requireAuth, requirePermission('dashboard', 'can_view'), (req: AuthenticatedRequest, res) => {
    const year = Number(req.query.year) || 2026;
    const schoolIdFilter = Number(req.query.schoolId) || 0;
    const statusFilter = String(req.query.status || '');
    const levelFilter = String(req.query.level || '');

    let schoolWhere = 'WHERE deleted_at IS NULL';
    const params: (string | number)[] = [];
    if (schoolIdFilter > 0) {
      schoolWhere += ' AND id = ?';
      params.push(schoolIdFilter);
    }
    if (statusFilter === 'Negeri' || statusFilter === 'Swasta') {
      schoolWhere += ' AND status = ?';
      params.push(statusFilter);
    }
    if (['SD', 'SMP', 'SMA', 'SMK', 'SLB', 'TK'].includes(levelFilter)) {
      schoolWhere += ' AND level = ?';
      params.push(levelFilter);
    }

    const schools = db
      .prepare(`SELECT * FROM schools ${schoolWhere} ORDER BY name ASC`)
      .all(...params) as Array<Record<string, unknown>>;
    const schoolIds = schools.map((s) => Number(s.id));
    const thresholds = getScaleThresholds();

    const negeriCount = schools.filter((s) => s.status === 'Negeri').length;
    const swastaCount = schools.filter((s) => s.status === 'Swasta').length;
    const principalCount = schools.filter((s) => String(s.principal_name || '').trim() !== '').length;
    const teacherCount = schools.reduce((sum, s) => sum + Number(s.teacher_count || 0), 0);
    const studentCount = schools.reduce((sum, s) => sum + Number(s.student_count || 0), 0);

    const snpRows = db
      .prepare('SELECT school_id, year, score FROM school_quality_assessments')
      .all() as Array<{ school_id: number; year: number; score: number }>;
    const raporRows = db
      .prepare('SELECT school_id, year, score FROM rapor_assessments')
      .all() as Array<{ school_id: number; year: number; score: number }>;

    const idSet = new Set(schoolIds);
    const snpCurrent = snpRows.filter((r) => idSet.has(r.school_id) && r.year === year);
    const raporCurrent = raporRows.filter((r) => idSet.has(r.school_id) && r.year === year);

    const allQualityScores = [...snpCurrent.map((r) => r.score), ...raporCurrent.map((r) => r.score)];
    const avgQualityScore = allQualityScores.length
      ? Math.round((allQualityScores.reduce((a, b) => a + b, 0) / allQualityScores.length) * 10) / 10
      : 0;

    // Trend across available years
    const yearsList = Array.from(new Set([...snpRows.map((r) => r.year), ...raporRows.map((r) => r.year)])).sort();
    const qualityTrend = yearsList.map((yr) => {
      const snpYr = snpRows.filter((r) => idSet.has(r.school_id) && r.year === yr);
      const rapYr = raporRows.filter((r) => idSet.has(r.school_id) && r.year === yr);
      const snpAvg = snpYr.length ? Math.round((snpYr.reduce((a, b) => a + b.score, 0) / snpYr.length) * 10) / 10 : 0;
      const raporAvg = rapYr.length ? Math.round((rapYr.reduce((a, b) => a + b.score, 0) / rapYr.length) * 10) / 10 : 0;
      return { year: String(yr), snpAvg, raporAvg };
    });

    // School comparison
    const schoolComparison = schools.map((s) => {
      const sid = Number(s.id);
      const sSnp = snpCurrent.filter((r) => r.school_id === sid);
      const sRap = raporCurrent.filter((r) => r.school_id === sid);
      const snpAvg = sSnp.length ? Math.round((sSnp.reduce((a, b) => a + b.score, 0) / sSnp.length) * 10) / 10 : 0;
      const raporAvg = sRap.length ? Math.round((sRap.reduce((a, b) => a + b.score, 0) / sRap.length) * 10) / 10 : 0;
      const combined = sSnp.length + sRap.length > 0 ? Math.round(((snpAvg + raporAvg) / (sSnp.length && sRap.length ? 2 : 1)) * 10) / 10 : 0;
      return {
        id: sid,
        name: String(s.name),
        shortName: String(s.name).replace(' (Demo)', '').slice(0, 22),
        status: String(s.status),
        level: String(s.level),
        snpAvg,
        raporAvg,
        combined,
        category: classifyQualityScore(combined, thresholds),
      };
    });

    const sortedByQuality = [...schoolComparison].sort((a, b) => b.combined - a.combined);
    const topSchools = sortedByQuality.slice(0, 3);
    const needsMentoringSchools = [...schoolComparison]
      .sort((a, b) => a.combined - b.combined)
      .filter((s) => s.combined < thresholds.cukupMin || sortedByQuality.indexOf(s) >= Math.max(0, sortedByQuality.length - 3))
      .slice(0, 3);

    // Work programs
    const workPrograms = db
      .prepare('SELECT * FROM work_programs WHERE deleted_at IS NULL AND year = ?')
      .all(year) as Array<{ id: number; title: string; status: string; progress_pct: number; schedule_date: string; pic_name: string }>;
    const wpAvgProgress = workPrograms.length
      ? Math.round((workPrograms.reduce((sum, w) => sum + Number(w.progress_pct || 0), 0) / workPrograms.length) * 10) / 10
      : 0;
    const wpStatuses = ['Belum Dimulai', 'Sedang Berlangsung', 'Selesai', 'Tertunda'];
    const workProgramChart = wpStatuses.map((st) => ({
      name: st,
      value: workPrograms.filter((w) => w.status === st).length,
    }));

    // Supervisions & Follow ups
    const manSupRows = db
      .prepare('SELECT id, school_id, execution_date, findings, recommendations FROM managerial_supervisions WHERE deleted_at IS NULL')
      .all() as Array<{ id: number; school_id: number; execution_date: string; findings: string; recommendations: string }>;
    const akaSupRows = db
      .prepare('SELECT id, school_id, teacher_name, execution_date, findings, recommendations FROM academic_supervisions WHERE deleted_at IS NULL')
      .all() as Array<{ id: number; school_id: number; teacher_name: string; execution_date: string; findings: string; recommendations: string }>;

    const filteredMan = manSupRows.filter((r) => idSet.has(r.school_id));
    const filteredAka = akaSupRows.filter((r) => idSet.has(r.school_id));
    const totalSupervisions = filteredMan.length + filteredAka.length;

    const followUps = db
      .prepare(
        `SELECT f.*, s.name as school_name
         FROM follow_ups f
         JOIN schools s ON s.id = f.school_id
         WHERE f.deleted_at IS NULL
         ORDER BY f.target_date ASC`
      )
      .all() as Array<{ id: number; school_id: number; school_name: string; finding_summary: string; pic_name: string; target_date: string; status: string }>;
    const filteredFollowUps = followUps.filter((f) => idSet.has(f.school_id));
    const unfinishedFollowUps = filteredFollowUps.filter((f) => f.status !== 'Selesai').length;

    const fuStatuses = ['Belum Ditindaklanjuti', 'Sedang Ditindaklanjuti', 'Perlu Verifikasi', 'Selesai'];
    const followUpChart = fuStatuses.map((st) => ({
      name: st,
      value: filteredFollowUps.filter((f) => f.status === st).length,
    }));

    const deadlineFollowUps = filteredFollowUps.filter((f) => f.status !== 'Selesai').slice(0, 5);
    const upcomingSchedules = workPrograms
      .filter((w) => w.status !== 'Selesai')
      .sort((a, b) => a.schedule_date.localeCompare(b.schedule_date))
      .slice(0, 5);

    const recentActivities = db
      .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 6')
      .all();

    const priorityPrograms = db
      .prepare('SELECT id, name, progress_pct FROM priority_programs WHERE deleted_at IS NULL AND is_archived = 0 ORDER BY id ASC LIMIT 6')
      .all();

    const latestGoodPractices = db
      .prepare(
        `SELECT g.*, s.name as school_name
         FROM good_practices g
         JOIN schools s ON s.id = g.school_id
         WHERE g.deleted_at IS NULL
         ORDER BY g.id DESC LIMIT 3`
      )
      .all();

    const latestAchievements = db
      .prepare(
        `SELECT a.*, s.name as school_name
         FROM achievements a
         JOIN schools s ON s.id = a.school_id
         WHERE a.deleted_at IS NULL
         ORDER BY a.id DESC LIMIT 3`
      )
      .all();

    const latestAnnouncements = db
      .prepare("SELECT * FROM announcements WHERE deleted_at IS NULL AND publication_status = 'Dipublikasikan' ORDER BY publish_date DESC LIMIT 3")
      .all();

    res.json({
      stats: {
        schoolCount: schools.length,
        negeriCount,
        swastaCount,
        principalCount,
        teacherCount,
        studentCount,
        avgQualityScore,
        workProgramCompletionPct: wpAvgProgress,
        totalSupervisions,
        unfinishedFollowUps,
      },
      qualityTrend,
      workProgramChart,
      followUpChart,
      schoolComparison,
      topSchools,
      needsMentoringSchools,
      upcomingSchedules,
      deadlineFollowUps,
      recentActivities,
      priorityPrograms,
      latestGoodPractices,
      latestAchievements,
      latestAnnouncements,
      demoMode: getSetting('demo_mode', '1') === '1',
    });
  });

  // ========================
  // MODULE B & C: SCHOOLS & MAP
  // ========================
  router.get('/schools', requireAuth, requirePermission('profil_sekolah', 'can_view'), (req: AuthenticatedRequest, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const district = String(req.query.district || '').trim();
    const status = String(req.query.status || '').trim();
    const level = String(req.query.level || '').trim();
    const qualityFilter = String(req.query.quality || '').trim();
    const year = Number(req.query.year) || 2026;

    const thresholds = getScaleThresholds();
    const rows = db
      .prepare('SELECT * FROM schools WHERE deleted_at IS NULL ORDER BY name ASC')
      .all() as Array<Record<string, unknown>>;

    const snpRows = db
      .prepare('SELECT school_id, score FROM school_quality_assessments WHERE year = ?')
      .all(year) as Array<{ school_id: number; score: number }>;
    const raporRows = db
      .prepare('SELECT school_id, score FROM rapor_assessments WHERE year = ?')
      .all(year) as Array<{ school_id: number; score: number }>;

    const enriched = rows
      .map((s): Record<string, unknown> & { snpAvg: number; raporAvg: number; qualityScore: number; qualityCategory: string } => {
        const sid = Number(s.id);
        const sSnp = snpRows.filter((r) => r.school_id === sid);
        const sRap = raporRows.filter((r) => r.school_id === sid);
        const snpAvg = sSnp.length ? Math.round((sSnp.reduce((a, b) => a + b.score, 0) / sSnp.length) * 10) / 10 : 0;
        const raporAvg = sRap.length ? Math.round((sRap.reduce((a, b) => a + b.score, 0) / sRap.length) * 10) / 10 : 0;
        const qualityScore = sSnp.length + sRap.length > 0 ? Math.round(((snpAvg + raporAvg) / (sSnp.length && sRap.length ? 2 : 1)) * 10) / 10 : 0;
        const qualityCategory = classifyQualityScore(qualityScore, thresholds);
        return {
          ...s,
          snpAvg,
          raporAvg,
          qualityScore,
          qualityCategory,
        };
      })
      .filter((s) => {
        if (search) {
          const hay = `${s.name} ${s.npsn} ${s.district} ${s.principal_name}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        if (district && s.district !== district) return false;
        if (status && s.status !== status) return false;
        if (level && s.level !== level) return false;
        if (qualityFilter && s.qualityCategory !== qualityFilter) return false;
        return true;
      });

    res.json({ schools: enriched });
  });

  router.get('/schools/:id', requireAuth, requirePermission('profil_sekolah', 'can_view'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID sekolah tidak valid.' });
      return;
    }

    const school = db.prepare('SELECT * FROM schools WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!school) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    const profile = db.prepare('SELECT * FROM school_profiles WHERE school_id = ?').get(id);
    const teachers = db.prepare('SELECT * FROM teachers WHERE school_id = ? AND deleted_at IS NULL ORDER BY id ASC').all(id);
    const students = db.prepare('SELECT * FROM students WHERE school_id = ? ORDER BY id ASC').all(id);
    const snpAssessments = db
      .prepare(
        `SELECT a.*, st.code as standard_code, st.name as standard_name
         FROM school_quality_assessments a
         JOIN standards st ON st.id = a.standard_id
         WHERE a.school_id = ? ORDER BY a.year DESC, st.sort_order ASC`
      )
      .all(id);
    const raporAssessments = db
      .prepare(
        `SELECT r.*, ri.code as indicator_code, ri.name as indicator_name
         FROM rapor_assessments r
         JOIN rapor_indicators ri ON ri.id = r.indicator_id
         WHERE r.school_id = ? ORDER BY r.year DESC, ri.sort_order ASC`
      )
      .all(id);
    const managerialSupervisions = db
      .prepare('SELECT * FROM managerial_supervisions WHERE school_id = ? AND deleted_at IS NULL ORDER BY execution_date DESC')
      .all(id);
    const academicSupervisions = db
      .prepare('SELECT * FROM academic_supervisions WHERE school_id = ? AND deleted_at IS NULL ORDER BY execution_date DESC')
      .all(id);
    const documents = db
      .prepare('SELECT * FROM school_documents WHERE school_id = ? AND deleted_at IS NULL ORDER BY updated_date DESC')
      .all(id);
    const achievements = db
      .prepare('SELECT * FROM achievements WHERE school_id = ? AND deleted_at IS NULL ORDER BY year DESC')
      .all(id);
    const goodPractices = db
      .prepare('SELECT * FROM good_practices WHERE school_id = ? AND deleted_at IS NULL ORDER BY activity_date DESC')
      .all(id);
    const history = db
      .prepare('SELECT * FROM school_history WHERE school_id = ? ORDER BY year DESC, id DESC')
      .all(id);

    res.json({
      school,
      profile,
      teachers,
      students,
      snpAssessments,
      raporAssessments,
      managerialSupervisions,
      academicSupervisions,
      documents,
      achievements,
      goodPractices,
      history,
    });
  });

  router.post('/schools', requireAuth, requirePermission('profil_sekolah', 'can_create'), (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const npsn = String(body.npsn || '').trim();
    const name = String(body.name || '').trim();
    const status = String(body.status || '');
    const level = String(body.level || '');
    const address = String(body.address || '').trim();
    const district = String(body.district || '').trim();
    const principalName = String(body.principal_name || '').trim();

    if (!validateNPSN(npsn)) {
      res.status(400).json({ error: 'NPSN wajib berupa 8 digit angka.' });
      return;
    }
    if (!name || !address || !district || !principalName) {
      res.status(400).json({ error: 'Nama sekolah, alamat, kecamatan, dan nama kepala sekolah wajib diisi.' });
      return;
    }
    if (!['Negeri', 'Swasta'].includes(status) || !['SD', 'SMP', 'SMA', 'SMK', 'SLB', 'TK'].includes(level)) {
      res.status(400).json({ error: 'Status atau jenjang sekolah tidak valid.' });
      return;
    }

    const dup = db.prepare('SELECT id FROM schools WHERE npsn = ? AND deleted_at IS NULL').get(npsn);
    if (dup) {
      res.status(409).json({ error: `NPSN ${npsn} sudah terdaftar. Duplikasi NPSN tidak diperbolehkan.` });
      return;
    }

    const website = String(body.website || '').trim();
    if (website && !isSafeHttpUrl(website)) {
      res.status(400).json({ error: 'Format tautan website harus diawali http:// atau https://.' });
      return;
    }

    const lat = body.latitude !== '' && body.latitude !== null && body.latitude !== undefined ? Number(body.latitude) : null;
    const lng = body.longitude !== '' && body.longitude !== null && body.longitude !== undefined ? Number(body.longitude) : null;

    const ins = db
      .prepare(
        `INSERT INTO schools (npsn, name, status, level, address, district, principal_name, teacher_count, student_count, accreditation, phone, email, website, latitude, longitude, logo_url, photo_url, is_demo, created_by, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        npsn,
        name,
        status,
        level,
        address,
        district,
        principalName,
        Number(body.teacher_count) || 0,
        Number(body.student_count) || 0,
        String(body.accreditation || 'B'),
        String(body.phone || ''),
        String(body.email || ''),
        website,
        Number.isFinite(lat) ? lat : null,
        Number.isFinite(lng) ? lng : null,
        String(body.logo_url || ''),
        String(body.photo_url || ''),
        req.user!.id,
        req.user!.id
      );

    const newId = Number(ins.lastInsertRowid);
    db.prepare(
      `INSERT INTO school_profiles (school_id, vision, mission, goals, flagship_programs, slogan, innovation_summary, characteristics)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId,
      String(body.vision || ''),
      String(body.mission || ''),
      String(body.goals || ''),
      String(body.flagship_programs || ''),
      String(body.slogan || ''),
      String(body.innovation_summary || ''),
      String(body.characteristics || '')
    );

    logAudit(req.user, 'CREATE_SCHOOL', 'profil_sekolah', newId, `Menambahkan sekolah ${name} (NPSN ${npsn}).`);
    res.status(201).json({ id: newId });
  });

  router.put('/schools/:id', requireAuth, requirePermission('profil_sekolah', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    if (!id || !checkSchoolScope(req.user!, id)) {
      res.status(403).json({ error: 'Anda hanya dapat memperbarui profil sekolah binaan sesuai kewenangan.' });
      return;
    }

    const existing = db.prepare('SELECT id, npsn FROM schools WHERE id = ? AND deleted_at IS NULL').get(id) as { id: number; npsn: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const npsn = String(body.npsn || existing.npsn).trim();
    if (!validateNPSN(npsn)) {
      res.status(400).json({ error: 'NPSN wajib 8 digit angka.' });
      return;
    }
    const dup = db.prepare('SELECT id FROM schools WHERE npsn = ? AND id != ? AND deleted_at IS NULL').get(npsn, id);
    if (dup) {
      res.status(409).json({ error: `NPSN ${npsn} sudah digunakan oleh sekolah lain.` });
      return;
    }

    const website = String(body.website || '').trim();
    if (website && !isSafeHttpUrl(website)) {
      res.status(400).json({ error: 'URL website harus diawali http:// atau https://.' });
      return;
    }

    const lat = body.latitude !== '' && body.latitude !== null && body.latitude !== undefined ? Number(body.latitude) : null;
    const lng = body.longitude !== '' && body.longitude !== null && body.longitude !== undefined ? Number(body.longitude) : null;

    db.prepare(
      `UPDATE schools
       SET npsn = ?, name = ?, status = ?, level = ?, address = ?, district = ?, principal_name = ?,
           teacher_count = ?, student_count = ?, accreditation = ?, phone = ?, email = ?, website = ?,
           latitude = ?, longitude = ?, logo_url = ?, photo_url = ?, updated_at = datetime('now'), updated_by = ?
       WHERE id = ?`
    ).run(
      npsn,
      String(body.name || ''),
      String(body.status || 'Negeri'),
      String(body.level || 'SD'),
      String(body.address || ''),
      String(body.district || ''),
      String(body.principal_name || ''),
      Number(body.teacher_count) || 0,
      Number(body.student_count) || 0,
      String(body.accreditation || 'B'),
      String(body.phone || ''),
      String(body.email || ''),
      website,
      Number.isFinite(lat) ? lat : null,
      Number.isFinite(lng) ? lng : null,
      String(body.logo_url || ''),
      String(body.photo_url || ''),
      req.user!.id,
      id
    );

    db.prepare(
      `UPDATE school_profiles
       SET vision = ?, mission = ?, goals = ?, flagship_programs = ?, slogan = ?, innovation_summary = ?, characteristics = ?, updated_at = datetime('now')
       WHERE school_id = ?`
    ).run(
      String(body.vision || ''),
      String(body.mission || ''),
      String(body.goals || ''),
      String(body.flagship_programs || ''),
      String(body.slogan || ''),
      String(body.innovation_summary || ''),
      String(body.characteristics || ''),
      id
    );

    logAudit(req.user, 'UPDATE_SCHOOL', 'profil_sekolah', id, `Memperbarui profil sekolah ID ${id}.`);
    res.json({ ok: true });
  });

  router.delete('/schools/:id', requireAuth, requirePermission('profil_sekolah', 'can_delete'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID sekolah tidak valid.' });
      return;
    }
    db.prepare("UPDATE schools SET deleted_at = datetime('now'), updated_by = ? WHERE id = ?").run(req.user!.id, id);
    logAudit(req.user, 'DELETE_SCHOOL', 'profil_sekolah', id, `Menghapus (soft-delete) sekolah ID ${id}.`);
    res.json({ ok: true });
  });

  router.post('/schools/:id/teachers', requireAuth, requirePermission('profil_sekolah', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    if (!id || !checkSchoolScope(req.user!, id)) {
      res.status(403).json({ error: 'Akses ditolak untuk sekolah ini.' });
      return;
    }
    const { name, nip, position, subject, employment_status, qualification, is_certified } = req.body as Record<string, unknown>;
    if (!String(name || '').trim()) {
      res.status(400).json({ error: 'Nama pendidik/tenaga kependidikan wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        'INSERT INTO teachers (school_id, name, nip, position, subject, employment_status, qualification, is_certified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        id,
        String(name).trim(),
        String(nip || ''),
        String(position || 'Guru'),
        String(subject || ''),
        String(employment_status || 'PNS'),
        String(qualification || 'S1'),
        is_certified ? 1 : 0
      );
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.post('/schools/:id/students', requireAuth, requirePermission('profil_sekolah', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    if (!id || !checkSchoolScope(req.user!, id)) {
      res.status(403).json({ error: 'Akses ditolak untuk sekolah ini.' });
      return;
    }
    const { academic_year, grade_level, male_count, female_count, rombel_count } = req.body as Record<string, unknown>;
    if (!String(grade_level || '').trim()) {
      res.status(400).json({ error: 'Tingkat / rombel wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        'INSERT INTO students (school_id, academic_year, grade_level, male_count, female_count, rombel_count) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        id,
        String(academic_year || '2025/2026'),
        String(grade_level).trim(),
        Number(male_count) || 0,
        Number(female_count) || 0,
        Number(rombel_count) || 1
      );
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  // ========================
  // MODULE D: 8 SNP
  // ========================
  router.get('/snp', requireAuth, requirePermission('mutu_snp', 'can_view'), (req: AuthenticatedRequest, res) => {
    const schoolId = Number(req.query.schoolId) || 0;
    const year = Number(req.query.year) || 2026;
    const thresholds = getScaleThresholds();

    const standards = db.prepare('SELECT * FROM standards ORDER BY sort_order ASC').all() as Array<{ id: number; code: string; name: string; description: string }>;
    const indicators = db.prepare('SELECT * FROM standard_indicators WHERE is_active = 1 ORDER BY id ASC').all();
    const schools = db.prepare('SELECT id, name, status, level FROM schools WHERE deleted_at IS NULL ORDER BY name ASC').all() as Array<{ id: number; name: string; status: string; level: string }>;

    const assessments = db
      .prepare(
        `SELECT a.*, s.name as school_name, st.code as standard_code, st.name as standard_name
         FROM school_quality_assessments a
         JOIN schools s ON s.id = a.school_id AND s.deleted_at IS NULL
         JOIN standards st ON st.id = a.standard_id
         WHERE a.year = ? ${schoolId > 0 ? 'AND a.school_id = ?' : ''}
         ORDER BY s.name ASC, st.sort_order ASC`
      )
      .all(...(schoolId > 0 ? [year, schoolId] : [year])) as Array<Record<string, unknown>>;

    const prevAssessments = db
      .prepare('SELECT school_id, standard_id, score FROM school_quality_assessments WHERE year = ?')
      .all(year - 1) as Array<{ school_id: number; standard_id: number; score: number }>;

    const radarData = standards.map((st) => {
      const curRows = assessments.filter((a) => Number(a.standard_id) === st.id);
      const prevRows = prevAssessments.filter(
        (p) => p.standard_id === st.id && (schoolId === 0 || p.school_id === schoolId)
      );
      const avgCur = curRows.length ? Math.round((curRows.reduce((acc, r) => acc + Number(r.score), 0) / curRows.length) * 10) / 10 : 0;
      const avgPrev = prevRows.length ? Math.round((prevRows.reduce((acc, r) => acc + r.score, 0) / prevRows.length) * 10) / 10 : 0;
      return {
        standardId: st.id,
        code: st.code,
        subject: st.name.replace('Standar ', ''),
        fullName: st.name,
        score: avgCur,
        previousScore: avgPrev,
      };
    });

    const sortedRadar = [...radarData].filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
    const strongestStandard = sortedRadar[0] || null;
    const weakestStandard = sortedRadar[sortedRadar.length - 1] || null;

    // School comparison across 8 SNP
    const schoolRanking = schools
      .map((sc) => {
        const rows = assessments.filter((a) => Number(a.school_id) === sc.id);
        const avg = rows.length ? Math.round((rows.reduce((acc, r) => acc + Number(r.score), 0) / rows.length) * 10) / 10 : 0;
        const byCode: Record<string, number> = {};
        for (const r of rows) {
          byCode[String(r.standard_code)] = Number(r.score);
        }
        return {
          ...sc,
          avgScore: avg,
          category: classifyQualityScore(avg, thresholds),
          byCode,
        };
      })
      .sort((a, b) => b.avgScore - a.avgScore);

    res.json({
      standards,
      indicators,
      schools,
      assessments,
      radarData,
      strongestStandard,
      weakestStandard,
      schoolRanking,
      thresholds,
    });
  });

  router.post('/snp/assessments', requireAuth, requirePermission('mutu_snp', 'can_create'), (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const schoolId = Number(body.school_id);
    const standardId = Number(body.standard_id);
    const year = Number(body.year) || 2026;
    const score = Number(body.score);

    if (!schoolId || !standardId || !Number.isFinite(score) || score < 0 || score > 100) {
      res.status(400).json({ error: 'Sekolah, standar SNP, dan skor (0–100) wajib valid.' });
      return;
    }
    if (!checkSchoolScope(req.user!, schoolId)) {
      res.status(403).json({ error: 'Anda hanya dapat mengisi penilaian untuk sekolah yang ditugaskan.' });
      return;
    }

    const evidenceUrl = String(body.evidence_url || '').trim();
    if (evidenceUrl && !isSafeHttpUrl(evidenceUrl) && !evidenceUrl.startsWith('/uploads/')) {
      res.status(400).json({ error: 'Tautan bukti pendukung harus berupa URL http/https yang valid.' });
      return;
    }

    const thresholds = getScaleThresholds();
    const category = classifyQualityScore(score, thresholds);
    const dataSource = ['aktual', 'input_pengguna', 'demonstrasi'].includes(String(body.data_source))
      ? String(body.data_source)
      : 'input_pengguna';

    db.prepare(
      `INSERT INTO school_quality_assessments
       (school_id, standard_id, year, indicator_summary, score, category, evidence_url, supervisor_notes, recommendation, data_source, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(school_id, standard_id, year) DO UPDATE SET
         indicator_summary = excluded.indicator_summary,
         score = excluded.score,
         category = excluded.category,
         evidence_url = excluded.evidence_url,
         supervisor_notes = excluded.supervisor_notes,
         recommendation = excluded.recommendation,
         data_source = excluded.data_source,
         updated_at = datetime('now')`
    ).run(
      schoolId,
      standardId,
      year,
      String(body.indicator_summary || ''),
      score,
      category,
      evidenceUrl,
      String(body.supervisor_notes || ''),
      String(body.recommendation || ''),
      dataSource,
      req.user!.id
    );

    logAudit(req.user, 'UPSERT_SNP', 'mutu_snp', `${schoolId}-${standardId}-${year}`, `Skor SNP diperbarui menjadi ${score} (${category}).`);
    res.json({ ok: true, category });
  });

  router.put('/snp/assessments/:id/validate', requireAuth, requirePermission('mutu_snp', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    db.prepare("UPDATE school_quality_assessments SET is_validated = 1, validated_by = ?, updated_at = datetime('now') WHERE id = ?").run(req.user!.id, id);
    logAudit(req.user, 'VALIDATE_SNP', 'mutu_snp', id, 'Validasi penilaian 8 SNP.');
    res.json({ ok: true });
  });

  router.post('/snp/indicators', requireAuth, requirePermission('mutu_snp', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const { standard_id, code, title, max_score } = req.body as Record<string, unknown>;
    if (!standard_id || !String(code || '').trim() || !String(title || '').trim()) {
      res.status(400).json({ error: 'Standar, kode indikator, dan nama indikator wajib diisi.' });
      return;
    }
    const ins = db
      .prepare('INSERT INTO standard_indicators (standard_id, code, title, max_score) VALUES (?, ?, ?, ?)')
      .run(Number(standard_id), String(code).trim(), String(title).trim(), Number(max_score) || 100);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  // ========================
  // MODULE E: 6 RAPOR PENDIDIKAN
  // ========================
  router.get('/rapor', requireAuth, requirePermission('rapor_pendidikan', 'can_view'), (req: AuthenticatedRequest, res) => {
    const schoolId = Number(req.query.schoolId) || 0;
    const year = Number(req.query.year) || 2026;
    const thresholds = getScaleThresholds();

    const indicators = db.prepare('SELECT * FROM rapor_indicators ORDER BY sort_order ASC').all() as Array<{ id: number; code: string; name: string; description: string }>;
    const schools = db.prepare('SELECT id, name, status, level FROM schools WHERE deleted_at IS NULL ORDER BY name ASC').all() as Array<{ id: number; name: string; status: string; level: string }>;

    const assessments = db
      .prepare(
        `SELECT r.*, s.name as school_name, ri.code as indicator_code, ri.name as indicator_name
         FROM rapor_assessments r
         JOIN schools s ON s.id = r.school_id AND s.deleted_at IS NULL
         JOIN rapor_indicators ri ON ri.id = r.indicator_id
         WHERE r.year = ? ${schoolId > 0 ? 'AND r.school_id = ?' : ''}
         ORDER BY s.name ASC, ri.sort_order ASC`
      )
      .all(...(schoolId > 0 ? [year, schoolId] : [year])) as Array<Record<string, unknown>>;

    const prevAssessments = db
      .prepare('SELECT school_id, indicator_id, score FROM rapor_assessments WHERE year = ?')
      .all(year - 1) as Array<{ school_id: number; indicator_id: number; score: number }>;

    const enrichedAssessments = assessments.map((a): Record<string, unknown> => {
      const prev =
        a.previous_score !== null && a.previous_score !== undefined
          ? Number(a.previous_score)
          : prevAssessments.find(
              (p) => p.school_id === Number(a.school_id) && p.indicator_id === Number(a.indicator_id)
            )?.score ?? null;
      const deltaInfo = computeRaporDelta(Number(a.score), prev);
      return { ...a, previous_score: prev, delta: deltaInfo.delta, trend: deltaInfo.trend };
    });

    const chartData = indicators.map((ind) => {
      const curRows = enrichedAssessments.filter((a) => Number(a.indicator_id) === ind.id);
      const prevRows = prevAssessments.filter(
        (p) => p.indicator_id === ind.id && (schoolId === 0 || p.school_id === schoolId)
      );
      const avgCur = curRows.length ? Math.round((curRows.reduce((s, r) => s + Number(r.score), 0) / curRows.length) * 10) / 10 : 0;
      const avgPrev = prevRows.length ? Math.round((prevRows.reduce((s, r) => s + r.score, 0) / prevRows.length) * 10) / 10 : 0;
      return {
        code: ind.code,
        name: `${ind.code} ${ind.name}`,
        shortName: ind.code,
        score: avgCur,
        previousScore: avgPrev,
      };
    });

    const sorted = [...chartData].filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
    const schoolRanking = schools
      .map((sc) => {
        const rows = enrichedAssessments.filter((a) => Number(a.school_id) === sc.id);
        const avg = rows.length ? Math.round((rows.reduce((s, r) => s + Number(r.score), 0) / rows.length) * 10) / 10 : 0;
        const byCode: Record<string, number> = {};
        for (const r of rows) byCode[String(r.indicator_code)] = Number(r.score);
        return { ...sc, avgScore: avg, category: classifyQualityScore(avg, thresholds), byCode };
      })
      .sort((a, b) => b.avgScore - a.avgScore);

    res.json({
      indicators,
      schools,
      assessments: enrichedAssessments,
      chartData,
      strongestIndicator: sorted[0] || null,
      weakestIndicator: sorted[sorted.length - 1] || null,
      schoolRanking,
    });
  });

  router.post('/rapor/assessments', requireAuth, requirePermission('rapor_pendidikan', 'can_create'), (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const schoolId = Number(body.school_id);
    const indicatorId = Number(body.indicator_id);
    const year = Number(body.year) || 2026;
    const score = Number(body.score);

    if (!schoolId || !indicatorId || !Number.isFinite(score) || score < 0 || score > 100) {
      res.status(400).json({ error: 'Sekolah, indikator Rapor, dan skor (0–100) wajib valid.' });
      return;
    }
    if (!checkSchoolScope(req.user!, schoolId)) {
      res.status(403).json({ error: 'Akses ditolak untuk sekolah ini.' });
      return;
    }

    const prevRow = db
      .prepare('SELECT score FROM rapor_assessments WHERE school_id = ? AND indicator_id = ? AND year = ?')
      .get(schoolId, indicatorId, year - 1) as { score: number } | undefined;
    const previousScore =
      body.previous_score !== '' && body.previous_score !== null && body.previous_score !== undefined
        ? Number(body.previous_score)
        : prevRow?.score ?? null;

    const category = classifyQualityScore(score, getScaleThresholds());
    const dataSource = ['aktual', 'input_pengguna', 'demonstrasi'].includes(String(body.data_source))
      ? String(body.data_source)
      : 'input_pengguna';

    db.prepare(
      `INSERT INTO rapor_assessments
       (school_id, indicator_id, year, achievement_label, score, previous_score, category, evidence_url, supervisor_notes, recommendation, data_source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(school_id, indicator_id, year) DO UPDATE SET
         achievement_label = excluded.achievement_label,
         score = excluded.score,
         previous_score = excluded.previous_score,
         category = excluded.category,
         evidence_url = excluded.evidence_url,
         supervisor_notes = excluded.supervisor_notes,
         recommendation = excluded.recommendation,
         data_source = excluded.data_source,
         updated_at = datetime('now')`
    ).run(
      schoolId,
      indicatorId,
      year,
      String(body.achievement_label || category),
      score,
      previousScore,
      category,
      String(body.evidence_url || ''),
      String(body.supervisor_notes || ''),
      String(body.recommendation || ''),
      dataSource
    );

    logAudit(req.user, 'UPSERT_RAPOR', 'rapor_pendidikan', `${schoolId}-${indicatorId}-${year}`, `Skor Rapor Pendidikan diperbarui menjadi ${score}.`);
    res.json({ ok: true, category });
  });

  // ========================
  // MODULE F: PROGRAM KERJA & 4 SIKLUS PENDAMPINGAN
  // ========================
  router.get('/work-programs', requireAuth, requirePermission('program_kerja', 'can_view'), (req, res) => {
    const year = Number(req.query.year) || 2026;
    const programs = db
      .prepare('SELECT * FROM work_programs WHERE deleted_at IS NULL AND year = ? ORDER BY schedule_date ASC')
      .all(year);
    const cycles = db
      .prepare(
        `SELECT mc.*, s.name as school_name
         FROM mentoring_cycles mc
         JOIN schools s ON s.id = mc.school_id AND s.deleted_at IS NULL
         WHERE mc.year = ?
         ORDER BY mc.cycle_number ASC, mc.priority_order ASC`
      )
      .all(year);
    const activities = db
      .prepare('SELECT * FROM mentoring_activities ORDER BY activity_date DESC')
      .all();
    let strategies: Array<{ id: number; name: string; description: string }> = [];
    try {
      strategies = JSON.parse(getSetting('mentoring_strategies', '[]'));
    } catch {
      strategies = [];
    }
    res.json({ programs, cycles, activities, strategies });
  });

  router.post('/work-programs', requireAuth, requirePermission('program_kerja', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    if (!String(b.title || '').trim() || !String(b.schedule_date || '').trim() || !String(b.pic_name || '').trim()) {
      res.status(400).json({ error: 'Judul program, jadwal pelaksanaan, dan penanggung jawab wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO work_programs (title, objective, target_schools, school_id, schedule_date, end_date, success_indicator, target_achievement, supporting_doc, pic_name, progress_pct, status, year)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.title).trim(),
        String(b.objective || ''),
        String(b.target_schools || 'Semua Sekolah Binaan'),
        b.school_id ? Number(b.school_id) : null,
        String(b.schedule_date),
        b.end_date ? String(b.end_date) : null,
        String(b.success_indicator || ''),
        String(b.target_achievement || ''),
        String(b.supporting_doc || ''),
        String(b.pic_name).trim(),
        Math.max(0, Math.min(100, Number(b.progress_pct) || 0)),
        String(b.status || 'Belum Dimulai'),
        Number(b.year) || 2026
      );
    logAudit(req.user, 'CREATE_WORK_PROGRAM', 'program_kerja', Number(ins.lastInsertRowid), `Menambah program kerja ${b.title}`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.put('/work-programs/:id', requireAuth, requirePermission('program_kerja', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    const b = req.body as Record<string, unknown>;
    db.prepare(
      `UPDATE work_programs
       SET title = ?, objective = ?, target_schools = ?, schedule_date = ?, end_date = ?,
           success_indicator = ?, target_achievement = ?, pic_name = ?, progress_pct = ?, status = ?, updated_at = datetime('now')
       WHERE id = ? AND deleted_at IS NULL`
    ).run(
      String(b.title || ''),
      String(b.objective || ''),
      String(b.target_schools || 'Semua Sekolah Binaan'),
      String(b.schedule_date || ''),
      b.end_date ? String(b.end_date) : null,
      String(b.success_indicator || ''),
      String(b.target_achievement || ''),
      String(b.pic_name || ''),
      Math.max(0, Math.min(100, Number(b.progress_pct) || 0)),
      String(b.status || 'Belum Dimulai'),
      id
    );
    logAudit(req.user, 'UPDATE_WORK_PROGRAM', 'program_kerja', id, `Memperbarui program kerja ID ${id}`);
    res.json({ ok: true });
  });

  router.delete('/work-programs/:id', requireAuth, requirePermission('program_kerja', 'can_delete'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    db.prepare("UPDATE work_programs SET deleted_at = datetime('now') WHERE id = ?").run(id);
    logAudit(req.user, 'DELETE_WORK_PROGRAM', 'program_kerja', id, `Menghapus program kerja ID ${id}`);
    res.json({ ok: true });
  });

  router.post('/mentoring/cycles', requireAuth, requirePermission('program_kerja', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const cycleNames: Record<number, string> = {
      1: 'Perencanaan Pendampingan Satuan Pendidikan',
      2: 'Pendampingan terhadap Perencanaan Program',
      3: 'Pendampingan Pelaksanaan Program',
      4: 'Pelaporan Hasil Pendampingan',
    };
    const cycleNum = Number(b.cycle_number) || 1;
    const schoolId = Number(b.school_id);
    if (!schoolId) {
      res.status(400).json({ error: 'Sekolah sasaran wajib dipilih.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO mentoring_cycles
         (cycle_number, cycle_name, school_id, year, priority_order, readiness_level, support_needed, strategy_name, method_name, schedule_date, notes, recommendations, report_summary, follow_up_plan, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        cycleNum,
        cycleNames[cycleNum] || 'Pendampingan',
        schoolId,
        Number(b.year) || 2026,
        Number(b.priority_order) || 1,
        String(b.readiness_level || 'Sedang'),
        String(b.support_needed || ''),
        String(b.strategy_name || 'Penyemai Perubahan'),
        String(b.method_name || 'Pendampingan'),
        String(b.schedule_date || ''),
        String(b.notes || ''),
        String(b.recommendations || ''),
        String(b.report_summary || ''),
        String(b.follow_up_plan || ''),
        String(b.status || 'Belum Dimulai')
      );
    logAudit(req.user, 'CREATE_MENTORING_CYCLE', 'program_kerja', Number(ins.lastInsertRowid), `Menambah siklus ${cycleNum} pendampingan.`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.post('/mentoring/activities', requireAuth, requirePermission('program_kerja', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    if (!b.cycle_id || !String(b.title || '').trim()) {
      res.status(400).json({ error: 'Siklus dan judul kegiatan wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        'INSERT INTO mentoring_activities (cycle_id, title, activity_date, constraints_found, strengthening_notes, progress_notes, evidence_url) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        Number(b.cycle_id),
        String(b.title).trim(),
        String(b.activity_date || new Date().toISOString().slice(0, 10)),
        String(b.constraints_found || ''),
        String(b.strengthening_notes || ''),
        String(b.progress_notes || ''),
        String(b.evidence_url || '')
      );
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.put('/settings/mentoring-strategies', requireAuth, requirePermission('program_kerja', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const { strategies } = req.body as { strategies?: Array<{ id: number; name: string; description: string }> };
    if (!Array.isArray(strategies) || strategies.length !== 6) {
      res.status(400).json({ error: 'Harus tepat 6 strategi pendampingan yang dikonfigurasi.' });
      return;
    }
    db.prepare("INSERT OR REPLACE INTO app_settings (setting_key, setting_value, updated_at) VALUES ('mentoring_strategies', ?, datetime('now'))").run(
      JSON.stringify(strategies)
    );
    logAudit(req.user, 'UPDATE_STRATEGIES', 'program_kerja', 'mentoring_strategies', 'Memperbarui konfigurasi 6 strategi pendampingan.');
    res.json({ ok: true });
  });

  // ========================
  // MODULE G & H: SUPERVISIONS & FOLLOW UPS
  // ========================
  router.get('/supervisions/instruments', requireAuth, (req, res) => {
    const type = String(req.query.type || '');
    const rows = type
      ? db.prepare('SELECT * FROM supervision_instruments WHERE supervision_type = ?').all(type)
      : db.prepare('SELECT * FROM supervision_instruments').all();
    res.json({ instruments: rows });
  });

  router.post('/supervisions/instruments', requireAuth, requirePermission('supervisi_manajerial', 'can_validate'), (req, res) => {
    const { supervision_type, title, aspects } = req.body as { supervision_type?: string; title?: string; aspects?: string[] };
    if (!title || !['manajerial', 'akademik'].includes(supervision_type || '')) {
      res.status(400).json({ error: 'Tipe dan judul instrumen wajib diisi.' });
      return;
    }
    const ins = db
      .prepare('INSERT INTO supervision_instruments (supervision_type, title, aspects_json) VALUES (?, ?, ?)')
      .run(supervision_type!, title.trim(), JSON.stringify(aspects || []));
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.get('/supervisions/managerial', requireAuth, requirePermission('supervisi_manajerial', 'can_view'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT m.*, s.name as school_name
         FROM managerial_supervisions m
         JOIN schools s ON s.id = m.school_id AND s.deleted_at IS NULL
         WHERE m.deleted_at IS NULL
         ORDER BY m.execution_date DESC, m.id DESC`
      )
      .all();
    res.json({ items: rows });
  });

  router.post('/supervisions/managerial', requireAuth, requirePermission('supervisi_manajerial', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const schoolId = Number(b.school_id);
    if (!schoolId || !String(b.supervision_kind || '').trim() || !String(b.execution_date || '').trim() || !String(b.observation_results || '').trim()) {
      res.status(400).json({ error: 'Sekolah, jenis supervisi, tanggal pelaksanaan, dan hasil pengamatan wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO managerial_supervisions
         (school_id, principal_name, supervision_kind, execution_date, aspects_observed, instrument_id, instrument_name, observation_results, score, findings, recommendations, supervisor_notes, documentation_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        schoolId,
        String(b.principal_name || ''),
        String(b.supervision_kind).trim(),
        String(b.execution_date),
        String(b.aspects_observed || ''),
        b.instrument_id ? Number(b.instrument_id) : null,
        String(b.instrument_name || ''),
        String(b.observation_results).trim(),
        b.score !== '' && b.score !== null && b.score !== undefined ? Number(b.score) : null,
        String(b.findings || ''),
        String(b.recommendations || ''),
        String(b.supervisor_notes || ''),
        String(b.documentation_url || '')
      );
    const supId = Number(ins.lastInsertRowid);
    if (String(b.findings || '').trim()) {
      db.prepare(
        'INSERT INTO supervision_findings (supervision_category, supervision_id, school_id, finding_text, recommendation_text) VALUES (?, ?, ?, ?, ?)'
      ).run('manajerial', supId, schoolId, String(b.findings).trim(), String(b.recommendations || '').trim());
    }
    logAudit(req.user, 'CREATE_SUP_MANAJERIAL', 'supervisi_manajerial', supId, `Input supervisi manajerial sekolah ID ${schoolId}.`);
    res.status(201).json({ id: supId });
  });

  router.put('/supervisions/managerial/:id/validate', requireAuth, requirePermission('supervisi_manajerial', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    db.prepare("UPDATE managerial_supervisions SET is_validated = 1, validated_by = ?, updated_at = datetime('now') WHERE id = ?").run(req.user!.id, id);
    res.json({ ok: true });
  });

  router.delete('/supervisions/managerial/:id', requireAuth, requirePermission('supervisi_manajerial', 'can_delete'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    db.prepare("UPDATE managerial_supervisions SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  router.get('/supervisions/academic', requireAuth, requirePermission('supervisi_akademik', 'can_view'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT a.*, s.name as school_name
         FROM academic_supervisions a
         JOIN schools s ON s.id = a.school_id AND s.deleted_at IS NULL
         WHERE a.deleted_at IS NULL
         ORDER BY a.execution_date DESC, a.id DESC`
      )
      .all();
    res.json({ items: rows });
  });

  router.post('/supervisions/academic', requireAuth, requirePermission('supervisi_akademik', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const schoolId = Number(b.school_id);
    if (!schoolId || !String(b.teacher_name || '').trim() || !String(b.execution_date || '').trim() || !String(b.observation_results || '').trim()) {
      res.status(400).json({ error: 'Sekolah, nama guru yang disupervisi, tanggal, dan hasil observasi wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO academic_supervisions
         (school_id, principal_name, teacher_name, subject_name, supervision_kind, execution_date, aspects_observed, instrument_id, instrument_name, observation_results, learning_score, strengths, improvement_areas, competency_recommendation, findings, recommendations, documentation_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        schoolId,
        String(b.principal_name || ''),
        String(b.teacher_name).trim(),
        String(b.subject_name || ''),
        String(b.supervision_kind || 'Observasi Pembelajaran Kelas'),
        String(b.execution_date),
        String(b.aspects_observed || ''),
        b.instrument_id ? Number(b.instrument_id) : null,
        String(b.instrument_name || ''),
        String(b.observation_results).trim(),
        b.learning_score !== '' && b.learning_score !== null && b.learning_score !== undefined ? Number(b.learning_score) : null,
        String(b.strengths || ''),
        String(b.improvement_areas || ''),
        String(b.competency_recommendation || ''),
        String(b.findings || ''),
        String(b.recommendations || ''),
        String(b.documentation_url || '')
      );
    const supId = Number(ins.lastInsertRowid);
    logAudit(req.user, 'CREATE_SUP_AKADEMIK', 'supervisi_akademik', supId, `Input supervisi pembelajaran guru ${b.teacher_name}.`);
    res.status(201).json({ id: supId });
  });

  router.put('/supervisions/academic/:id/validate', requireAuth, requirePermission('supervisi_akademik', 'can_validate'), (_req, res) => {
    const id = getParamId(_req.params.id);
    db.prepare("UPDATE academic_supervisions SET is_validated = 1, updated_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  router.delete('/supervisions/academic/:id', requireAuth, requirePermission('supervisi_akademik', 'can_delete'), (_req, res) => {
    const id = getParamId(_req.params.id);
    db.prepare("UPDATE academic_supervisions SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // Follow Ups
  router.get('/follow-ups', requireAuth, (req, res) => {
    const category = String(req.query.category || '');
    const where = category ? 'WHERE f.deleted_at IS NULL AND f.supervision_category = ?' : 'WHERE f.deleted_at IS NULL';
    const rows = db
      .prepare(
        `SELECT f.*, s.name as school_name
         FROM follow_ups f
         JOIN schools s ON s.id = f.school_id AND s.deleted_at IS NULL
         ${where}
         ORDER BY f.target_date ASC`
      )
      .all(...(category ? [category] : []));
    res.json({ items: rows });
  });

  router.post('/follow-ups', requireAuth, requirePermission('supervisi_manajerial', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const schoolId = Number(b.school_id);
    if (!schoolId || !String(b.finding_summary || '').trim() || !String(b.pic_name || '').trim() || !String(b.target_date || '').trim()) {
      res.status(400).json({ error: 'Sekolah, ringkasan temuan, penanggung jawab, dan target penyelesaian wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO follow_ups (supervision_category, supervision_id, school_id, finding_summary, recommendation_summary, pic_name, target_date, status, proof_url, completion_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.supervision_category || 'manajerial'),
        Number(b.supervision_id) || 0,
        schoolId,
        String(b.finding_summary).trim(),
        String(b.recommendation_summary || ''),
        String(b.pic_name).trim(),
        String(b.target_date),
        String(b.status || 'Belum Ditindaklanjuti'),
        String(b.proof_url || ''),
        String(b.completion_notes || '')
      );
    logAudit(req.user, 'CREATE_FOLLOW_UP', 'supervisi_manajerial', Number(ins.lastInsertRowid), 'Menambah rencana tindak lanjut supervisi.');
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.put('/follow-ups/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    const existing = db.prepare('SELECT school_id FROM follow_ups WHERE id = ? AND deleted_at IS NULL').get(id) as { school_id: number } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Data tindak lanjut tidak ditemukan.' });
      return;
    }
    if (req.user!.role_code === 'dinas') {
      res.status(403).json({ error: 'Peran Dinas Pendidikan tidak memiliki hak ubah tindak lanjut.' });
      return;
    }
    if (!checkSchoolScope(req.user!, existing.school_id)) {
      res.status(403).json({ error: 'Akses ditolak untuk tindak lanjut sekolah lain.' });
      return;
    }

    const b = req.body as Record<string, unknown>;
    const proofUrl = String(b.proof_url || '').trim();
    if (proofUrl && !isSafeHttpUrl(proofUrl) && !proofUrl.startsWith('/uploads/')) {
      res.status(400).json({ error: 'Tautan bukti penyelesaian tidak valid.' });
      return;
    }
    db.prepare(
      "UPDATE follow_ups SET status = ?, proof_url = ?, completion_notes = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(String(b.status || 'Sedang Ditindaklanjuti'), proofUrl, String(b.completion_notes || ''), id);

    logAudit(req.user, 'UPDATE_FOLLOW_UP', 'supervisi_manajerial', id, `Status tindak lanjut diubah ke ${b.status}.`);
    res.json({ ok: true });
  });

  // ========================
  // MODULE I: MONITORING PROGRES SEKOLAH
  // ========================
  router.get('/progress', requireAuth, requirePermission('monitoring_progres', 'can_view'), (req, res) => {
    const year = Number(req.query.year) || 2026;
    const schoolIdFilter = Number(req.query.schoolId) || 0;

    const schools = db
      .prepare(`SELECT id, name, status, level, district FROM schools WHERE deleted_at IS NULL ${schoolIdFilter ? 'AND id = ?' : ''} ORDER BY name ASC`)
      .all(...(schoolIdFilter ? [schoolIdFilter] : [])) as Array<{ id: number; name: string; status: string; level: string; district: string }>;

    const progRows = db.prepare('SELECT school_id, priority_program_id, progress_pct FROM school_program_progress WHERE year = ?').all(year) as Array<{ school_id: number; priority_program_id: number | null; progress_pct: number }>;
    const snpRows = db.prepare('SELECT school_id, score FROM school_quality_assessments WHERE year = ?').all(year) as Array<{ school_id: number; score: number }>;
    const raporRows = db.prepare('SELECT school_id, score FROM rapor_assessments WHERE year = ?').all(year) as Array<{ school_id: number; score: number }>;
    const followRows = db.prepare('SELECT school_id, status, finding_summary, target_date FROM follow_ups WHERE deleted_at IS NULL').all() as Array<{ school_id: number; status: string; finding_summary: string; target_date: string }>;
    const docRows = db.prepare('SELECT school_id, completeness_status FROM school_documents WHERE deleted_at IS NULL').all() as Array<{ school_id: number; completeness_status: string }>;

    const items = schools.map((s) => {
      const sProgs = progRows.filter((p) => p.school_id === s.id);
      const sPriority = sProgs.filter((p) => p.priority_program_id !== null);
      const sSnp = snpRows.filter((r) => r.school_id === s.id).map((r) => r.score);
      const sRapor = raporRows.filter((r) => r.school_id === s.id).map((r) => r.score);
      const sFollow = followRows.filter((f) => f.school_id === s.id);
      const sDocs = docRows.filter((d) => d.school_id === s.id);

      const breakdown = calculateSchoolProgress({
        programScores: sProgs.map((p) => p.progress_pct),
        snpScores: sSnp,
        raporScores: sRapor,
        followUpTotal: sFollow.length,
        followUpCompleted: sFollow.filter((f) => f.status === 'Selesai').length,
        documentTotal: sDocs.length,
        documentCompleted: sDocs.filter((d) => d.completeness_status === 'Lengkap').length,
        priorityProgramScores: sPriority.map((p) => p.progress_pct),
      });

      const unresolvedIssues = sFollow.filter((f) => f.status !== 'Selesai');
      const recommendation =
        breakdown.totalProgresPct >= 80
          ? 'Pertahankan konsistensi pelaksanaan program dan dokumentasikan praktik baik untuk pengimbasan.'
          : breakdown.totalProgresPct >= 60
          ? 'Fokuskan pendampingan pada penyelesaian tindak lanjut supervisi dan kelengkapan dokumen.'
          : 'Prioritaskan pendampingan intensif bulanan pada standar mutu terendah dan pemenuhan target tindak lanjut.';

      return {
        ...s,
        ...breakdown,
        unresolvedCount: unresolvedIssues.length,
        unresolvedIssues,
        recommendation,
      };
    });

    res.json({
      formula: 'Progres Gabungan = (Program Sekolah + Peningkatan Mutu + Tindak Lanjut Supervisi + Kelengkapan Dokumen + Program Prioritas) / 5. Dimensi tanpa data dihitung 0%.',
      items,
    });
  });

  // ========================
  // MODULE J: PROGRAM PRIORITAS
  // ========================
  router.get('/priority-programs', requireAuth, requirePermission('program_prioritas', 'can_view'), (req, res) => {
    const includeArchived = req.query.archived === '1';
    const rows = db
      .prepare(`SELECT * FROM priority_programs WHERE deleted_at IS NULL ${includeArchived ? '' : 'AND is_archived = 0'} ORDER BY id ASC`)
      .all();
    const schoolProgress = db
      .prepare(
        `SELECT sp.*, s.name as school_name
         FROM school_program_progress sp
         JOIN schools s ON s.id = sp.school_id AND s.deleted_at IS NULL
         ORDER BY sp.id DESC`
      )
      .all();
    res.json({ programs: rows, schoolProgress });
  });

  router.post('/priority-programs', requireAuth, requirePermission('program_prioritas', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    if (!String(b.name || '').trim()) {
      res.status(400).json({ error: 'Nama program prioritas wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO priority_programs (name, background, objective, success_indicator, target_desc, target_schools, pic_name, schedule_info, documentation_url, progress_pct, execution_results, evaluation_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.name).trim(),
        String(b.background || ''),
        String(b.objective || ''),
        String(b.success_indicator || ''),
        String(b.target_desc || ''),
        String(b.target_schools || 'Seluruh Sekolah Binaan'),
        String(b.pic_name || ''),
        String(b.schedule_info || ''),
        String(b.documentation_url || ''),
        Math.max(0, Math.min(100, Number(b.progress_pct) || 0)),
        String(b.execution_results || ''),
        String(b.evaluation_notes || '')
      );
    logAudit(req.user, 'CREATE_PRIORITY_PROGRAM', 'program_prioritas', Number(ins.lastInsertRowid), `Menambah program prioritas ${b.name}.`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.put('/priority-programs/:id', requireAuth, requirePermission('program_prioritas', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    const b = req.body as Record<string, unknown>;
    db.prepare(
      `UPDATE priority_programs
       SET name = ?, background = ?, objective = ?, success_indicator = ?, target_desc = ?, target_schools = ?,
           pic_name = ?, schedule_info = ?, documentation_url = ?, progress_pct = ?, execution_results = ?, evaluation_notes = ?, is_archived = ?, updated_at = datetime('now')
       WHERE id = ? AND deleted_at IS NULL`
    ).run(
      String(b.name || ''),
      String(b.background || ''),
      String(b.objective || ''),
      String(b.success_indicator || ''),
      String(b.target_desc || ''),
      String(b.target_schools || ''),
      String(b.pic_name || ''),
      String(b.schedule_info || ''),
      String(b.documentation_url || ''),
      Math.max(0, Math.min(100, Number(b.progress_pct) || 0)),
      String(b.execution_results || ''),
      String(b.evaluation_notes || ''),
      b.is_archived ? 1 : 0,
      id
    );
    res.json({ ok: true });
  });

  router.delete('/priority-programs/:id', requireAuth, requirePermission('program_prioritas', 'can_delete'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    db.prepare("UPDATE priority_programs SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // ========================
  // MODULE K: GOOGLE DRIVE & DOKUMEN SEKOLAH
  // ========================
  router.get('/documents', requireAuth, requirePermission('dokumen_drive', 'can_view'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT d.*, s.name as school_name, s.npsn
         FROM school_documents d
         JOIN schools s ON s.id = d.school_id AND s.deleted_at IS NULL
         WHERE d.deleted_at IS NULL
         ORDER BY d.updated_date DESC, d.id DESC`
      )
      .all();
    res.json({ items: rows });
  });

  router.post('/documents', requireAuth, requirePermission('dokumen_drive', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const schoolId = Number(b.school_id);
    const driveUrl = String(b.drive_url || '').trim();
    if (!schoolId || !String(b.title || '').trim() || !String(b.category || '').trim()) {
      res.status(400).json({ error: 'Sekolah, judul dokumen, dan kategori wajib diisi.' });
      return;
    }
    if (!checkSchoolScope(req.user!, schoolId)) {
      res.status(403).json({ error: 'Akses ditolak untuk sekolah lain.' });
      return;
    }
    if (driveUrl && !isValidGoogleDriveUrl(driveUrl)) {
      res.status(400).json({ error: 'Tautan Google Drive harus menggunakan https://drive.google.com/... atau https://docs.google.com/...' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO school_documents (school_id, title, category, drive_url, file_path, completeness_status, notes, updated_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        schoolId,
        String(b.title).trim(),
        String(b.category).trim(),
        driveUrl,
        String(b.file_path || ''),
        String(b.completeness_status || (driveUrl ? 'Lengkap' : 'Belum Lengkap')),
        String(b.notes || ''),
        String(b.updated_date || new Date().toISOString().slice(0, 10))
      );
    logAudit(req.user, 'CREATE_DOCUMENT', 'dokumen_drive', Number(ins.lastInsertRowid), `Menambah tautan dokumen sekolah ID ${schoolId}.`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.put('/documents/:id', requireAuth, requirePermission('dokumen_drive', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    const existing = db.prepare('SELECT school_id FROM school_documents WHERE id = ? AND deleted_at IS NULL').get(id) as { school_id: number } | undefined;
    if (!existing || !checkSchoolScope(req.user!, existing.school_id)) {
      res.status(403).json({ error: 'Akses ditolak untuk dokumen sekolah ini.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const driveUrl = String(b.drive_url || '').trim();
    if (driveUrl && !isValidGoogleDriveUrl(driveUrl)) {
      res.status(400).json({ error: 'Format tautan Google Drive tidak valid (harus https://drive.google.com atau https://docs.google.com).' });
      return;
    }
    db.prepare(
      `UPDATE school_documents
       SET title = ?, category = ?, drive_url = ?, file_path = ?, completeness_status = ?, notes = ?, updated_date = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      String(b.title || ''),
      String(b.category || ''),
      driveUrl,
      String(b.file_path || ''),
      String(b.completeness_status || 'Belum Lengkap'),
      String(b.notes || ''),
      String(b.updated_date || new Date().toISOString().slice(0, 10)),
      id
    );
    res.json({ ok: true });
  });

  router.delete('/documents/:id', requireAuth, requirePermission('dokumen_drive', 'can_delete'), (req, res) => {
    const id = getParamId(req.params.id);
    db.prepare("UPDATE school_documents SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // ========================
  // MODULE L: BRANDING SEKOLAH
  // ========================
  router.get('/branding', requireAuth, requirePermission('branding', 'can_view'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT s.id, s.name, s.level, s.status, s.district, s.accreditation, s.photo_url, s.logo_url,
                sp.slogan, sp.flagship_programs, sp.innovation_summary, sp.characteristics,
                (SELECT COUNT(*) FROM achievements a WHERE a.school_id = s.id AND a.deleted_at IS NULL) as achievement_count
         FROM schools s
         LEFT JOIN school_profiles sp ON sp.school_id = s.id
         WHERE s.deleted_at IS NULL
         ORDER BY s.name ASC`
      )
      .all();
    res.json({ items: rows });
  });

  router.put('/branding/:schoolId', requireAuth, requirePermission('branding', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const schoolId = getParamId(req.params.schoolId);
    if (!schoolId || !checkSchoolScope(req.user!, schoolId)) {
      res.status(403).json({ error: 'Akses ditolak untuk branding sekolah lain.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    db.prepare(
      `UPDATE school_profiles
       SET slogan = ?, flagship_programs = ?, innovation_summary = ?, characteristics = ?, updated_at = datetime('now')
       WHERE school_id = ?`
    ).run(
      String(b.slogan || ''),
      String(b.flagship_programs || ''),
      String(b.innovation_summary || ''),
      String(b.characteristics || ''),
      schoolId
    );
    if (b.photo_url !== undefined) {
      db.prepare("UPDATE schools SET photo_url = ?, updated_at = datetime('now') WHERE id = ?").run(String(b.photo_url || ''), schoolId);
    }
    res.json({ ok: true });
  });

  // ========================
  // MODULE M: PRAKTIK BAIK
  // ========================
  router.get('/good-practices', requireAuth, requirePermission('praktik_baik', 'can_view'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT g.*, s.name as school_name
         FROM good_practices g
         JOIN schools s ON s.id = g.school_id AND s.deleted_at IS NULL
         WHERE g.deleted_at IS NULL
         ORDER BY g.activity_date DESC, g.id DESC`
      )
      .all();
    res.json({ items: rows });
  });

  router.post('/good-practices', requireAuth, requirePermission('praktik_baik', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const schoolId = Number(b.school_id);
    if (!schoolId || !String(b.title || '').trim() || !String(b.description || '').trim()) {
      res.status(400).json({ error: 'Sekolah, judul praktik baik, dan deskripsi kegiatan wajib diisi.' });
      return;
    }
    if (!checkSchoolScope(req.user!, schoolId)) {
      res.status(403).json({ error: 'Akses ditolak untuk sekolah lain.' });
      return;
    }
    const isAdmin = req.user!.role_code === 'pengawas';
    const ins = db
      .prepare(
        `INSERT INTO good_practices (school_id, title, category, activity_date, description, objective, impact_results, media_url, video_url, publication_status, is_validated, allow_share)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        schoolId,
        String(b.title).trim(),
        String(b.category || 'Inovasi Pembelajaran'),
        String(b.activity_date || new Date().toISOString().slice(0, 10)),
        String(b.description).trim(),
        String(b.objective || ''),
        String(b.impact_results || ''),
        String(b.media_url || ''),
        String(b.video_url || ''),
        isAdmin ? String(b.publication_status || 'Dipublikasikan') : 'Menunggu Validasi',
        isAdmin ? 1 : 0,
        b.allow_share === false ? 0 : 1
      );
    logAudit(req.user, 'CREATE_GOOD_PRACTICE', 'praktik_baik', Number(ins.lastInsertRowid), `Menambah praktik baik: ${b.title}`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.put('/good-practices/:id/validate', requireAuth, requirePermission('praktik_baik', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    db.prepare("UPDATE good_practices SET is_validated = 1, publication_status = 'Dipublikasikan', updated_at = datetime('now') WHERE id = ?").run(id);
    logAudit(req.user, 'VALIDATE_GOOD_PRACTICE', 'praktik_baik', id, 'Validasi & publikasi praktik baik.');
    res.json({ ok: true });
  });

  router.delete('/good-practices/:id', requireAuth, requirePermission('praktik_baik', 'can_delete'), (_req, res) => {
    const id = getParamId(_req.params.id);
    db.prepare("UPDATE good_practices SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // ========================
  // MODULE N: PRESTASI & APRESIASI
  // ========================
  router.get('/achievements', requireAuth, requirePermission('prestasi', 'can_view'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT a.*, s.name as school_name
         FROM achievements a
         JOIN schools s ON s.id = a.school_id AND s.deleted_at IS NULL
         WHERE a.deleted_at IS NULL
         ORDER BY a.year DESC, a.id DESC`
      )
      .all();
    res.json({ items: rows });
  });

  router.post('/achievements', requireAuth, requirePermission('prestasi', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const schoolId = Number(b.school_id);
    if (!schoolId || !String(b.title || '').trim() || !String(b.recipient_name || '').trim()) {
      res.status(400).json({ error: 'Sekolah, nama prestasi, dan nama penerima wajib diisi.' });
      return;
    }
    if (!checkSchoolScope(req.user!, schoolId)) {
      res.status(403).json({ error: 'Akses ditolak untuk sekolah lain.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO achievements (school_id, recipient_category, title, level, organizer, year, recipient_name, documentation_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        schoolId,
        String(b.recipient_category || 'Peserta Didik'),
        String(b.title).trim(),
        String(b.level || 'Kabupaten/Kota'),
        String(b.organizer || ''),
        Number(b.year) || 2026,
        String(b.recipient_name).trim(),
        String(b.documentation_url || '')
      );
    logAudit(req.user, 'CREATE_ACHIEVEMENT', 'prestasi', Number(ins.lastInsertRowid), `Menambah prestasi ${b.title}.`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.delete('/achievements/:id', requireAuth, requirePermission('prestasi', 'can_delete'), (_req, res) => {
    const id = getParamId(_req.params.id);
    db.prepare("UPDATE achievements SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // ========================
  // MODULE O: INFORMASI KEDINASAN
  // ========================
  router.get('/announcements', requireAuth, requirePermission('informasi_kedinasan', 'can_view'), (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM announcements WHERE deleted_at IS NULL ORDER BY publish_date DESC, id DESC')
      .all();
    res.json({ items: rows });
  });

  router.post('/announcements', requireAuth, requirePermission('informasi_kedinasan', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    if (!String(b.title || '').trim() || !String(b.description || '').trim()) {
      res.status(400).json({ error: 'Judul dan deskripsi informasi kedinasan wajib diisi.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO announcements (title, category, publish_date, description, pdf_url, pdf_filename, publication_status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.title).trim(),
        String(b.category || 'Pengumuman Dinas'),
        String(b.publish_date || new Date().toISOString().slice(0, 10)),
        String(b.description).trim(),
        String(b.pdf_url || ''),
        String(b.pdf_filename || ''),
        String(b.publication_status || 'Dipublikasikan')
      );
    db.prepare('INSERT INTO notifications (title, message, module_key) VALUES (?, ?, ?)').run(
      'Informasi Kedinasan Baru',
      String(b.title).trim(),
      'informasi_kedinasan'
    );
    logAudit(req.user, 'CREATE_ANNOUNCEMENT', 'informasi_kedinasan', Number(ins.lastInsertRowid), `Mempublikasikan ${b.title}.`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.delete('/announcements/:id', requireAuth, requirePermission('informasi_kedinasan', 'can_delete'), (_req, res) => {
    const id = getParamId(_req.params.id);
    db.prepare("UPDATE announcements SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // ========================
  // MODULE Q: GALERI KEGIATAN
  // ========================
  router.get('/galleries', requireAuth, requirePermission('galeri', 'can_view'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT g.*, s.name as school_name
         FROM activity_galleries g
         LEFT JOIN schools s ON s.id = g.school_id AND s.deleted_at IS NULL
         WHERE g.deleted_at IS NULL
         ORDER BY g.activity_date DESC, g.id DESC`
      )
      .all();
    res.json({ items: rows });
  });

  router.post('/galleries', requireAuth, requirePermission('galeri', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const mediaUrl = String(b.media_url || '').trim();
    if (!String(b.title || '').trim() || !mediaUrl) {
      res.status(400).json({ error: 'Judul dokumentasi dan tautan/berkas media wajib diisi.' });
      return;
    }
    if (!mediaUrl.startsWith('/uploads/') && !mediaUrl.startsWith('/src/assets/') && !isSafeHttpUrl(mediaUrl)) {
      res.status(400).json({ error: 'URL media tidak valid.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO activity_galleries (school_id, title, media_type, media_url, category, activity_date, description, uploader_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        b.school_id ? Number(b.school_id) : null,
        String(b.title).trim(),
        b.media_type === 'video' ? 'video' : 'foto',
        mediaUrl,
        String(b.category || 'Kegiatan Pengawasan'),
        String(b.activity_date || new Date().toISOString().slice(0, 10)),
        String(b.description || ''),
        req.user!.name
      );
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.delete('/galleries/:id', requireAuth, requirePermission('galeri', 'can_delete'), (_req, res) => {
    const id = getParamId(_req.params.id);
    db.prepare("UPDATE activity_galleries SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // ========================
  // MODULE R: REGULASI PENDIDIKAN
  // ========================
  router.get('/regulations', requireAuth, requirePermission('regulasi', 'can_view'), (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM regulations WHERE deleted_at IS NULL ORDER BY year DESC, id DESC')
      .all();
    res.json({ items: rows });
  });

  router.post('/regulations', requireAuth, requirePermission('regulasi', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    if (!String(b.title || '').trim() || !String(b.regulation_number || '').trim() || !String(b.issuer || '').trim()) {
      res.status(400).json({ error: 'Judul regulasi, nomor regulasi, dan instansi penerbit wajib diisi.' });
      return;
    }
    const sourceUrl = String(b.source_url || '').trim();
    if (sourceUrl && !isSafeHttpUrl(sourceUrl)) {
      res.status(400).json({ error: 'Tautan sumber resmi harus diawali http:// atau https://.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO regulations (title, regulation_number, year, regulation_type, issuer, effective_date, description, source_url, file_url, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(b.title).trim(),
        String(b.regulation_number).trim(),
        Number(b.year) || 2026,
        String(b.regulation_type || 'Permendikbudristek'),
        String(b.issuer).trim(),
        String(b.effective_date || new Date().toISOString().slice(0, 10)),
        String(b.description || ''),
        sourceUrl,
        String(b.file_url || ''),
        req.user!.role_code === 'pengawas' ? 1 : 0
      );
    logAudit(req.user, 'CREATE_REGULATION', 'regulasi', Number(ins.lastInsertRowid), `Menambah regulasi ${b.regulation_number}.`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.delete('/regulations/:id', requireAuth, requirePermission('regulasi', 'can_delete'), (_req, res) => {
    const id = getParamId(_req.params.id);
    db.prepare("UPDATE regulations SET deleted_at = datetime('now') WHERE id = ?").run(id);
    res.json({ ok: true });
  });

  // ========================
  // MODULE P: LAPORAN TERINTEGRASI
  // ========================
  router.get('/reports/generate', requireAuth, requirePermission('laporan', 'can_view'), (req, res) => {
    const type = String(req.query.type || 'rekap_sekolah');
    const year = Number(req.query.year) || 2026;
    const schoolId = Number(req.query.schoolId) || 0;
    const category = String(req.query.category || '');
    const period = String(req.query.period || `Tahun ${year}`);
    const institutionName = getSetting('institution_name', 'Korwil Bidang Pendidikan');

    const schoolFilterSql = schoolId > 0 ? 'AND s.id = ?' : '';
    const schoolName = schoolId > 0
      ? (db.prepare('SELECT name FROM schools WHERE id = ?').get(schoolId) as { name: string } | undefined)?.name || 'Semua Sekolah'
      : 'Semua Sekolah Binaan';

    let title = 'Laporan Rekapitulasi Sekolah Binaan';
    let columns: string[] = [];
    let rows: (string | number)[][] = [];
    let conclusion = '';
    let recommendation = '';

    if (type === 'rekap_sekolah') {
      title = 'Rekapitulasi Data Sekolah Binaan';
      columns = ['No', 'NPSN', 'Nama Sekolah', 'Jenjang', 'Status', 'Kecamatan', 'Kepala Sekolah', 'Guru', 'Siswa', 'Akreditasi'];
      const data = db
        .prepare(`SELECT * FROM schools s WHERE s.deleted_at IS NULL ${schoolFilterSql} ORDER BY s.name ASC`)
        .all(...(schoolId > 0 ? [schoolId] : [])) as Array<Record<string, unknown>>;
      rows = data.map((s, idx) => [
        idx + 1, String(s.npsn), String(s.name), String(s.level), String(s.status),
        String(s.district), String(s.principal_name), Number(s.teacher_count), Number(s.student_count), String(s.accreditation),
      ]);
      conclusion = `Terdapat ${data.length} satuan pendidikan binaan yang terdata aktif pada periode ${period}.`;
      recommendation = 'Lakukan pemutakhiran rutin data pendidik, peserta didik, dan kelengkapan dokumen sekolah setiap awal semester.';
    } else if (type === 'mutu_snp') {
      title = 'Laporan Pemetaan Mutu 8 Standar Nasional Pendidikan (SNP)';
      columns = ['No', 'Nama Sekolah', 'Kode', 'Standar Nasional Pendidikan', 'Skor', 'Kategori', 'Sumber Data'];
      const data = db
        .prepare(
          `SELECT s.name as school_name, st.code, st.name as std_name, a.score, a.category, a.data_source
           FROM school_quality_assessments a
           JOIN schools s ON s.id = a.school_id AND s.deleted_at IS NULL
           JOIN standards st ON st.id = a.standard_id
           WHERE a.year = ? ${schoolFilterSql}
           ORDER BY s.name ASC, st.sort_order ASC`
        )
        .all(...(schoolId > 0 ? [year, schoolId] : [year])) as Array<Record<string, unknown>>;
      rows = data.map((r, i) => [i + 1, String(r.school_name), String(r.code), String(r.std_name), Number(r.score), String(r.category), String(r.data_source)]);
      const avg = data.length ? (data.reduce((a, b) => a + Number(b.score), 0) / data.length).toFixed(1) : '0';
      conclusion = `Rata-rata capaian 8 SNP pada tahun ${year} tercatat sebesar ${avg} dari ${data.length} penilaian standar.`;
      recommendation = 'Prioritaskan pendampingan terarah bagi standar dengan kategori Perlu Penguatan dan Prioritas Pendampingan.';
    } else if (type === 'rapor_pendidikan') {
      title = 'Laporan Pemetaan 6 Indikator Rapor Pendidikan';
      columns = ['No', 'Nama Sekolah', 'Kode', 'Indikator Rapor', 'Skor', 'Skor Sebelumnya', 'Kategori'];
      const data = db
        .prepare(
          `SELECT s.name as school_name, ri.code, ri.name as ind_name, r.score, r.previous_score, r.category
           FROM rapor_assessments r
           JOIN schools s ON s.id = r.school_id AND s.deleted_at IS NULL
           JOIN rapor_indicators ri ON ri.id = r.indicator_id
           WHERE r.year = ? ${schoolFilterSql}
           ORDER BY s.name ASC, ri.sort_order ASC`
        )
        .all(...(schoolId > 0 ? [year, schoolId] : [year])) as Array<Record<string, unknown>>;
      rows = data.map((r, i) => [
        i + 1, String(r.school_name), String(r.code), String(r.ind_name),
        Number(r.score), r.previous_score !== null ? Number(r.previous_score) : '-', String(r.category),
      ]);
      conclusion = `Sebanyak ${data.length} catatan indikator Rapor Pendidikan tahun ${year} telah dianalisis.`;
      recommendation = 'Gunakan indikator terlemah sebagai fokus program penguatan literasi, numerasi, dan kualitas pembelajaran.';
    } else if (type === 'supervisi_program') {
      title = 'Laporan Supervisi Program Sekolah (Manajerial)';
      columns = ['No', 'Tanggal', 'Nama Sekolah', 'Kepala Sekolah', 'Jenis Supervisi', 'Skor', 'Temuan Utama', 'Rekomendasi'];
      const data = db
        .prepare(
          `SELECT m.*, s.name as school_name
           FROM managerial_supervisions m
           JOIN schools s ON s.id = m.school_id AND s.deleted_at IS NULL
           WHERE m.deleted_at IS NULL ${schoolFilterSql}
           ORDER BY m.execution_date DESC`
        )
        .all(...(schoolId > 0 ? [schoolId] : [])) as Array<Record<string, unknown>>;
      rows = data.map((r, i) => [
        i + 1, String(r.execution_date), String(r.school_name), String(r.principal_name),
        String(r.supervision_kind), r.score !== null ? Number(r.score) : '-', String(r.findings), String(r.recommendations),
      ]);
      conclusion = `Telah dilaksanakan ${data.length} kegiatan supervisi manajerial program sekolah.`;
      recommendation = 'Pantau penyelesaian seluruh rekomendasi manajerial sesuai tenggat yang ditetapkan.';
    } else if (type === 'supervisi_pembelajaran') {
      title = 'Laporan Supervisi Pembelajaran (Akademik)';
      columns = ['No', 'Tanggal', 'Nama Sekolah', 'Guru Disupervisi', 'Mapel', 'Skor', 'Kekuatan', 'Area Perbaikan'];
      const data = db
        .prepare(
          `SELECT a.*, s.name as school_name
           FROM academic_supervisions a
           JOIN schools s ON s.id = a.school_id AND s.deleted_at IS NULL
           WHERE a.deleted_at IS NULL ${schoolFilterSql}
           ORDER BY a.execution_date DESC`
        )
        .all(...(schoolId > 0 ? [schoolId] : [])) as Array<Record<string, unknown>>;
      rows = data.map((r, i) => [
        i + 1, String(r.execution_date), String(r.school_name), String(r.teacher_name),
        String(r.subject_name), r.learning_score !== null ? Number(r.learning_score) : '-', String(r.strengths), String(r.improvement_areas),
      ]);
      conclusion = `Sebanyak ${data.length} sesi observasi dan supervisi pembelajaran guru telah terdokumentasi.`;
      recommendation = 'Dorong guru menindaklanjuti rekomendasi pengembangan kompetensi melalui komunitas belajar sekolah.';
    } else if (type === 'tindak_lanjut') {
      title = 'Laporan Tindak Lanjut Hasil Supervisi';
      columns = ['No', 'Kategori', 'Sekolah', 'Temuan', 'Penanggung Jawab', 'Target', 'Status'];
      const data = db
        .prepare(
          `SELECT f.*, s.name as school_name
           FROM follow_ups f
           JOIN schools s ON s.id = f.school_id AND s.deleted_at IS NULL
           WHERE f.deleted_at IS NULL ${schoolFilterSql} ${category ? 'AND f.status = ?' : ''}
           ORDER BY f.target_date ASC`
        )
        .all(...[...(schoolId > 0 ? [schoolId] : []), ...(category ? [category] : [])]) as Array<Record<string, unknown>>;
      rows = data.map((r, i) => [
        i + 1, String(r.supervision_category), String(r.school_name), String(r.finding_summary),
        String(r.pic_name), String(r.target_date), String(r.status),
      ]);
      const done = data.filter((d) => d.status === 'Selesai').length;
      conclusion = `Dari ${data.length} catatan tindak lanjut, sebanyak ${done} telah selesai dilaksanakan.`;
      recommendation = 'Lakukan verifikasi lapangan terhadap tindak lanjut yang berstatus Perlu Verifikasi.';
    } else if (type === 'program_kerja') {
      title = 'Laporan Program Kerja Pengawas Sekolah';
      columns = ['No', 'Judul Program', 'Sasaran', 'Jadwal', 'Penanggung Jawab', 'Progres (%)', 'Status'];
      const data = db
        .prepare('SELECT * FROM work_programs WHERE deleted_at IS NULL AND year = ? ORDER BY schedule_date ASC')
        .all(year) as Array<Record<string, unknown>>;
      rows = data.map((r, i) => [
        i + 1, String(r.title), String(r.target_schools), String(r.schedule_date),
        String(r.pic_name), Number(r.progress_pct), String(r.status),
      ]);
      conclusion = `Program kerja tahun ${year} mencakup ${data.length} agenda pengawasan utama.`;
      recommendation = 'Pastikan kegiatan yang belum selesai segera dijadwalkan ulang sebelum akhir tahun ajaran.';
    } else if (type === 'program_prioritas') {
      title = 'Laporan Program Prioritas Wilayah Binaan';
      columns = ['No', 'Nama Program Prioritas', 'Sasaran', 'Penanggung Jawab', 'Progres (%)', 'Evaluasi'];
      const data = db
        .prepare('SELECT * FROM priority_programs WHERE deleted_at IS NULL AND is_archived = 0 ORDER BY id ASC')
        .all() as Array<Record<string, unknown>>;
      rows = data.map((r, i) => [
        i + 1, String(r.name), String(r.target_schools), String(r.pic_name), Number(r.progress_pct), String(r.evaluation_notes),
      ]);
      conclusion = `Sebanyak ${data.length} program prioritas aktif dipantau di seluruh sekolah binaan.`;
      recommendation = 'Tingkatkan pelaporan dokumentasi pada program prioritas dengan progres di bawah 75%.';
    } else {
      title = 'Laporan Perkembangan Mutu Sekolah Binaan';
      columns = ['No', 'Nama Sekolah', 'Progres Program (%)', 'Mutu (%)', 'Tindak Lanjut (%)', 'Dokumen (%)', 'Prioritas (%)', 'Total Gabungan (%)'];
      const schools = db
        .prepare(`SELECT id, name FROM schools s WHERE s.deleted_at IS NULL ${schoolFilterSql} ORDER BY s.name ASC`)
        .all(...(schoolId > 0 ? [schoolId] : [])) as Array<{ id: number; name: string }>;
      const progRows = db.prepare('SELECT school_id, priority_program_id, progress_pct FROM school_program_progress WHERE year = ?').all(year) as Array<{ school_id: number; priority_program_id: number | null; progress_pct: number }>;
      const snpRows = db.prepare('SELECT school_id, score FROM school_quality_assessments WHERE year = ?').all(year) as Array<{ school_id: number; score: number }>;
      const raporRows = db.prepare('SELECT school_id, score FROM rapor_assessments WHERE year = ?').all(year) as Array<{ school_id: number; score: number }>;
      const followRows = db.prepare('SELECT school_id, status FROM follow_ups WHERE deleted_at IS NULL').all() as Array<{ school_id: number; status: string }>;
      const docRows = db.prepare('SELECT school_id, completeness_status FROM school_documents WHERE deleted_at IS NULL').all() as Array<{ school_id: number; completeness_status: string }>;

      rows = schools.map((s, idx) => {
        const sProgs = progRows.filter((p) => p.school_id === s.id);
        const bd = calculateSchoolProgress({
          programScores: sProgs.map((p) => p.progress_pct),
          snpScores: snpRows.filter((r) => r.school_id === s.id).map((r) => r.score),
          raporScores: raporRows.filter((r) => r.school_id === s.id).map((r) => r.score),
          followUpTotal: followRows.filter((f) => f.school_id === s.id).length,
          followUpCompleted: followRows.filter((f) => f.school_id === s.id && f.status === 'Selesai').length,
          documentTotal: docRows.filter((d) => d.school_id === s.id).length,
          documentCompleted: docRows.filter((d) => d.school_id === s.id && d.completeness_status === 'Lengkap').length,
          priorityProgramScores: sProgs.filter((p) => p.priority_program_id !== null).map((p) => p.progress_pct),
        });
        return [idx + 1, s.name, bd.programSekolahPct, bd.peningkatanMutuPct, bd.tindakLanjutPct, bd.pemenuhanDokumenPct, bd.programPrioritasPct, bd.totalProgresPct];
      });
      conclusion = `Evaluasi perkembangan mutu komposit mencakup ${schools.length} sekolah binaan pada tahun ${year}.`;
      recommendation = 'Sekolah dengan progres gabungan di bawah 70% dijadwalkan dalam siklus pendampingan intensif.';
    }

    res.json({
      institutionName,
      title,
      period,
      schoolName,
      generatedAt: new Date().toISOString().slice(0, 10),
      columns,
      rows,
      conclusion,
      recommendation,
      isDemoData: getSetting('demo_mode', '1') === '1',
    });
  });

  // ========================
  // MODULE S: MANAJEMEN PENGGUNA, HAK AKSES, PENGATURAN, AUDIT LOG
  // ========================
  router.get('/users', requireAuth, requirePermission('manajemen_pengguna', 'can_view'), (_req, res) => {
    const users = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.nip, u.role_code, r.name as role_name, u.school_id, s.name as school_name,
                u.is_active, u.is_demo, u.last_login_at, u.created_at
         FROM users u
         JOIN roles r ON r.code = u.role_code
         LEFT JOIN schools s ON s.id = u.school_id
         WHERE u.deleted_at IS NULL
         ORDER BY u.id ASC`
      )
      .all();
    const roles = db.prepare('SELECT * FROM roles ORDER BY id ASC').all();
    const permissions = db.prepare('SELECT * FROM permissions ORDER BY role_code, module_key').all();
    const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();
    res.json({ users, roles, permissions, auditLogs });
  });

  router.post('/users', requireAuth, requirePermission('manajemen_pengguna', 'can_create'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const roleCode = String(b.role_code || '');
    const password = String(b.password || '');

    if (!name || !email || !['pengawas', 'kepala_sekolah', 'guru', 'dinas'].includes(roleCode)) {
      res.status(400).json({ error: 'Nama, email, dan peran pengguna wajib valid.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Kata sandi pengguna baru minimal 8 karakter.' });
      return;
    }
    const dup = db.prepare('SELECT id FROM users WHERE LOWER(email) = ? AND deleted_at IS NULL').get(email);
    if (dup) {
      res.status(409).json({ error: 'Email sudah terdaftar pada akun lain.' });
      return;
    }

    const ins = db
      .prepare(
        `INSERT INTO users (name, email, nip, role_code, school_id, password_hash, is_active, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, 1, 0)`
      )
      .run(name, email, String(b.nip || ''), roleCode, b.school_id ? Number(b.school_id) : null, hashPassword(password));

    logAudit(req.user, 'CREATE_USER', 'manajemen_pengguna', Number(ins.lastInsertRowid), `Menambah akun ${email} (${roleCode}).`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.put('/users/:id', requireAuth, requirePermission('manajemen_pengguna', 'can_edit'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    const b = req.body as Record<string, unknown>;
    db.prepare(
      `UPDATE users
       SET name = ?, nip = ?, role_code = ?, school_id = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ? AND deleted_at IS NULL`
    ).run(
      String(b.name || ''),
      String(b.nip || ''),
      String(b.role_code || 'guru'),
      b.school_id ? Number(b.school_id) : null,
      b.is_active ? 1 : 0,
      id
    );
    if (b.password && String(b.password).length >= 8) {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(b.password)), id);
    }
    logAudit(req.user, 'UPDATE_USER', 'manajemen_pengguna', id, `Memperbarui akun pengguna ID ${id}.`);
    res.json({ ok: true });
  });

  router.delete('/users/:id', requireAuth, requirePermission('manajemen_pengguna', 'can_delete'), (req: AuthenticatedRequest, res) => {
    const id = getParamId(req.params.id);
    if (id === req.user!.id) {
      res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' });
      return;
    }
    db.prepare("UPDATE users SET deleted_at = datetime('now'), is_active = 0 WHERE id = ?").run(id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    logAudit(req.user, 'DELETE_USER', 'manajemen_pengguna', id, `Menghapus akun pengguna ID ${id}.`);
    res.json({ ok: true });
  });

  router.put('/permissions', requireAuth, requirePermission('manajemen_pengguna', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const { role_code, module_key, can_view, can_create, can_edit, can_delete, can_validate } = req.body as Record<string, unknown>;
    if (!role_code || !module_key) {
      res.status(400).json({ error: 'Peran dan modul wajib diisi.' });
      return;
    }
    db.prepare(
      `UPDATE permissions
       SET can_view = ?, can_create = ?, can_edit = ?, can_delete = ?, can_validate = ?
       WHERE role_code = ? AND module_key = ?`
    ).run(
      can_view ? 1 : 0,
      can_create ? 1 : 0,
      can_edit ? 1 : 0,
      can_delete ? 1 : 0,
      can_validate ? 1 : 0,
      String(role_code),
      String(module_key)
    );
    logAudit(req.user, 'UPDATE_PERMISSION', 'manajemen_pengguna', `${role_code}:${module_key}`, 'Memperbarui matriks hak akses modul.');
    res.json({ ok: true });
  });

  // Settings & Demo Data Management
  router.get('/settings', requireAuth, (_req, res) => {
    res.json({
      demoMode: getSetting('demo_mode', '1') === '1',
      institutionName: getSetting('institution_name', 'Korwil Bidang Pendidikan'),
      scaleThresholds: getScaleThresholds(),
      mentoringStrategies: JSON.parse(getSetting('mentoring_strategies', '[]')),
    });
  });

  router.put('/settings', requireAuth, requirePermission('manajemen_pengguna', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const b = req.body as Record<string, unknown>;
    if (b.institutionName !== undefined) {
      db.prepare("INSERT OR REPLACE INTO app_settings (setting_key, setting_value, updated_at) VALUES ('institution_name', ?, datetime('now'))").run(String(b.institutionName));
    }
    if (b.demoMode !== undefined) {
      db.prepare("INSERT OR REPLACE INTO app_settings (setting_key, setting_value, updated_at) VALUES ('demo_mode', ?, datetime('now'))").run(b.demoMode ? '1' : '0');
    }
    if (b.scaleThresholds !== undefined) {
      db.prepare("INSERT OR REPLACE INTO app_settings (setting_key, setting_value, updated_at) VALUES ('scale_thresholds', ?, datetime('now'))").run(JSON.stringify(b.scaleThresholds));
    }
    logAudit(req.user, 'UPDATE_SETTINGS', 'manajemen_pengguna', 'app_settings', 'Memperbarui konfigurasi aplikasi.');
    res.json({ ok: true });
  });

  router.post('/settings/clear-demo', requireAuth, requirePermission('manajemen_pengguna', 'can_delete'), (req: AuthenticatedRequest, res) => {
    db.prepare("UPDATE schools SET deleted_at = datetime('now') WHERE is_demo = 1").run();
    db.prepare("DELETE FROM school_quality_assessments WHERE data_source = 'demonstrasi'").run();
    db.prepare("DELETE FROM rapor_assessments WHERE data_source = 'demonstrasi'").run();
    db.prepare("INSERT OR REPLACE INTO app_settings (setting_key, setting_value, updated_at) VALUES ('demo_mode', '0', datetime('now'))").run();
    logAudit(req.user, 'CLEAR_DEMO_DATA', 'manajemen_pengguna', 'demo', 'Menghapus dataset demonstrasi untuk transisi produksi.');
    res.json({ ok: true });
  });

  router.post('/settings/reseed-demo', requireAuth, requirePermission('manajemen_pengguna', 'can_validate'), (req: AuthenticatedRequest, res) => {
    const activeSchools = db.prepare('SELECT COUNT(*) as cnt FROM schools WHERE deleted_at IS NULL').get() as { cnt: number };
    if (activeSchools.cnt === 0) {
      seedDemoDataset();
    }
    db.prepare("INSERT OR REPLACE INTO app_settings (setting_key, setting_value, updated_at) VALUES ('demo_mode', '1', datetime('now'))").run();
    logAudit(req.user, 'RESEED_DEMO_DATA', 'manajemen_pengguna', 'demo', 'Mengaktifkan kembali dataset demonstrasi.');
    res.json({ ok: true });
  });

  // Notifications
  router.get('/notifications', requireAuth, (_req, res) => {
    const items = db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 15').all();
    res.json({ items });
  });

  router.post('/notifications/read-all', requireAuth, (_req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1').run();
    res.json({ ok: true });
  });

  return router;
}
