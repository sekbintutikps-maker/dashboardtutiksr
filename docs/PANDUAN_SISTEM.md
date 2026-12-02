# Panduan Instalasi, Konfigurasi, dan Penggunaan
**DASHBOARD MANAJEMEN MUTU DAN SUPERVISI SEKOLAH BINA**

## 1. Arsitektur & Teknologi
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Leaflet (OpenStreetMap), jsPDF & autoTable, generator OOXML `.xlsx` mandiri.
- **Backend**: Express.js (`server.ts`, `server/routes.ts`, `server/auth.ts`, `server/db.ts`).
- **Basis Data**: SQLite bawaan Node 22 (`node:sqlite` dengan `PRAGMA foreign_keys = ON` dan WAL mode) menggunakan skema relasional di `db/migrations/001_initial_schema.sql` (33 tabel termasuk 30 tabel inti, sesi, pengaturan, dan riwayat sekolah).

## 2. Instalasi & Konfigurasi Environment
1. Salin `.env.example` menjadi `.env` jika diperlukan konfigurasi lokal.
2. Variabel environment:
   - `ADMIN_PASSCODE` (opsional): Kode sandi administrator produksi di sisi server. Jika dikosongkan pada pratinjau awal, administrator dapat mengatur kata sandi melalui tombol **Atur Sandi Admin** di layar masuk.
   - `SESSION_SECRET` (opsional): Kunci penandatangan token sesi HMAC-SHA256 (memiliki fallback acak memori per proses server).
3. Jalankan aplikasi:
   - Pengembangan: `npm run dev` (berjalan di `http://localhost:3000`)
   - Build produksi: `npm run build` lalu `npm start`

## 3. Akun Demonstrasi Berdasarkan Peran
Saat **Mode Demonstrasi** aktif (`DATA DEMONSTRASI — BUKAN DATA RESMI`), layar login menyediakan akses cepat untuk keempat peran berikut:
1. **Administrator / Pengawas Sekolah** (`pengawas.demo@sekolahbina.id`) — Akses penuh seluruh modul, validasi data, konfigurasi 6 strategi & skala mutu, manajemen pengguna, dan pembersihan data demo.
2. **Kepala Sekolah** (`kepsek.demo@sekolahbina.id`) — Mengelola profil sekolahnya, pemetaan mutu sekolahnya, dokumen/Drive, praktik baik, prestasi, dan tindak lanjut supervisi.
3. **Guru / Tenaga Pendidik** (`guru.demo@sekolahbina.id`) — Mengakses data pembelajaran, mengunggah dokumen pendukung, berbagi praktik baik, prestasi, galeri, serta memperbarui tindak lanjut akademik.
4. **Dinas Pendidikan** (`dinas.demo@sekolahbina.id`) — Akses lihat agregat dashboard, pemetaan mutu, progres, serta ekspor laporan tanpa hak ubah data.

## 4. Transisi dari Data Demonstrasi ke Produksi
1. Masuk sebagai **Administrator / Pengawas Sekolah**.
2. Buka modul **Manajemen Pengguna** -> tab **Konfigurasi & Demo**.
3. Klik **Hapus Data Demonstrasi (Transisi Produksi)** untuk menghapus seluruh sekolah simulasi dan menonaktifkan login demo.
4. Gunakan menu **Atur Sandi Admin** atau **Tambah Pengguna** untuk menetapkan kata sandi terenkripsi (`scrypt`) bagi seluruh akun nyata.

## 5. Daftar Endpoint API Utama
- `GET /api/auth/status`, `POST /api/auth/setup-admin`, `POST /api/auth/login`, `POST /api/auth/demo-login`, `POST /api/auth/logout`
- `GET /api/dashboard` (statistik & grafik terfilter tahun, sekolah, status, jenjang)
- `GET/POST/PUT/DELETE /api/schools`, `GET /api/schools/:id` (detail 10 tab)
- `GET/POST /api/snp`, `PUT /api/snp/assessments/:id/validate`
- `GET/POST /api/rapor`
- `GET/POST/PUT/DELETE /api/work-programs`, `POST /api/mentoring/cycles`, `PUT /api/settings/mentoring-strategies`
- `GET/POST /api/supervisions/managerial`, `GET/POST /api/supervisions/academic`, `GET/POST/PUT /api/follow-ups`
- `GET /api/progress` (rumus progres komposit 5 dimensi)
- `GET/POST/PUT/DELETE /api/priority-programs`
- `GET/POST/PUT/DELETE /api/documents` (validasi format Google Drive)
- `GET/PUT /api/branding`, `GET/POST/DELETE /api/good-practices`, `GET/POST/DELETE /api/achievements`
- `GET/POST/DELETE /api/announcements`, `GET/POST/DELETE /api/regulations`, `GET/POST/DELETE /api/galleries`
- `GET /api/reports/generate` (9 jenis laporan)
- `GET/POST/PUT/DELETE /api/users`, `PUT /api/permissions`, `GET/PUT /api/settings`, `POST /api/upload`

## 6. Catatan Integrasi Eksternal Opsional
- **Google Drive**: Modul K menggunakan sistem tautan Google Drive tervalidasi yang dimasukkan pengguna (`https://drive.google.com/...` atau `https://docs.google.com/...`). Sinkronisasi OAuth Google Drive otomatis tidak diaktifkan tanpa kredensial Google Cloud OAuth.
- **Peta Geografis**: Menggunakan Leaflet dan tile OpenStreetMap publik.
