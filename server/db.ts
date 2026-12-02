import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'sekolah_bina.db');
const MIGRATION_PATH = path.resolve(process.cwd(), 'db', 'migrations', '001_initial_schema.sql');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function runMigrations(): void {
  const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  db.exec(sql);
}

const MODULES = [
  'dashboard',
  'peta',
  'profil_sekolah',
  'mutu_snp',
  'rapor_pendidikan',
  'program_kerja',
  'supervisi_manajerial',
  'supervisi_akademik',
  'monitoring_progres',
  'program_prioritas',
  'dokumen_drive',
  'branding',
  'praktik_baik',
  'prestasi',
  'informasi_kedinasan',
  'laporan',
  'galeri',
  'regulasi',
  'manajemen_pengguna',
] as const;

export function seedInitialDataIfEmpty(): void {
  const roleCountRow = db.prepare('SELECT COUNT(*) as cnt FROM roles').get() as { cnt: number };
  if (roleCountRow.cnt === 0) {
    seedRolesAndPermissions();
  }

  const settingRow = db.prepare("SELECT COUNT(*) as cnt FROM app_settings WHERE setting_key = 'demo_mode'").get() as { cnt: number };
  if (settingRow.cnt === 0) {
    seedDefaultSettings();
  }

  const stdRow = db.prepare('SELECT COUNT(*) as cnt FROM standards').get() as { cnt: number };
  if (stdRow.cnt === 0) {
    seedStandardsAndRapor();
  }

  const schoolCountRow = db.prepare('SELECT COUNT(*) as cnt FROM schools').get() as { cnt: number };
  const userCountRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (schoolCountRow.cnt === 0 && userCountRow.cnt === 0) {
    seedDemoDataset();
  }
}

function seedRolesAndPermissions(): void {
  const insertRole = db.prepare(
    'INSERT INTO roles (code, name, description) VALUES (?, ?, ?)'
  );
  insertRole.run('pengawas', 'Administrator / Pengawas Sekolah', 'Akses penuh seluruh sekolah binaan, validasi data, program kerja, supervisi, dan manajemen pengguna.');
  insertRole.run('kepala_sekolah', 'Kepala Sekolah', 'Mengelola profil sekolahnya, pemetaan mutu, dokumen, praktik baik, prestasi, dan tindak lanjut supervisi.');
  insertRole.run('guru', 'Guru / Tenaga Pendidik', 'Mengakses data sesuai kewenangan, mengunggah dokumen pendukung, dan mengisi tindak lanjut yang ditugaskan.');
  insertRole.run('dinas', 'Dinas Pendidikan', 'Melihat dashboard agregat, pemetaan mutu, dan laporan tanpa hak ubah data.');

  const insertPerm = db.prepare(
    `INSERT INTO permissions (role_code, module_key, can_view, can_create, can_edit, can_delete, can_validate)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  for (const mod of MODULES) {
    // Pengawas: full access
    insertPerm.run('pengawas', mod, 1, 1, 1, 1, 1);

    // Dinas Pendidikan: read-only aggregate & reports (no user mgmt mutations)
    const dinasView = mod === 'manajemen_pengguna' ? 0 : 1;
    insertPerm.run('dinas', mod, dinasView, 0, 0, 0, 0);

    // Kepala Sekolah: manage own school & follow-ups, no user mgmt/system regulations creation
    const ksView = mod === 'manajemen_pengguna' ? 0 : 1;
    const ksWriteModules = new Set([
      'profil_sekolah',
      'mutu_snp',
      'rapor_pendidikan',
      'dokumen_drive',
      'branding',
      'praktik_baik',
      'prestasi',
      'galeri',
      'supervisi_manajerial',
      'supervisi_akademik',
    ]);
    const ksCanWrite = ksWriteModules.has(mod) ? 1 : 0;
    insertPerm.run('kepala_sekolah', mod, ksView, ksCanWrite, ksCanWrite, 0, 0);

    // Guru: view most modules, contribute to academic follow-ups, documents, good practices, gallery
    const guruView = mod === 'manajemen_pengguna' ? 0 : 1;
    const guruWriteModules = new Set([
      'dokumen_drive',
      'praktik_baik',
      'prestasi',
      'galeri',
      'supervisi_akademik',
    ]);
    const guruCanWrite = guruWriteModules.has(mod) ? 1 : 0;
    insertPerm.run('guru', mod, guruView, guruCanWrite, guruCanWrite, 0, 0);
  }
}

function seedDefaultSettings(): void {
  const upsert = db.prepare(
    'INSERT OR IGNORE INTO app_settings (setting_key, setting_value) VALUES (?, ?)'
  );
  upsert.run('demo_mode', '1');
  upsert.run('institution_name', 'Korwil Bidang Pendidikan — Wilayah Binaan Simulasi');
  upsert.run('scale_thresholds', JSON.stringify({ baikMin: 85, cukupMin: 70, perluPenguatanMin: 55 }));
  upsert.run(
    'mentoring_strategies',
    JSON.stringify([
      { id: 1, name: 'Penyemai Perubahan', description: 'Pendampingan intensif untuk satuan pendidikan dengan kesiapan awal yang memerlukan penguatan fondasi perubahan.' },
      { id: 2, name: 'Perubahan Berkelanjutan', description: 'Pendampingan penguatan dan refleksi bagi satuan pendidikan yang telah memiliki budaya perbaikan berkelanjutan.' },
      { id: 3, name: 'Strategi 3 (Belum Dikonfigurasi Admin)', description: 'Silakan lengkapi nama dan deskripsi strategi ketiga sesuai kebutuhan pengawasan.' },
      { id: 4, name: 'Strategi 4 (Belum Dikonfigurasi Admin)', description: 'Silakan lengkapi nama dan deskripsi strategi keempat sesuai kebutuhan pengawasan.' },
      { id: 5, name: 'Strategi 5 (Belum Dikonfigurasi Admin)', description: 'Silakan lengkapi nama dan deskripsi strategi kelima sesuai kebutuhan pengawasan.' },
      { id: 6, name: 'Strategi 6 (Belum Dikonfigurasi Admin)', description: 'Silakan lengkapi nama dan deskripsi strategi keenam sesuai kebutuhan pengawasan.' },
    ])
  );
}

function seedStandardsAndRapor(): void {
  const snpList = [
    ['SNP-1', 'Standar Kompetensi Lulusan', 'Kualifikasi kemampuan lulusan yang mencakup sikap, pengetahuan, dan keterampilan.', 1],
    ['SNP-2', 'Standar Isi', 'Ruang lingkup materi dan tingkat kompetensi untuk mencapai kompetensi lulusan.', 2],
    ['SNP-3', 'Standar Proses', 'Pelaksanaan pembelajaran interaktif, inspiratif, menyenangkan, dan menantang.', 3],
    ['SNP-4', 'Standar Penilaian Pendidikan', 'Mekanisme, prosedur, dan instrumen penilaian hasil belajar peserta didik.', 4],
    ['SNP-5', 'Standar Pendidik dan Tenaga Kependidikan', 'Kualifikasi akademik, kompetensi pedagogik, profesional, sosial, dan kepribadian.', 5],
    ['SNP-6', 'Standar Sarana dan Prasarana', 'Ketersediaan ruang belajar, perpustakaan, laboratorium, dan fasilitas penunjang.', 6],
    ['SNP-7', 'Standar Pengelolaan', 'Perencanaan, pelaksanaan, dan pengawasan kegiatan pendidikan berbasis manajemen sekolah.', 7],
    ['SNP-8', 'Standar Pembiayaan', 'Pengelolaan biaya investasi, operasi, dan personal secara akuntabel dan transparan.', 8],
  ] as const;

  const insertStd = db.prepare('INSERT INTO standards (code, name, description, sort_order) VALUES (?, ?, ?, ?)');
  const insertInd = db.prepare('INSERT INTO standard_indicators (standard_id, code, title, max_score, weight) VALUES (?, ?, ?, 100, 1)');
  for (const [code, name, desc, order] of snpList) {
    const res = insertStd.run(code, name, desc, order);
    const stdId = Number(res.lastInsertRowid);
    insertInd.run(stdId, `${code}.1`, `Ketercapaian perencanaan dan implementasi ${name}`);
    insertInd.run(stdId, `${code}.2`, `Dokumentasi evaluasi dan tindak lanjut ${name}`);
  }

  const raporList = [
    ['A.1', 'Kemampuan Literasi', 'Persentase peserta didik dalam memahami, menggunakan, merefleksi, dan mengevaluasi beragam jenis teks.', 1],
    ['A.2', 'Kemampuan Numerasi', 'Kemampuan berpikir menggunakan konsep, prosedur, fakta, dan alat matematika dalam konteks kehidupan.', 2],
    ['A.3', 'Karakter', 'Tingkat kecenderungan peserta didik bersikap dan berperilaku sesuai nilai Profil Pelajar Pancasila.', 3],
    ['D.1', 'Kualitas Pembelajaran', 'Manajemen kelas, dukungan afektif, dan aktivasi kognitif dalam proses pembelajaran.', 4],
    ['D.4', 'Iklim Keamanan Sekolah', 'Rasa aman, kesejahteraan psikologis, dan pencegahan perundungan serta kekerasan di sekolah.', 5],
    ['D.8', 'Iklim Kebhinekaan', 'Sikap toleransi, kesetaraan gender, dan dukungan terhadap keberagaman di lingkungan sekolah.', 6],
  ] as const;

  const insertRapor = db.prepare('INSERT INTO rapor_indicators (code, name, description, sort_order) VALUES (?, ?, ?, ?)');
  for (const [code, name, desc, order] of raporList) {
    insertRapor.run(code, name, desc, order);
  }
}

export function seedDemoDataset(): void {
  const schools = [
    {
      npsn: '90000101',
      name: 'SDN Harapan Nusantara 01 (Demo)',
      status: 'Negeri',
      level: 'SD',
      address: 'Jl. Pendidikan Raya No. 12 (Alamat Simulasi)',
      district: 'Kecamatan Sukamaju',
      principal_name: 'Drs. Hendra Wijaya (Demo)',
      teacher_count: 18,
      student_count: 342,
      accreditation: 'A',
      phone: '-',
      email: 'sdn01.demo@simulasi-sekolah.id',
      website: '',
      latitude: -6.9147,
      longitude: 107.6098,
      photo_url: '/src/assets/images/school_campus_primary_1796203805642.jpg',
      vision: 'Terwujudnya peserta didik yang berakhlak mulia, bernalar kritis, literat, dan berbudaya lingkungan.',
      mission: '1. Menyelenggarakan pembelajaran aktif dan bermakna.\n2. Menguatkan budaya literasi dan numerasi.\n3. Mengembangkan manajemen sekolah yang akuntabel.',
      goals: 'Mencapai standar mutu A pada seluruh 8 SNP dan peningkatan rapor literasi-numerasi minimal 10% per tahun.',
      flagship: 'Gerakan Literasi Pagi Terpadu & Kelas Ekologi',
      slogan: 'Unggul dalam Karakter, Kuat dalam Literasi',
      innovation: 'Pemanfaatan pojok baca digital terintegrasi perpustakaan sekolah.',
      characteristics: 'Sekolah penggerak literasi wilayah Sukamaju dengan komunitas belajar aktif.',
      snpBase: 88,
      raporBase: 86,
    },
    {
      npsn: '90000102',
      name: 'SDN Tunas Karya 02 (Demo)',
      status: 'Negeri',
      level: 'SD',
      address: 'Jl. Melati Indah No. 45 (Alamat Simulasi)',
      district: 'Kecamatan Sukamaju',
      principal_name: 'Siti Aminah, S.Pd. (Demo)',
      teacher_count: 14,
      student_count: 256,
      accreditation: 'B',
      phone: '-',
      email: 'sdn02.demo@simulasi-sekolah.id',
      website: '',
      latitude: -6.9212,
      longitude: 107.6245,
      photo_url: '/src/assets/images/school_courtyard_healthy_1796203805526.jpg',
      vision: 'Mewujudkan sekolah ramah anak yang sehat, aman, dan berprestasi.',
      mission: '1. Meningkatkan kualitas pembelajaran berdiferensiasi.\n2. Membudayakan 7 Kebiasaan Anak Indonesia Hebat.',
      goals: 'Meningkatkan capaian numerasi siswa dan kelengkapan administrasi supervisi.',
      flagship: 'Sekolah Sehat & Senam Pagi Ceria',
      slogan: 'Sehat, Aman, dan Berprestasi',
      innovation: 'Klinik Numerasi bagi siswa kelas awal.',
      characteristics: 'Berfokus pada penguatan karakter dan lingkungan belajar sehat.',
      snpBase: 74,
      raporBase: 73,
    },
    {
      npsn: '90000103',
      name: 'SD Swasta Pelita Bangsa (Demo)',
      status: 'Swasta',
      level: 'SD',
      address: 'Jl. Cempaka Putih No. 8 (Alamat Simulasi)',
      district: 'Kecamatan Harapan Jaya',
      principal_name: 'Maria Ulfah, M.Pd. (Demo)',
      teacher_count: 21,
      student_count: 390,
      accreditation: 'A',
      phone: '-',
      email: 'pelitabangsa.demo@simulasi-sekolah.id',
      website: '',
      latitude: -6.9055,
      longitude: 107.6381,
      photo_url: '/src/assets/images/school_library_literacy_1796203805870.jpg',
      vision: 'Membentuk generasi pembelajar sepanjang hayat yang adaptif teknologi dan berkarakter.',
      mission: '1. Mengintegrasikan koding dasar dan literasi digital.\n2. Memberdayakan komunitas belajar guru.',
      goals: 'Menjadi rujukan digitalisasi pembelajaran tingkat dasar.',
      flagship: 'Kelas Koding Kreatif & Perpustakaan Inklusif',
      slogan: 'Inovatif, Kolaboratif, Berintegritas',
      innovation: 'Integrasi proyek STEM sederhana dalam pembelajaran tematik.',
      characteristics: 'Sekolah swasta dengan rasio sarana TIK memadai.',
      snpBase: 91,
      raporBase: 89,
    },
    {
      npsn: '90000201',
      name: 'SMP Bina Cendekia 01 (Demo)',
      status: 'Negeri',
      level: 'SMP',
      address: 'Jl. Merdeka Barat No. 30 (Alamat Simulasi)',
      district: 'Kecamatan Harapan Jaya',
      principal_name: 'Budi Santoso, M.Pd. (Demo)',
      teacher_count: 32,
      student_count: 615,
      accreditation: 'A',
      phone: '-',
      email: 'smp01.demo@simulasi-sekolah.id',
      website: '',
      latitude: -6.8984,
      longitude: 107.6112,
      photo_url: '/src/assets/images/school_science_lab_1796203806645.jpg',
      vision: 'Menjadi SMP unggul dalam pembelajaran mendalam, sains, dan budaya sekolah aman.',
      mission: '1. Mengoptimalkan pembelajaran berbasis proyek.\n2. Membangun ekosistem anti-perundungan.',
      goals: 'Mempertahankan akreditasi A dan meningkatkan prestasi akademik regional.',
      flagship: 'Laboratorium Riset Siswa & Komunitas Belajar Mandiri',
      slogan: 'Cerdas, Santun, dan Berdaya Saing',
      innovation: 'Sistem mentoring sebaya untuk penguatan numerasi.',
      characteristics: 'Memiliki fasilitas laboratorium komputer dan IPA terstandar.',
      snpBase: 84,
      raporBase: 81,
    },
    {
      npsn: '90000202',
      name: 'SMP Swasta Karya Mandiri (Demo)',
      status: 'Swasta',
      level: 'SMP',
      address: 'Jl. Anggrek Blok C No. 3 (Alamat Simulasi)',
      district: 'Kecamatan Cendekia',
      principal_name: 'Ahmad Fauzi, S.Pd. (Demo)',
      teacher_count: 16,
      student_count: 218,
      accreditation: 'C',
      phone: '-',
      email: 'karyamandiri.demo@simulasi-sekolah.id',
      website: '',
      latitude: -6.9328,
      longitude: 107.5964,
      photo_url: '/src/assets/images/school_campus_primary_1796203805642.jpg',
      vision: 'Mencetak lulusan terampil, disiplin, dan berakhlak mulia.',
      mission: '1. Meningkatkan kompetensi pedagogik guru.\n2. Memperbaiki tata kelola sarana pembelajaran.',
      goals: 'Naik peringkat akreditasi dari C ke B melalui pendampingan intensif.',
      flagship: 'Pembinaan Keterampilan Digital Dasar',
      slogan: 'Disiplin dan Terus Bertumbuh',
      innovation: 'Pendampingan belajar sore untuk penguatan literasi dasar.',
      characteristics: 'Sekolah prioritas pendampingan pada standar proses dan sarana prasarana.',
      snpBase: 53,
      raporBase: 54,
    },
    {
      npsn: '90000301',
      name: 'SMA Negeri Sentosa 01 (Demo)',
      status: 'Negeri',
      level: 'SMA',
      address: 'Jl. Jend. Sudirman Km 4 (Alamat Simulasi)',
      district: 'Kecamatan Cendekia',
      principal_name: 'Dra. Ratna Kusuma, M.M. (Demo)',
      teacher_count: 42,
      student_count: 780,
      accreditation: 'B',
      phone: '-',
      email: 'sma01.demo@simulasi-sekolah.id',
      website: '',
      latitude: -6.9271,
      longitude: 107.6492,
      photo_url: '/src/assets/images/school_science_lab_1796203806645.jpg',
      vision: 'Mewujudkan lulusan berwawasan global, berkarakter Pancasila, dan siap studi lanjut.',
      mission: '1. Mengembangkan pembelajaran mendalam lintas mapel.\n2. Memperkuat digitalisasi layanan sekolah.',
      goals: 'Peningkatan skor kualitas pembelajaran dan numerasi kelas XI.',
      flagship: 'Inkubator Koding & Kecerdasan Artifisial Remaja',
      slogan: 'Berwawasan Luas, Berkarakter Kuat',
      innovation: 'Integrasi portofolio proyek digital siswa.',
      characteristics: 'Sekolah menengah dengan fokus penguatan kualitas pembelajaran.',
      snpBase: 67,
      raporBase: 68,
    },
  ];

  const insertSchool = db.prepare(
    `INSERT INTO schools (npsn, name, status, level, address, district, principal_name, teacher_count, student_count, accreditation, phone, email, website, latitude, longitude, photo_url, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const insertProfile = db.prepare(
    `INSERT INTO school_profiles (school_id, vision, mission, goals, flagship_programs, slogan, innovation_summary, characteristics)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertTeacher = db.prepare(
    `INSERT INTO teachers (school_id, name, nip, position, subject, employment_status, qualification, is_certified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertStudent = db.prepare(
    `INSERT INTO students (school_id, academic_year, grade_level, male_count, female_count, rombel_count)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insertHistory = db.prepare(
    `INSERT INTO school_history (school_id, year, event_title, event_summary, snp_avg, rapor_avg)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const schoolIds: number[] = [];
  for (const s of schools) {
    const res = insertSchool.run(
      s.npsn, s.name, s.status, s.level, s.address, s.district, s.principal_name,
      s.teacher_count, s.student_count, s.accreditation, s.phone, s.email, s.website,
      s.latitude, s.longitude, s.photo_url
    );
    const sid = Number(res.lastInsertRowid);
    schoolIds.push(sid);
    insertProfile.run(sid, s.vision, s.mission, s.goals, s.flagship, s.slogan, s.innovation, s.characteristics);

    // Sample teachers
    insertTeacher.run(sid, `${s.principal_name}`, '197501010000000001', 'Kepala Sekolah', 'Manajemen Sekolah', 'PNS', 'S2', 1);
    insertTeacher.run(sid, `Rina Marlina, S.Pd. (Demo)`, '198603120000000002', 'Wakil Kurikulum / Guru', 'Bahasa Indonesia', 'PNS', 'S1', 1);
    insertTeacher.run(sid, `Dedi Kurniawan, S.Pd. (Demo)`, '199107220000000003', 'Guru Mapel / Kelas', 'Matematika', 'PPPK', 'S1', 0);

    // Sample students
    const half = Math.floor(s.student_count / 2);
    insertStudent.run(sid, '2025/2026', `${s.level} Rombel Awal`, Math.floor(half * 0.48), Math.ceil(half * 0.52), 4);
    insertStudent.run(sid, '2025/2026', `${s.level} Rombel Lanjut`, s.student_count - half - Math.floor((s.student_count - half) * 0.5), Math.floor((s.student_count - half) * 0.5), 5);

    insertHistory.run(sid, 2025, 'Pemetaan Mutu Awal (Simulasi)', 'Pelaksanaan pemetaan 8 SNP dan telaah Rapor Pendidikan tahun 2025.', s.snpBase - 3.5, s.raporBase - 2.8);
    insertHistory.run(sid, 2026, 'Evaluasi Perkembangan Mutu (Simulasi)', 'Pemutakhiran skor mutu pasca pendampingan siklus berjalan.', s.snpBase, s.raporBase);
  }

  // Demo Users (4 roles) - password_hash NULL initially; demo-login supported when demo_mode = 1
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, nip, role_code, school_id, is_active, is_demo, avatar_url) VALUES (?, ?, ?, ?, ?, 1, 1, ?)'
  );
  insertUser.run('Pengawas Sekolah Wilayah (Demo)', 'pengawas.demo@sekolahbina.id', '197804152005012001', 'pengawas', null, '/src/assets/images/avatar_supervisor_1796203806044.jpg');
  insertUser.run('Drs. Hendra Wijaya (Demo Kepsek)', 'kepsek.demo@sekolahbina.id', '197501012002121004', 'kepala_sekolah', schoolIds[0], '');
  insertUser.run('Rina Marlina, S.Pd. (Demo Guru)', 'guru.demo@sekolahbina.id', '198603122011012007', 'guru', schoolIds[0], '');
  insertUser.run('Tim Analis Mutu Dinas (Demo)', 'dinas.demo@sekolahbina.id', '198209182009021002', 'dinas', null, '');

  // Seed 8 SNP Assessments for 2025 & 2026
  const standards = db.prepare('SELECT id, code FROM standards ORDER BY sort_order').all() as Array<{ id: number; code: string }>;
  const insertSnp = db.prepare(
    `INSERT INTO school_quality_assessments (school_id, standard_id, year, indicator_summary, score, category, supervisor_notes, recommendation, data_source, is_validated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'demonstrasi', 1)`
  );

  schools.forEach((s, sIdx) => {
    standards.forEach((std, stdIdx) => {
      const offset = ((sIdx * 3 + stdIdx * 5) % 9) - 4;
      const score2026 = Math.max(40, Math.min(97, s.snpBase + offset));
      const score2025 = Math.max(38, Math.min(95, score2026 - 3.2));
      const cat26 = score2026 >= 85 ? 'Baik' : score2026 >= 70 ? 'Cukup' : score2026 >= 55 ? 'Perlu Penguatan' : 'Prioritas Pendampingan';
      const cat25 = score2025 >= 85 ? 'Baik' : score2025 >= 70 ? 'Cukup' : score2025 >= 55 ? 'Perlu Penguatan' : 'Prioritas Pendampingan';

      insertSnp.run(
        schoolIds[sIdx], std.id, 2025,
        `Penilaian awal indikator ${std.code} tahun 2025`, score2025, cat25,
        'Catatan evaluasi tahun sebelumnya (Data Demonstrasi).',
        'Pertahankan capaian dan lengkapi dokumen pendukung.',
      );
      insertSnp.run(
        schoolIds[sIdx], std.id, 2026,
        `Pemetaan mutu ${std.code} tahun 2026`, score2026, cat26,
        score2026 < 70 ? 'Memerlukan pendampingan terfokus pada implementasi standar.' : 'Implementasi berjalan sesuai rencana kerja sekolah.',
        score2026 < 70 ? 'Lakukan lokakarya internal dan pendampingan bulanan.' : 'Replikasi praktik baik ke satuan pendidikan sekitar.',
      );
    });
  });

  // Seed 6 Rapor Pendidikan Indicators for 2025 & 2026
  const rapors = db.prepare('SELECT id, code FROM rapor_indicators ORDER BY sort_order').all() as Array<{ id: number; code: string }>;
  const insertRaporAssess = db.prepare(
    `INSERT INTO rapor_assessments (school_id, indicator_id, year, achievement_label, score, previous_score, category, supervisor_notes, recommendation, data_source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'demonstrasi')`
  );

  schools.forEach((s, sIdx) => {
    rapors.forEach((ind, rIdx) => {
      const offset = ((sIdx * 4 + rIdx * 3) % 10) - 5;
      const score2026 = Math.max(42, Math.min(96, s.raporBase + offset));
      const score2025 = Math.max(39, Math.min(94, score2026 - 2.8));
      const cat26 = score2026 >= 85 ? 'Baik' : score2026 >= 70 ? 'Cukup' : score2026 >= 55 ? 'Perlu Penguatan' : 'Prioritas Pendampingan';
      const cat25 = score2025 >= 85 ? 'Baik' : score2025 >= 70 ? 'Cukup' : score2025 >= 55 ? 'Perlu Penguatan' : 'Prioritas Pendampingan';

      insertRaporAssess.run(
        schoolIds[sIdx], ind.id, 2025, cat25, score2025, null, cat25,
        'Baseline simulasi Rapor Pendidikan 2025.', 'Refleksi hasil bersama tim pengembang sekolah.'
      );
      insertRaporAssess.run(
        schoolIds[sIdx], ind.id, 2026, cat26, score2026, score2025, cat26,
        `Capaian ${ind.code} menunjukkan ${score2026 >= score2025 ? 'peningkatan' : 'penurunan'} dibanding 2025.`,
        score2026 < 70 ? 'Perkuat intervensi melalui komunitas belajar dan supervisi kelas.' : 'Lanjutkan pengimbasan dan pemantauan berkala.'
      );
    });
  });

  // Work Programs (1-year plan)
  const insertWp = db.prepare(
    `INSERT INTO work_programs (title, objective, target_schools, school_id, schedule_date, end_date, success_indicator, target_achievement, pic_name, progress_pct, status, year)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 2026)`
  );
  insertWp.run('Pemetaan Mutu Awal & Refleksi Rapor Pendidikan', 'Menyelaraskan RKT dan RKAS berbasis data mutu 8 SNP dan Rapor Pendidikan.', 'Semua Sekolah Binaan', null, '2026-01-20', '2026-02-28', '100% sekolah memiliki peta prioritas mutu', '6 sekolah selesai memetakan mutu', 'Pengawas Wilayah Binaan (Demo)', 100, 'Selesai');
  insertWp.run('Pendampingan Intensif SMP Swasta Karya Mandiri', 'Meningkatkan standar proses dan manajemen sarana prasarana sekolah prioritas.', 'SMP Swasta Karya Mandiri (Demo)', schoolIds[4], '2026-03-10', '2026-08-30', 'Skor standar proses naik minimal 12 poin', 'Akreditasi siap menuju peringkat B', 'Pengawas & Tim Penjaminan Mutu', 65, 'Sedang Berlangsung');
  insertWp.run('Supervisi Akademik Pembelajaran Mendalam Semester Ganjil', 'Mengobservasi kualitas pembelajaran dan diferensiasi di kelas.', 'Semua Sekolah Binaan', null, '2026-09-05', '2026-10-30', 'Minimal 2 guru per sekolah disupervisi', '12 observasi pembelajaran terdokumentasi', 'Pengawas Wilayah Binaan (Demo)', 75, 'Sedang Berlangsung');
  insertWp.run('Evaluasi Akhir Tahun & Pelaporan Hasil Pendampingan', 'Menyusun laporan komprehensif perkembangan mutu wilayah binaan.', 'Semua Sekolah Binaan', null, '2026-12-10', '2026-12-22', 'Laporan terbit tepat waktu', '100% sekolah terevaluasi', 'Pengawas Wilayah Binaan (Demo)', 20, 'Belum Dimulai');

  // 4 Mentoring Cycles
  const insertCycle = db.prepare(
    `INSERT INTO mentoring_cycles (cycle_number, cycle_name, school_id, year, priority_order, readiness_level, support_needed, strategy_name, method_name, schedule_date, notes, recommendations, report_summary, follow_up_plan, status)
     VALUES (?, ?, ?, 2026, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const c1 = insertCycle.run(
    1, 'Perencanaan Pendampingan Satuan Pendidikan', schoolIds[4], 1, 'Awal / Rendah',
    'Penguatan perencanaan pembelajaran aktif dan tata kelola RKT berbasis data.',
    'Penyemai Perubahan', 'Pembinaan', '2026-02-15',
    'Kepala sekolah berkomitmen melakukan pembenahan kurikulum operasional.',
    'Tetapkan prioritas pendampingan 2 minggu sekali.',
    'Rencana pendampingan semester I disepakati.',
    'Jadwalkan telaah RKT bersama tim pengembang sekolah.', 'Selesai'
  );
  const c2 = insertCycle.run(
    2, 'Pendampingan terhadap Perencanaan Program', schoolIds[5], 2, 'Sedang',
    'Penyelarasan program numerasi dan kualitas pembelajaran dalam RKAS.',
    'Penyemai Perubahan', 'Fasilitasi', '2026-04-12',
    'Telaah RKT menunjukkan alokasi peningkatan kompetensi guru perlu diperkuat.',
    'Tambahkan anggaran lokakarya komunitas belajar.',
    'Dokumen revisi RKT telah ditelaah.',
    'Pantau realisasi kegiatan komunitas belajar bulan depan.', 'Sedang Berlangsung'
  );
  const c3 = insertCycle.run(
    3, 'Pendampingan Pelaksanaan Program', schoolIds[1], 3, 'Sedang',
    'Observasi implementasi Klinik Numerasi dan budaya sekolah aman.',
    'Perubahan Berkelanjutan', 'Pendampingan', '2026-06-18',
    'Kegiatan berjalan baik namun dokumentasi progres siswa perlu dirapikan.',
    'Gunakan instrumen pemantauan sederhana mingguan.',
    'Progres pelaksanaan mencapai 72%.',
    'Lakukan umpan balik setelah asesmen formatif.', 'Sedang Berlangsung'
  );
  insertCycle.run(
    4, 'Pelaporan Hasil Pendampingan', schoolIds[0], 4, 'Tinggi',
    'Dokumentasi dampak dan pengimbasan praktik baik literasi.',
    'Perubahan Berkelanjutan', 'Konsultasi', '2026-11-18',
    'Capaian program literasi melampaui target awal.',
    'Susun dokumentasi praktik baik untuk dibagikan ke gugus.',
    'Capaian mutu meningkat konsisten di atas 85.',
    'Siapkan sesi berbagi pada forum K3S/MKKS.', 'Belum Dimulai'
  );

  const insertAct = db.prepare(
    'INSERT INTO mentoring_activities (cycle_id, title, activity_date, constraints_found, strengthening_notes, progress_notes) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertAct.run(Number(c1.lastInsertRowid), 'Wawancara Kesiapan Kepala Sekolah', '2026-02-15', 'Keterbatasan waktu koordinasi guru mapel.', 'Pembentukan jadwal kombel mingguan terstruktur.', 'Dokumen komitmen perubahan ditandatangani.');
  insertAct.run(Number(c2.lastInsertRowid), 'Telaah Dokumen RKT & RKAS', '2026-04-12', 'Indikator capaian program belum terukur secara numerik.', 'Pendampingan perumusan target SMART.', 'Revisi 4 program prioritas selesai disusun.');
  insertAct.run(Number(c3.lastInsertRowid), 'Monitoring Pelaksanaan Klinik Numerasi', '2026-06-18', 'Instrumen pencatatan harian belum seragam.', 'Pemberian contoh format catatan perkembangan siswa.', 'Guru kelas awal mulai menerapkan format baru.');

  // Supervision Instruments
  const insertInstr = db.prepare(
    'INSERT INTO supervision_instruments (supervision_type, title, aspects_json) VALUES (?, ?, ?)'
  );
  const instMan = insertInstr.run(
    'manajerial',
    'Instrumen Supervisi Manajerial & Tata Kelola RKT',
    JSON.stringify(['Perencanaan Berbasis Data (RKT/RKAS)', 'Pengelolaan PTK & Komunitas Belajar', 'Administrasi Sarpras & Keuangan', 'Iklim Keamanan & Layanan Sekolah'])
  );
  const instAka = insertInstr.run(
    'akademik',
    'Instrumen Observasi Pembelajaran Mendalam (Kurikulum Merdeka)',
    JSON.stringify(['Perencanaan & Modul Ajar', 'Aktivasi Kognitif & Diferensiasi', 'Dukungan Afektif & Manajemen Kelas', 'Asesmen Formatif & Umpan Balik'])
  );

  // Managerial Supervisions
  const insertManSup = db.prepare(
    `INSERT INTO managerial_supervisions (school_id, principal_name, supervision_kind, execution_date, aspects_observed, instrument_id, instrument_name, observation_results, score, findings, recommendations, supervisor_notes, is_validated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const ms1 = insertManSup.run(
    schoolIds[4], 'Ahmad Fauzi, S.Pd. (Demo)', 'Supervisi Manajemen Berbasis Sekolah', '2026-10-14',
    'Perencanaan Berbasis Data, Pengelolaan PTK, Administrasi Sarpras',
    Number(instMan.lastInsertRowid), 'Instrumen Supervisi Manajerial & Tata Kelola RKT',
    'Dokumen RKAS tersedia namun belum seluruhnya merujuk akar masalah Rapor Pendidikan; inventaris laboratorium perlu pembaruan.',
    64, 'Pelaporan inventaris sarpras belum diperbarui dan jadwal supervisi internal kepala sekolah belum terdokumentasi.',
    'Lakukan pemutakhiran daftar inventaris dan laksanakan supervisi klinis minimal 2 kali per semester.',
    'Perlu pendampingan intensif pada bulan berjalan.'
  );
  const ms2 = insertManSup.run(
    schoolIds[0], 'Drs. Hendra Wijaya (Demo)', 'Monitoring Pelaksanaan RKT & Komunitas Belajar', '2026-11-03',
    'Pengelolaan Komunitas Belajar, Iklim Keamanan Sekolah',
    Number(instMan.lastInsertRowid), 'Instrumen Supervisi Manajerial & Tata Kelola RKT',
    'RKT terlaksana 90%, komunitas belajar rutin berjalan setiap hari Kamis.',
    90, 'Dokumentasi refleksi pasca-pertemuan komunitas belajar masih tersebar di beberapa guru.',
    'Konsolidasikan notulen refleksi dalam folder dokumen terpadu sekolah.',
    'Sangat baik, dapat dijadikan sekolah pengimbas.'
  );

  // Academic Supervisions
  const insertAkaSup = db.prepare(
    `INSERT INTO academic_supervisions (school_id, principal_name, teacher_name, subject_name, supervision_kind, execution_date, aspects_observed, instrument_id, instrument_name, observation_results, learning_score, strengths, improvement_areas, competency_recommendation, findings, recommendations, is_validated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const as1 = insertAkaSup.run(
    schoolIds[0], 'Drs. Hendra Wijaya (Demo)', 'Rina Marlina, S.Pd. (Demo)', 'Bahasa Indonesia', 'Observasi Pembelajaran Kelas', '2026-11-12',
    'Aktivasi Kognitif, Diferensiasi Konten, Asesmen Formatif',
    Number(instAka.lastInsertRowid), 'Instrumen Observasi Pembelajaran Mendalam (Kurikulum Merdeka)',
    'Guru memfasilitasi diskusi kelompok dengan pertanyaan pemantik yang efektif dan media bacaan beragam.',
    89, 'Pengelolaan kelas kondusif, pertanyaan terbuka mendorong penalaran siswa.',
    'Pengaturan waktu refleksi penutup masih terburu-buru.',
    'Ikuti pelatihan desain asesmen formatif cepat di komunitas belajar.',
    'Waktu refleksi akhir pembelajaran kurang 5 menit dari alokasi modul ajar.',
    'Gunakan pengatur waktu visual agar sesi refleksi siswa berjalan utuh.'
  );
  const as2 = insertAkaSup.run(
    schoolIds[5], 'Dra. Ratna Kusuma, M.M. (Demo)', 'Dedi Kurniawan, S.Pd. (Demo)', 'Matematika', 'Supervisi Pembelajaran Mendalam', '2026-11-19',
    'Perencanaan Modul Ajar, Aktivasi Kognitif, Umpan Balik',
    Number(instAka.lastInsertRowid), 'Instrumen Observasi Pembelajaran Mendalam (Kurikulum Merdeka)',
    'Pembelajaran masih dominan ceramah satu arah dengan latihan soal rutin.',
    66, 'Penguasaan materi matematika sangat baik dan suara jelas.',
    'Aktivasi kognitif siswa dan pemanfaatan konteks masalah nyata masih terbatas.',
    'Pendampingan penyusunan LKPD berbasis masalah kontekstual (PBL).',
    'Minim interaksi diskusi antar siswa dalam pemecahan masalah numerasi.',
    'Terapkan strategi think-pair-share dan soal kontekstual pada pertemuan berikutnya.'
  );

  // Follow Ups
  const insertFollow = db.prepare(
    `INSERT INTO follow_ups (supervision_category, supervision_id, school_id, finding_summary, recommendation_summary, pic_name, target_date, status, completion_notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertFollow.run('manajerial', Number(ms1.lastInsertRowid), schoolIds[4], 'Inventaris sarpras dan jadwal supervisi internal belum mutakhir.', 'Mutakhirkan inventaris dan susun jadwal supervisi internal semester berjalan.', 'Ahmad Fauzi, S.Pd. (Demo)', '2026-12-10', 'Sedang Ditindaklanjuti', 'Daftar inventaris ruang kelas sudah didata 70%.');
  insertFollow.run('manajerial', Number(ms2.lastInsertRowid), schoolIds[0], 'Notulen refleksi komunitas belajar belum terkonsolidasi.', 'Gabungkan notulen refleksi dalam satu folder arsip sekolah.', 'Drs. Hendra Wijaya (Demo)', '2026-11-28', 'Selesai', 'Seluruh notulen semester ganjil telah terarsip rapi.');
  insertFollow.run('akademik', Number(as1.lastInsertRowid), schoolIds[0], 'Sesi refleksi akhir pembelajaran perlu alokasi waktu jelas.', 'Terapkan timer visual pada tahap penutup pembelajaran.', 'Rina Marlina, S.Pd. (Demo)', '2026-12-08', 'Perlu Verifikasi', 'Telah dicoba pada 3 pertemuan terakhir.');
  insertFollow.run('akademik', Number(as2.lastInsertRowid), schoolIds[5], 'Aktivasi kognitif dan diskusi pemecahan masalah numerasi masih minim.', 'Susun LKPD berbasis masalah kontekstual dengan diskusi kelompok.', 'Dedi Kurniawan, S.Pd. (Demo)', '2026-12-12', 'Belum Ditindaklanjuti', '');

  // 12 Priority Programs (Module J)
  const priorityNames = [
    ['Penguatan Literasi', 'Meningkatkan kecakapan membaca pemahaman dan budaya baca di seluruh jenjang.', 'Pembiasaan baca 15 menit, pojok baca aktif, asesmen diagnostik literasi.', 'Skor A.1 minimal kategori Baik di seluruh sekolah binaan.', 78],
    ['Penguatan Numerasi', 'Mengatasi kesenjangan kemampuan bernalar matematis dan pemecahan masalah.', 'Klinik numerasi, penguatan soal kontekstual lintas mata pelajaran.', 'Peningkatan skor A.2 minimal 5 poin dibanding tahun sebelumnya.', 71],
    ['Pembelajaran Mendalam', 'Mendorong pembelajaran yang berkesadaran, bermakna, dan menggembirakan.', 'Lesson study dan observasi pembelajaran mendalam.', 'Minimal 80% guru menerapkan pembelajaran berdiferensiasi.', 74],
    ['Koding dan Kecerdasan Artifisial', 'Memperkenalkan berpikir komputasional dan literasi AI secara bertahap.', 'Ekstrakurikuler/mapel pilihan koding dan etika pemanfaatan AI.', 'Minimal 3 sekolah memiliki proyek siswa berbasis komputasional.', 62],
    ['Penguatan 7 Kebiasaan Anak Indonesia Hebat', 'Membentuk karakter harian peserta didik secara konsisten bersama orang tua.', 'Jurnal kebiasaan bangun pagi, beribadah, berolahraga, makan sehat, gemar belajar, bermasyarakat, tidur cepat.', '100% sekolah mengimplementasikan buku pantau karakter.', 80],
    ['Budaya Sekolah Aman dan Nyaman', 'Mewujudkan lingkungan bebas perundungan, intoleransi, dan kekerasan.', 'Tim Pencegahan dan Penanganan Kekerasan (TPPK) aktif & sosialisasi berkala.', 'Skor D.4 berada pada kategori Baik.', 83],
    ['Digitalisasi Sekolah', 'Mengoptimalkan manajemen dan pembelajaran berbasis platform digital.', 'Penggunaan arsip digital, presensi, dan bahan ajar interaktif.', 'Seluruh sekolah memiliki repositori dokumen terstruktur.', 76],
    ['Penguatan Komunitas Belajar', 'Membangun budaya belajar kolaboratif antar pendidik di sekolah dan gugus.', 'Pertemuan rutin kombel minimal 2 kali per bulan.', '100% sekolah memiliki komunitas belajar aktif dan terdokumentasi.', 85],
    ['Penguatan Branding Sekolah', 'Menonjolkan keunikan, keunggulan, dan inovasi tiap satuan pendidikan.', 'Publikasi profil keunggulan, program unggulan, dan karya sekolah.', 'Setiap sekolah memiliki profil branding yang terpublikasi.', 79],
    ['Sekolah Siaga Kependudukan', 'Mengintegrasikan isu kependudukan, lingkungan, dan perencanaan masa depan.', 'Pojok kependudukan dan integrasi materi dalam IPS/IPA/P5.', 'Minimal 50% sekolah menengah melaksanakan edukasi kependudukan.', 64],
    ['Sekolah Sehat', 'Menerapkan pembiasaan hidup bersih, sehat, gizi seimbang, dan kebugaran.', 'Kampanye sehat jiwa, sehat fisik, sehat bergizi, dan UKS aktif.', 'Seluruh sekolah menjalankan UKS dan kantin sehat.', 81],
    ['Sekolah Ramah Anak', 'Menjamin pemenuhan hak anak, partisipasi siswa, dan keamanan fisik-psikologis.', 'Penataan lingkungan aman, mekanisme pengaduan ramah anak.', 'SK Tim SRA aktif dan sarana aman terpenuhi.', 77],
  ] as const;

  const insertPrio = db.prepare(
    `INSERT INTO priority_programs (name, background, objective, success_indicator, target_desc, target_schools, pic_name, schedule_info, progress_pct, execution_results, evaluation_notes)
     VALUES (?, ?, ?, ?, ?, 'Seluruh Sekolah Binaan', 'Pengawas & Kepala Sekolah', 'Tahun Ajaran 2025/2026', ?, ?, ?)`
  );
  const insertSchoolProg = db.prepare(
    'INSERT INTO school_program_progress (school_id, priority_program_id, program_name, year, progress_pct, status, notes) VALUES (?, ?, ?, 2026, ?, ?, ?)'
  );

  priorityNames.forEach(([name, bg, obj, ind, pct], idx) => {
    const res = insertPrio.run(
      name, bg, obj, ind, 'Implementasi merata pada seluruh sekolah binaan',
      pct, 'Pelaksanaan bertahap berjalan sesuai jadwal semester.', 'Perlu konsistensi dokumentasi dampak di level kelas.'
    );
    const pid = Number(res.lastInsertRowid);
    if (idx < 6) {
      schoolIds.forEach((sid, sIdx) => {
        const val = Math.max(35, Math.min(96, pct + ((sIdx - 2) * 5)));
        insertSchoolProg.run(sid, pid, name, val, val >= 85 ? 'Selesai' : 'Sedang Berlangsung', 'Progres pemantauan tahun 2026 (Simulasi)');
      });
    }
  });

  // School Documents (no fake Google Drive URLs - left empty until user links real Drive folder)
  const insertDoc = db.prepare(
    `INSERT INTO school_documents (school_id, title, category, drive_url, completeness_status, notes, updated_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  schoolIds.forEach((sid, idx) => {
    insertDoc.run(
      sid,
      'Dokumen Kurikulum & RKT/RKAS Tahun 2026',
      'Perencanaan & Kurikulum',
      '',
      idx % 2 === 0 ? 'Lengkap' : 'Belum Lengkap',
      idx % 2 === 0 ? 'Berkas fisik diverifikasi saat supervisi; silakan isi tautan Google Drive resmi sekolah.' : 'Menunggu pengisian tautan folder Google Drive sekolah.',
      '2026-11-20'
    );
  });

  // Good Practices
  const insertGp = db.prepare(
    `INSERT INTO good_practices (school_id, title, category, activity_date, description, objective, impact_results, media_url, publication_status, is_validated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertGp.run(
    schoolIds[0], 'Pojok Baca Terpadu & Jurnal Literasi Pagi', 'Literasi', '2026-10-18',
    'Pembiasaan membaca 15 menit sebelum jam pelajaran pertama disertai ringkasan lisan bergilir.',
    'Meningkatkan minat baca dan pemahaman teks informasi peserta didik.',
    'Skor literasi simulasi meningkat 6,4 poin dan kunjungan perpustakaan naik dua kali lipat.',
    '/src/assets/images/school_library_literacy_1796203805870.jpg', 'Dipublikasikan', 1
  );
  insertGp.run(
    schoolIds[2], 'Koding Kreatif Berbasis Proyek Masalah Lokal', 'Inovasi Pembelajaran', '2026-11-05',
    'Siswa kelas tinggi merancang simulasi pemilahan sampah menggunakan logika blok visual.',
    'Melatih berpikir komputasional dan kepedulian lingkungan.',
    '85% siswa mampu mempresentasikan prototipe alur logika sederhana.',
    '/src/assets/images/school_science_lab_1796203806645.jpg', 'Dipublikasikan', 1
  );
  insertGp.run(
    schoolIds[1], 'Gazebo Baca & Taman Sehat Sekolah Ramah Anak', 'Lingkungan & Karakter', '2026-11-15',
    'Pemanfaatan halaman sekolah menjadi ruang belajar luar ruangan yang teduh dan aman.',
    'Menciptakan iklim sekolah nyaman dan mendukung 7 Kebiasaan Anak Indonesia Hebat.',
    'Tingkat kenyamanan siswa dalam survei internal mencapai kategori sangat baik.',
    '/src/assets/images/school_courtyard_healthy_1796203805526.jpg', 'Menunggu Validasi', 0
  );

  // Achievements
  const insertAch = db.prepare(
    `INSERT INTO achievements (school_id, recipient_category, title, level, organizer, year, recipient_name, documentation_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertAch.run(schoolIds[0], 'Peserta Didik', 'Juara 1 Festival Literasi Siswa Daerah (Simulasi)', 'Kabupaten/Kota', 'Dinas Pendidikan Setempat (Simulasi)', 2026, 'Nadia Putri (Demo)', '/src/assets/images/school_library_literacy_1796203805870.jpg');
  insertAch.run(schoolIds[2], 'Guru', 'Inovator Pembelajaran Digital Terpilih (Simulasi)', 'Provinsi', 'Balai Guru Penggerak (Simulasi)', 2026, 'Rina Marlina, S.Pd. (Demo)', '/src/assets/images/school_science_lab_1796203806645.jpg');
  insertAch.run(schoolIds[3], 'Sekolah', 'Sekolah Adiwiyata & Ramah Anak Terbaik (Simulasi)', 'Kabupaten/Kota', 'Pemerintah Daerah (Simulasi)', 2025, 'SMP Bina Cendekia 01 (Demo)', '/src/assets/images/school_campus_primary_1796203805642.jpg');

  // Announcements
  const insertAnn = db.prepare(
    `INSERT INTO announcements (title, category, publish_date, description, publication_status)
     VALUES (?, ?, ?, ?, 'Dipublikasikan')`
  );
  insertAnn.run('Jadwal Pendampingan Penyusunan RKT Berbasis Rapor Pendidikan 2026', 'Jadwal Kegiatan', '2026-11-25', 'Kepada seluruh kepala sekolah binaan dimohon menyiapkan hasil telaah Rapor Pendidikan serta draf RKT tahun berjalan sebelum kunjungan pendampingan.');
  insertAnn.run('Edaran Pengisian Pemutakhiran Dokumen Kelengkapan Supervisi', 'Surat Edaran', '2026-11-28', 'Sekolah diharapkan menautkan folder dokumen Google Drive masing-masing pada modul Dokumen & Drive agar verifikasi administratif berjalan efektif.');
  insertAnn.run('Lokakarya Komunitas Belajar: Penguatan Numerasi Lintas Mapel', 'Informasi Pelatihan', '2026-12-01', 'Undangan bagi wakil kurikulum dan koordinator komunitas belajar sekolah binaan untuk mengikuti sesi berbagi praktik baik.');

  // Regulations (Verified real national statutes, plus administrator input form)
  const insertReg = db.prepare(
    `INSERT INTO regulations (title, regulation_number, year, regulation_type, issuer, effective_date, description, source_url, is_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  insertReg.run(
    'Undang-Undang tentang Sistem Pendidikan Nasional',
    'UU Nomor 20 Tahun 2003', 2003, 'Undang-Undang', 'Pemerintah Republik Indonesia', '2003-07-08',
    'Landasan hukum penyelenggaraan sistem pendidikan nasional, standar pendidikan, serta penjaminan dan pengawasan mutu pendidikan.',
    'https://peraturan.bpk.go.id/Details/43920/uu-no-20-tahun-2003'
  );
  insertReg.run(
    'Peraturan Pemerintah tentang Standar Nasional Pendidikan',
    'PP Nomor 57 Tahun 2021', 2021, 'Peraturan Pemerintah', 'Pemerintah Republik Indonesia', '2021-03-31',
    'Ketentuan mengenai delapan Standar Nasional Pendidikan (SKL, Isi, Proses, Penilaian, PTK, Sarpras, Pengelolaan, Pembiayaan) dan evaluasi sistem pendidikan.',
    'https://peraturan.bpk.go.id/Details/165024/pp-no-57-tahun-2021'
  );

  // Activity Gallery
  const insertGal = db.prepare(
    `INSERT INTO activity_galleries (school_id, title, media_type, media_url, category, activity_date, description, uploader_name)
     VALUES (?, ?, 'foto', ?, ?, ?, ?, ?)`
  );
  insertGal.run(schoolIds[0], 'Kunjungan Supervisi Awal Semester & Peninjauan Lingkungan Sekolah', '/src/assets/images/school_campus_primary_1796203805642.jpg', 'Supervisi Manajerial', '2026-10-14', 'Peninjauan kondisi sarana kelas dan halaman sekolah bersama kepala sekolah.', 'Pengawas Wilayah Binaan (Demo)');
  insertGal.run(schoolIds[0], 'Observasi Pojok Literasi Perpustakaan Sekolah', '/src/assets/images/school_library_literacy_1796203805870.jpg', 'Program Prioritas', '2026-10-18', 'Dokumentasi pemanfaatan ruang baca siswa selama kegiatan literasi terpadu.', 'Pengawas Wilayah Binaan (Demo)');
  insertGal.run(schoolIds[3], 'Pendampingan Pembelajaran Koding & TIK di Lab Komputer', '/src/assets/images/school_science_lab_1796203806645.jpg', 'Supervisi Akademik', '2026-11-05', 'Observasi pembelajaran praktik komputer dan literasi digital.', 'Pengawas Wilayah Binaan (Demo)');

  // Notifications & Audit Log
  const insertNotif = db.prepare('INSERT INTO notifications (title, message, module_key, is_read) VALUES (?, ?, ?, 0)');
  insertNotif.run('Tindak Lanjut Mendekati Tenggat', 'SMP Swasta Karya Mandiri & SMA Negeri Sentosa 01 memiliki tindak lanjut supervisi dengan tenggat Desember 2026.', 'supervisi_manajerial');
  insertNotif.run('Praktik Baik Menunggu Validasi', '1 publikasi praktik baik baru dari SDN Tunas Karya 02 menunggu validasi pengawas.', 'praktik_baik');

  db.prepare(
    'INSERT INTO audit_logs (user_name, role_code, action, module_key, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)'
  ).run('Sistem', 'pengawas', 'SEED_DEMO_DATA', 'dashboard', 'init', 'Inisialisasi dataset demonstrasi wilayah binaan (bukan data resmi).');
}
