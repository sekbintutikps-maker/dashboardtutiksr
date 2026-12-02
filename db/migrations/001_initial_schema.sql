-- Skema Database Relasional: DASHBOARD MANAJEMEN MUTU DAN SUPERVISI SEKOLAH BINA
-- Kompatibel dengan SQLite (runtime bawaan) serta dapat diadaptasi ke PostgreSQL / Supabase

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_code TEXT NOT NULL,
  module_key TEXT NOT NULL,
  can_view INTEGER NOT NULL DEFAULT 1,
  can_create INTEGER NOT NULL DEFAULT 0,
  can_edit INTEGER NOT NULL DEFAULT 0,
  can_delete INTEGER NOT NULL DEFAULT 0,
  can_validate INTEGER NOT NULL DEFAULT 0,
  UNIQUE(role_code, module_key),
  FOREIGN KEY (role_code) REFERENCES roles(code) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS schools (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  npsn TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Negeri', 'Swasta')),
  level TEXT NOT NULL CHECK(level IN ('SD', 'SMP', 'SMA', 'SMK', 'SLB', 'TK')),
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  principal_name TEXT NOT NULL,
  teacher_count INTEGER NOT NULL DEFAULT 0,
  student_count INTEGER NOT NULL DEFAULT 0,
  accreditation TEXT NOT NULL DEFAULT 'B',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  website TEXT DEFAULT '',
  latitude REAL,
  longitude REAL,
  logo_url TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 1,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by INTEGER,
  updated_by INTEGER
);

CREATE INDEX IF NOT EXISTS idx_schools_npsn ON schools(npsn);
CREATE INDEX IF NOT EXISTS idx_schools_district ON schools(district);
CREATE INDEX IF NOT EXISTS idx_schools_deleted ON schools(deleted_at);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  nip TEXT DEFAULT '',
  role_code TEXT NOT NULL,
  school_id INTEGER DEFAULT NULL,
  password_hash TEXT DEFAULT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_demo INTEGER NOT NULL DEFAULT 1,
  avatar_url TEXT DEFAULT '',
  last_login_at TEXT DEFAULT NULL,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (role_code) REFERENCES roles(code),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS school_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL UNIQUE,
  vision TEXT DEFAULT '',
  mission TEXT DEFAULT '',
  goals TEXT DEFAULT '',
  flagship_programs TEXT DEFAULT '',
  slogan TEXT DEFAULT '',
  innovation_summary TEXT DEFAULT '',
  characteristics TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  nip TEXT DEFAULT '',
  position TEXT NOT NULL DEFAULT 'Guru Kelas / Mapel',
  subject TEXT DEFAULT '',
  employment_status TEXT DEFAULT 'PNS',
  qualification TEXT DEFAULT 'S1',
  is_certified INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  academic_year TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  male_count INTEGER NOT NULL DEFAULT 0,
  female_count INTEGER NOT NULL DEFAULT 0,
  rombel_count INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS standards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS standard_indicators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  standard_id INTEGER NOT NULL,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  max_score REAL NOT NULL DEFAULT 100,
  weight REAL NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (standard_id) REFERENCES standards(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS school_quality_assessments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  standard_id INTEGER NOT NULL,
  year INTEGER NOT NULL,
  indicator_summary TEXT NOT NULL DEFAULT '',
  score REAL NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT 'Cukup',
  evidence_url TEXT DEFAULT '',
  supervisor_notes TEXT DEFAULT '',
  recommendation TEXT DEFAULT '',
  data_source TEXT NOT NULL DEFAULT 'demonstrasi' CHECK(data_source IN ('aktual', 'input_pengguna', 'demonstrasi')),
  is_validated INTEGER NOT NULL DEFAULT 0,
  validated_by INTEGER DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by INTEGER,
  UNIQUE(school_id, standard_id, year),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (standard_id) REFERENCES standards(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rapor_indicators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS rapor_assessments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  indicator_id INTEGER NOT NULL,
  year INTEGER NOT NULL,
  achievement_label TEXT DEFAULT '',
  score REAL NOT NULL DEFAULT 0,
  previous_score REAL DEFAULT NULL,
  category TEXT NOT NULL DEFAULT 'Cukup',
  evidence_url TEXT DEFAULT '',
  supervisor_notes TEXT DEFAULT '',
  recommendation TEXT DEFAULT '',
  data_source TEXT NOT NULL DEFAULT 'demonstrasi' CHECK(data_source IN ('aktual', 'input_pengguna', 'demonstrasi')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(school_id, indicator_id, year),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (indicator_id) REFERENCES rapor_indicators(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS work_programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  target_schools TEXT NOT NULL DEFAULT 'Semua Sekolah Binaan',
  school_id INTEGER DEFAULT NULL,
  schedule_date TEXT NOT NULL,
  end_date TEXT DEFAULT NULL,
  success_indicator TEXT NOT NULL DEFAULT '',
  target_achievement TEXT NOT NULL DEFAULT '',
  supporting_doc TEXT DEFAULT '',
  pic_name TEXT NOT NULL,
  progress_pct REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Belum Dimulai' CHECK(status IN ('Belum Dimulai', 'Sedang Berlangsung', 'Selesai', 'Tertunda')),
  year INTEGER NOT NULL DEFAULT 2026,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS mentoring_cycles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cycle_number INTEGER NOT NULL CHECK(cycle_number BETWEEN 1 AND 4),
  cycle_name TEXT NOT NULL,
  school_id INTEGER NOT NULL,
  year INTEGER NOT NULL DEFAULT 2026,
  priority_order INTEGER NOT NULL DEFAULT 1,
  readiness_level TEXT DEFAULT 'Sedang',
  support_needed TEXT DEFAULT '',
  strategy_name TEXT DEFAULT '',
  method_name TEXT DEFAULT 'Pendampingan',
  schedule_date TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  recommendations TEXT DEFAULT '',
  report_summary TEXT DEFAULT '',
  follow_up_plan TEXT DEFAULT '',
  document_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Belum Dimulai' CHECK(status IN ('Belum Dimulai', 'Sedang Berlangsung', 'Selesai', 'Tertunda')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS mentoring_activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cycle_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  activity_date TEXT NOT NULL,
  constraints_found TEXT DEFAULT '',
  strengthening_notes TEXT DEFAULT '',
  progress_notes TEXT DEFAULT '',
  evidence_url TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (cycle_id) REFERENCES mentoring_cycles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS supervision_instruments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  supervision_type TEXT NOT NULL CHECK(supervision_type IN ('manajerial', 'akademik')),
  title TEXT NOT NULL,
  aspects_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS managerial_supervisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  principal_name TEXT NOT NULL,
  supervision_kind TEXT NOT NULL,
  execution_date TEXT NOT NULL,
  aspects_observed TEXT NOT NULL,
  instrument_id INTEGER DEFAULT NULL,
  instrument_name TEXT DEFAULT '',
  observation_results TEXT NOT NULL,
  score REAL DEFAULT NULL,
  findings TEXT DEFAULT '',
  recommendations TEXT DEFAULT '',
  supervisor_notes TEXT DEFAULT '',
  documentation_url TEXT DEFAULT '',
  is_validated INTEGER NOT NULL DEFAULT 0,
  validated_by INTEGER DEFAULT NULL,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (instrument_id) REFERENCES supervision_instruments(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS academic_supervisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  principal_name TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  subject_name TEXT DEFAULT '',
  supervision_kind TEXT NOT NULL,
  execution_date TEXT NOT NULL,
  aspects_observed TEXT NOT NULL,
  instrument_id INTEGER DEFAULT NULL,
  instrument_name TEXT DEFAULT '',
  observation_results TEXT NOT NULL,
  learning_score REAL DEFAULT NULL,
  strengths TEXT DEFAULT '',
  improvement_areas TEXT DEFAULT '',
  competency_recommendation TEXT DEFAULT '',
  findings TEXT DEFAULT '',
  recommendations TEXT DEFAULT '',
  documentation_url TEXT DEFAULT '',
  is_validated INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (instrument_id) REFERENCES supervision_instruments(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS supervision_findings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  supervision_category TEXT NOT NULL CHECK(supervision_category IN ('manajerial', 'akademik')),
  supervision_id INTEGER NOT NULL,
  school_id INTEGER NOT NULL,
  finding_text TEXT NOT NULL,
  recommendation_text TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'Sedang' CHECK(severity IN ('Rendah', 'Sedang', 'Tinggi')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS follow_ups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  finding_id INTEGER DEFAULT NULL,
  supervision_category TEXT NOT NULL CHECK(supervision_category IN ('manajerial', 'akademik')),
  supervision_id INTEGER NOT NULL,
  school_id INTEGER NOT NULL,
  finding_summary TEXT NOT NULL,
  recommendation_summary TEXT NOT NULL,
  pic_name TEXT NOT NULL,
  target_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Belum Ditindaklanjuti' CHECK(status IN ('Belum Ditindaklanjuti', 'Sedang Ditindaklanjuti', 'Perlu Verifikasi', 'Selesai')),
  proof_url TEXT DEFAULT '',
  completion_notes TEXT DEFAULT '',
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (finding_id) REFERENCES supervision_findings(id) ON DELETE SET NULL,
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS priority_programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  background TEXT NOT NULL DEFAULT '',
  objective TEXT NOT NULL DEFAULT '',
  success_indicator TEXT NOT NULL DEFAULT '',
  target_desc TEXT NOT NULL DEFAULT '',
  target_schools TEXT NOT NULL DEFAULT 'Seluruh Sekolah Binaan',
  pic_name TEXT NOT NULL DEFAULT '',
  schedule_info TEXT NOT NULL DEFAULT '',
  documentation_url TEXT DEFAULT '',
  progress_pct REAL NOT NULL DEFAULT 0,
  execution_results TEXT DEFAULT '',
  evaluation_notes TEXT DEFAULT '',
  is_archived INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS school_program_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  priority_program_id INTEGER DEFAULT NULL,
  program_name TEXT NOT NULL,
  year INTEGER NOT NULL DEFAULT 2026,
  progress_pct REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Sedang Berlangsung',
  notes TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  FOREIGN KEY (priority_program_id) REFERENCES priority_programs(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS school_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  drive_url TEXT NOT NULL,
  file_path TEXT DEFAULT '',
  completeness_status TEXT NOT NULL DEFAULT 'Belum Lengkap' CHECK(completeness_status IN ('Lengkap', 'Belum Lengkap')),
  notes TEXT DEFAULT '',
  updated_date TEXT NOT NULL,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS good_practices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  activity_date TEXT NOT NULL,
  description TEXT NOT NULL,
  objective TEXT NOT NULL DEFAULT '',
  impact_results TEXT NOT NULL DEFAULT '',
  media_url TEXT DEFAULT '',
  video_url TEXT DEFAULT '',
  publication_status TEXT NOT NULL DEFAULT 'Draft' CHECK(publication_status IN ('Draft', 'Menunggu Validasi', 'Dipublikasikan')),
  is_validated INTEGER NOT NULL DEFAULT 0,
  allow_share INTEGER NOT NULL DEFAULT 1,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  recipient_category TEXT NOT NULL CHECK(recipient_category IN ('Peserta Didik', 'Guru', 'Kepala Sekolah', 'Sekolah')),
  title TEXT NOT NULL,
  level TEXT NOT NULL CHECK(level IN ('Kecamatan', 'Kabupaten/Kota', 'Provinsi', 'Nasional', 'Internasional')),
  organizer TEXT NOT NULL,
  year INTEGER NOT NULL,
  recipient_name TEXT NOT NULL,
  documentation_url TEXT DEFAULT '',
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('Surat Edaran', 'Regulasi Pendidikan', 'Jadwal Kegiatan', 'Undangan', 'Informasi Pelatihan', 'Agenda Lomba', 'Pengumuman Dinas')),
  publish_date TEXT NOT NULL,
  description TEXT NOT NULL,
  pdf_url TEXT DEFAULT '',
  pdf_filename TEXT DEFAULT '',
  publication_status TEXT NOT NULL DEFAULT 'Dipublikasikan' CHECK(publication_status IN ('Draft', 'Dipublikasikan', 'Arsip')),
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS regulations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  regulation_number TEXT NOT NULL,
  year INTEGER NOT NULL,
  regulation_type TEXT NOT NULL,
  issuer TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  source_url TEXT DEFAULT '',
  file_url TEXT DEFAULT '',
  is_verified INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity_galleries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER DEFAULT NULL,
  title TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'foto' CHECK(media_type IN ('foto', 'video')),
  media_url TEXT NOT NULL,
  category TEXT NOT NULL,
  activity_date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  uploader_name TEXT NOT NULL,
  deleted_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  module_key TEXT DEFAULT 'dashboard',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT NULL,
  user_name TEXT DEFAULT '',
  role_code TEXT DEFAULT '',
  action TEXT NOT NULL,
  module_key TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  details TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS school_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_id INTEGER NOT NULL,
  year INTEGER NOT NULL,
  event_title TEXT NOT NULL,
  event_summary TEXT NOT NULL,
  snp_avg REAL DEFAULT NULL,
  rapor_avg REAL DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
