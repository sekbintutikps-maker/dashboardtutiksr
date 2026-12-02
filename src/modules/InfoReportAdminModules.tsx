import React, { useEffect, useState } from 'react';
import {
  Plus,
  FileDown,
  Printer,
  Upload,
  ExternalLink,
  Trash2,
  Shield,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { AuthUser, School } from '../types';
import { apiRequest, uploadFile } from '../utils/api';
import { downloadExcelReport, downloadPdfReport } from '../utils/exportReports';
import { ReportSheetPayload } from '../utils/exportXlsx';
import { formatDateID } from '../utils/qualityMath';
import { ConfirmDialog, LoadingSkeleton, Modal, StatusText } from '../components/UiPrimitives';

// ==========================================
// MODULE O: INFORMASI KEDINASAN
// ==========================================
export function AnnouncementsModule({
  user,
  onToast,
}: {
  user: AuthUser;
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [catFilter, setCatFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Surat Edaran',
    publish_date: new Date().toISOString().slice(0, 10),
    description: '',
    pdf_url: '',
    pdf_filename: '',
    publication_status: 'Dipublikasikan',
  });

  const perms = user.permissions.informasi_kedinasan || { can_view: true, can_create: false, can_delete: false };

  function loadData() {
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/announcements').then((res) => setItems(res.items));
  }

  useEffect(() => {
    loadData();
  }, []);

  const filtered = items.filter((a) => !catFilter || a.category === catFilter);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Pusat Informasi Kedinasan</h2>
          <p className="mt-1 text-xs text-slate-600">Surat edaran, regulasi, jadwal kegiatan, undangan, pelatihan, agenda lomba, dan pengumuman resmi.</p>
        </div>
        <div className="flex gap-2">
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            <option value="">Semua Kategori</option>
            <option value="Surat Edaran">Surat Edaran</option>
            <option value="Regulasi Pendidikan">Regulasi Pendidikan</option>
            <option value="Jadwal Kegiatan">Jadwal Kegiatan</option>
            <option value="Undangan">Undangan</option>
            <option value="Informasi Pelatihan">Informasi Pelatihan</option>
            <option value="Agenda Lomba">Agenda Lomba</option>
            <option value="Pengumuman Dinas">Pengumuman Dinas</option>
          </select>
          {perms.can_create && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" />
              <span>Terbitkan Informasi</span>
            </button>
          )}
        </div>
      </section>

      <div className="space-y-3">
        {filtered.map((ann) => (
          <div key={String(ann.id)} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] text-slate-500">
                {String(ann.category)} · {formatDateID(String(ann.publish_date))} · <StatusText status={String(ann.publication_status)} />
              </p>
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">{String(ann.title)}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{String(ann.description)}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {Boolean(ann.pdf_url) && (
                <a
                  href={String(ann.pdf_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B1F3A] px-3 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-[#EAF0F8]"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>Lihat / Unduh PDF</span>
                </a>
              )}
              {perms.can_delete && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/announcements/${ann.id}`, { method: 'DELETE' });
                    onToast('success', 'Informasi dihapus.');
                    loadData();
                  }}
                  aria-label={`Hapus ${ann.title}`}
                  className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Publikasikan Informasi Kedinasan">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/announcements', { method: 'POST', body: JSON.stringify(form) });
            onToast('success', 'Informasi kedinasan dipublikasikan.');
            setModalOpen(false);
            loadData();
          }}
          className="space-y-3"
        >
          <input required placeholder="Judul informasi *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="Surat Edaran">Surat Edaran</option>
              <option value="Regulasi Pendidikan">Regulasi Pendidikan</option>
              <option value="Jadwal Kegiatan">Jadwal Kegiatan</option>
              <option value="Undangan">Undangan</option>
              <option value="Informasi Pelatihan">Informasi Pelatihan</option>
              <option value="Agenda Lomba">Agenda Lomba</option>
              <option value="Pengumuman Dinas">Pengumuman Dinas</option>
            </select>
            <input type="date" value={form.publish_date} onChange={(e) => setForm({ ...form, publish_date: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <textarea required rows={3} placeholder="Isi ringkasan informasi *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700">
            <Upload className="h-3.5 w-3.5" />
            <span>{form.pdf_filename ? `PDF: ${form.pdf_filename}` : 'Unggah Dokumen PDF'}</span>
            <input type="file" accept=".pdf" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const up = await uploadFile(f); setForm({ ...form, pdf_url: up.url, pdf_filename: up.filename }); } }} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Publikasikan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==========================================
// MODULE R: REGULASI PENDIDIKAN
// ==========================================
export function RegulationsModule({
  user,
  onToast,
}: {
  user: AuthUser;
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    regulation_number: '',
    year: 2026,
    regulation_type: 'Permendikdasmen / Permendikbudristek',
    issuer: 'Kementerian Pendidikan',
    effective_date: new Date().toISOString().slice(0, 10),
    description: '',
    source_url: '',
  });

  const perms = user.permissions.regulasi || { can_view: true, can_create: false, can_delete: false };

  function loadData() {
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/regulations').then((res) => setItems(res.items));
  }

  useEffect(() => {
    loadData();
  }, []);

  const filtered = items.filter((r) => {
    if (yearFilter && String(r.year) !== yearFilter) return false;
    if (search && !`${r.title} ${r.regulation_number} ${r.issuer}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Regulasi & Peraturan Pendidikan</h2>
          <p className="mt-1 text-xs text-slate-600">
            Kumpulan perundang-undangan pendidikan terverifikasi. Administrator dapat menambahkan regulasi baru melalui formulir terstruktur.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input placeholder="Cari nomor atau judul regulasi..." value={search} onChange={(e) => setSearch(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input placeholder="Tahun" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
          {perms.can_create && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Regulasi</span>
            </button>
          )}
        </div>
      </section>

      <div className="space-y-3">
        {filtered.map((r) => (
          <div key={String(r.id)} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] text-slate-500">
                <strong className="font-mono-num text-[#0B1F3A]">{String(r.regulation_number)}</strong> · {String(r.regulation_type)} · {String(r.issuer)} · Berlaku {formatDateID(String(r.effective_date))}
              </p>
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">{String(r.title)}</h3>
              <p className="text-xs text-slate-600">{String(r.description)}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {Boolean(r.source_url) && (
                <a
                  href={String(r.source_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50"
                >
                  <span>Sumber Resmi</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {perms.can_delete && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/regulations/${r.id}`, { method: 'DELETE' });
                    onToast('success', 'Regulasi dihapus.');
                    loadData();
                  }}
                  className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Regulasi Pendidikan">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/regulations', { method: 'POST', body: JSON.stringify(form) });
            onToast('success', 'Regulasi berhasil ditambahkan.');
            setModalOpen(false);
            loadData();
          }}
          className="space-y-3"
        >
          <input required placeholder="Judul regulasi *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Nomor regulasi *" value={form.regulation_number} onChange={(e) => setForm({ ...form, regulation_number: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input type="number" required value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input placeholder="Jenis regulasi" value={form.regulation_type} onChange={(e) => setForm({ ...form, regulation_type: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input required placeholder="Instansi penerbit *" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Deskripsi ringkas" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input placeholder="Tautan sumber resmi (https://...)" value={form.source_url} onChange={(e) => setForm({ ...form, source_url: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==========================================
// MODULE P: LAPORAN & CETAK DATA
// ==========================================
const REPORT_TYPES = [
  { key: 'rekap_sekolah', label: '1. Rekapitulasi Data Sekolah Binaan' },
  { key: 'mutu_snp', label: '2. Laporan Pemetaan Mutu 8 SNP' },
  { key: 'rapor_pendidikan', label: '3. Laporan Pemetaan Rapor Pendidikan' },
  { key: 'supervisi_program', label: '4. Laporan Supervisi Program Sekolah' },
  { key: 'supervisi_pembelajaran', label: '5. Laporan Supervisi Pembelajaran' },
  { key: 'tindak_lanjut', label: '6. Laporan Tindak Lanjut Supervisi' },
  { key: 'program_kerja', label: '7. Laporan Program Kerja Pengawas' },
  { key: 'program_prioritas', label: '8. Laporan Program Prioritas' },
  { key: 'perkembangan_mutu', label: '9. Laporan Perkembangan Mutu Sekolah' },
];

export function ReportsModule({ schools }: { schools: School[] }) {
  const [type, setType] = useState('rekap_sekolah');
  const [year, setYear] = useState(2026);
  const [schoolId, setSchoolId] = useState(0);
  const [period, setPeriod] = useState('Semester Ganjil 2026');
  const [report, setReport] = useState<(ReportSheetPayload & { isDemoData?: boolean }) | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({ type, year: String(year), schoolId: String(schoolId), period });
    apiRequest<ReportSheetPayload & { isDemoData?: boolean }>(`/api/reports/generate?${qs.toString()}`)
      .then((res) => setReport(res))
      .finally(() => setLoading(false));
  }, [type, year, schoolId, period]);

  return (
    <div className="space-y-5">
      <section className="no-print rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Laporan Otomatis & Ekspor Data</h2>
            <p className="mt-1 text-xs text-slate-600">
              Seluruh 9 jenis laporan diambil langsung dari data tersimpan dan mengikuti filter periode, tahun, serta sekolah.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!report}
              onClick={() => report && downloadPdfReport(report, `laporan_${type}_${year}`)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163560] disabled:opacity-50"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>Unduh PDF</span>
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => report && downloadExcelReport(report, `laporan_${type}_${year}`)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A913] px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-[#D99B00] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Unduh Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak Langsung</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="text-[11px] font-medium text-slate-600">
            Jenis Laporan
            <select value={type} onChange={(e) => setType(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1F3A]">
              {REPORT_TYPES.map((rt) => <option key={rt.key} value={rt.key}>{rt.label}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Sekolah
            <select value={schoolId} onChange={(e) => setSchoolId(Number(e.target.value))} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1F3A]">
              <option value={0}>Semua Sekolah Binaan</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Tahun
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1F3A]">
              <option value={2026}>2026</option>
              <option value={2025}>2025</option>
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Periode Laporan
            <input value={period} onChange={(e) => setPeriod(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B1F3A]" />
          </label>
        </div>
      </section>

      {loading || !report ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6" data-testid="report-preview">
          <div className="border-b-2 border-[#0B1F3A] pb-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{report.institutionName}</p>
            <h3 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">{report.title}</h3>
            <p className="mt-1 text-xs text-slate-600">
              Periode: <strong>{report.period}</strong> · Sekolah: <strong>{report.schoolName}</strong> · Tanggal Pembuatan: <span className="font-mono-num">{formatDateID(report.generatedAt)}</span>
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200">
              <thead className="bg-[#0B1F3A] text-[#FACC15]">
                <tr>
                  {report.columns.map((c) => <th key={c} className="px-3 py-2.5 font-semibold">{c}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.rows.length === 0 ? (
                  <tr>
                    <td colSpan={report.columns.length} className="px-4 py-6 text-center text-slate-500">
                      Tidak ada baris data yang cocok dengan filter ini.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((row, idx) => (
                    <tr key={idx} className={idx % 2 === 1 ? 'bg-[#F5F7FB]/60' : ''}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 font-mono-num text-slate-700">{String(cell)}</td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#F5F7FB] rounded-lg p-4">
            <div>
              <p className="font-bold text-[#0B1F3A]">Kesimpulan</p>
              <p className="mt-1 text-slate-700">{report.conclusion}</p>
            </div>
            <div>
              <p className="font-bold text-[#0B1F3A]">Rekomendasi</p>
              <p className="mt-1 text-slate-700">{report.recommendation}</p>
            </div>
          </div>

          <div className="flex justify-end pt-4 text-xs text-slate-700">
            <div className="text-center w-56">
              <p>Wilayah Binaan, {formatDateID(report.generatedAt)}</p>
              <p className="mt-1 font-semibold">Pengawas Sekolah Pembina,</p>
              <div className="h-16" />
              <p className="border-t border-slate-400 pt-1">(___________________________)</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

// ==========================================
// MODULE S: MANAJEMEN PENGGUNA, HAK AKSES, PENGATURAN & AUDIT LOG
// ==========================================
export function UsersAndSystemModule({
  user,
  schools,
  onSettingsUpdated,
  onToast,
}: {
  user: AuthUser;
  schools: School[];
  onSettingsUpdated: () => void;
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [tab, setTab] = useState<'users' | 'permissions' | 'settings' | 'audit'>('users');
  const [usersList, setUsersList] = useState<Array<Record<string, unknown>>>([]);
  const [permissions, setPermissions] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [settings, setSettings] = useState({
    demoMode: true,
    institutionName: '',
    scaleThresholds: { baikMin: 85, cukupMin: 70, perluPenguatanMin: 55 },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    nip: '',
    role_code: 'kepala_sekolah',
    school_id: schools[0]?.id || '',
    password: '',
  });

  function loadAll() {
    Promise.all([
      apiRequest<{ users: Array<Record<string, unknown>>; permissions: Array<Record<string, unknown>>; auditLogs: Array<Record<string, unknown>> }>('/api/users'),
      apiRequest<typeof settings>('/api/settings'),
    ]).then(([uRes, sRes]) => {
      setUsersList(uRes.users);
      setPermissions(uRes.permissions);
      setAuditLogs(uRes.auditLogs);
      setSettings(sRes);
    });
  }

  useEffect(() => {
    loadAll();
  }, []);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Manajemen Pengguna, Hak Akses & Konfigurasi</h2>
          <p className="mt-1 text-xs text-slate-600">
            Kelola akun pengguna, pembatasan sekolah, matriks izin per modul, skala kategori mutu, status data demonstrasi, dan audit log.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { key: 'users', label: 'Pengguna' },
              { key: 'permissions', label: 'Matriks RBAC' },
              { key: 'settings', label: 'Konfigurasi & Demo' },
              { key: 'audit', label: 'Audit Log' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key as typeof tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  tab === t.key ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === 'users' && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Pengguna</span>
            </button>
          )}
        </div>
      </section>

      {tab === 'users' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3">Nama & NIP</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Sekolah Terkait</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => (
                  <tr key={String(u.id)}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0B1F3A]">{String(u.name)}</p>
                      <p className="font-mono-num text-[11px] text-slate-500">{String(u.nip || '-')}</p>
                    </td>
                    <td className="px-4 py-3">{String(u.email)}</td>
                    <td className="px-4 py-3">{String(u.role_name)}</td>
                    <td className="px-4 py-3">{String(u.school_name || 'Seluruh Wilayah Binaan')}</td>
                    <td className="px-4 py-3">
                      <StatusText status={Number(u.is_active) === 1 ? 'Aktif' : 'Nonaktif'} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      {Number(u.id) !== user.id && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/users/${u.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ ...u, is_active: Number(u.is_active) === 1 ? 0 : 1 }),
                              });
                              onToast('success', 'Status akun diperbarui.');
                              loadAll();
                            }}
                            className="rounded border border-slate-300 px-2.5 py-1 text-[11px] text-slate-700"
                          >
                            {Number(u.is_active) === 1 ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/users/${u.id}`, { method: 'DELETE' });
                              onToast('success', 'Pengguna dihapus.');
                              loadAll();
                            }}
                            className="rounded border border-rose-200 p-1.5 text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'permissions' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2 text-xs text-slate-600">
            <Shield className="h-4 w-4 text-[#9A6B00]" />
            <span>Perubahan matriks izin langsung berlaku pada validasi endpoint API server.</span>
          </div>
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5">Peran</th>
                  <th className="px-4 py-2.5">Modul</th>
                  <th className="px-3 py-2.5 text-center">Lihat</th>
                  <th className="px-3 py-2.5 text-center">Tambah</th>
                  <th className="px-3 py-2.5 text-center">Edit</th>
                  <th className="px-3 py-2.5 text-center">Hapus</th>
                  <th className="px-3 py-2.5 text-center">Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permissions.map((p) => (
                  <tr key={`${p.role_code}-${p.module_key}`}>
                    <td className="px-4 py-2 font-semibold text-[#0B1F3A]">{String(p.role_code)}</td>
                    <td className="px-4 py-2 font-mono-num">{String(p.module_key)}</td>
                    {(['can_view', 'can_create', 'can_edit', 'can_delete', 'can_validate'] as const).map((field) => (
                      <td key={field} className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={Number(p[field]) === 1}
                          onChange={async (e) => {
                            await apiRequest('/api/permissions', {
                              method: 'PUT',
                              body: JSON.stringify({ ...p, [field]: e.target.checked }),
                            });
                            loadAll();
                            onToast('success', 'Izin modul diperbarui.');
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
              onToast('success', 'Konfigurasi aplikasi disimpan.');
              onSettingsUpdated();
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-[#0B1F3A]">Konfigurasi Instansi & Skala Kategori Mutu</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Instansi Pengawasan</label>
              <input value={settings.institutionName} onChange={(e) => setSettings({ ...settings, institutionName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Batas Minimal Baik</label>
                <input type="number" value={settings.scaleThresholds.baikMin} onChange={(e) => setSettings({ ...settings, scaleThresholds: { ...settings.scaleThresholds, baikMin: Number(e.target.value) } })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Batas Minimal Cukup</label>
                <input type="number" value={settings.scaleThresholds.cukupMin} onChange={(e) => setSettings({ ...settings, scaleThresholds: { ...settings.scaleThresholds, cukupMin: Number(e.target.value) } })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Batas Perlu Penguatan</label>
                <input type="number" value={settings.scaleThresholds.perluPenguatanMin} onChange={(e) => setSettings({ ...settings, scaleThresholds: { ...settings.scaleThresholds, perluPenguatanMin: Number(e.target.value) } })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
              </div>
            </div>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Konfigurasi</button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0B1F3A]">Pengelolaan Data Demonstrasi</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Status saat ini: <strong>{settings.demoMode ? 'Mode Demonstrasi Aktif (Bukan Data Resmi)' : 'Mode Produksi'}</strong>. Sebelum penggunaan resmi di wilayah binaan, hapus dataset demonstrasi agar hanya data sekolah nyata yang tersimpan.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setConfirmClearDemo(true)}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Hapus Data Demonstrasi (Transisi Produksi)
              </button>
              {!settings.demoMode && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest('/api/settings/reseed-demo', { method: 'POST' });
                    onToast('info', 'Dataset demonstrasi diaktifkan kembali.');
                    loadAll();
                    onSettingsUpdated();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-[#0B1F3A]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Muat Ulang Data Demo</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5">Waktu</th>
                  <th className="px-4 py-2.5">Pengguna</th>
                  <th className="px-4 py-2.5">Aksi</th>
                  <th className="px-4 py-2.5">Modul</th>
                  <th className="px-4 py-2.5">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((l) => (
                  <tr key={String(l.id)}>
                    <td className="px-4 py-2 font-mono-num whitespace-nowrap">{formatDateID(String(l.created_at))}</td>
                    <td className="px-4 py-2 font-medium text-[#0B1F3A]">{String(l.user_name)} ({String(l.role_code || '-')})</td>
                    <td className="px-4 py-2 font-mono-num">{String(l.action)}</td>
                    <td className="px-4 py-2">{String(l.module_key)}</td>
                    <td className="px-4 py-2 text-slate-600">{String(l.details)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Akun Pengguna Baru">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(form) });
              onToast('success', 'Pengguna baru ditambahkan.');
              setModalOpen(false);
              loadAll();
            } catch (err) {
              onToast('error', err instanceof Error ? err.message : 'Gagal menambah pengguna.');
            }
          }}
          className="space-y-3"
        >
          <input required placeholder="Nama lengkap *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input required type="email" placeholder="Alamat email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input placeholder="NIP" value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.role_code} onChange={(e) => setForm({ ...form, role_code: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="pengawas">Pengawas Sekolah (Admin)</option>
              <option value="kepala_sekolah">Kepala Sekolah</option>
              <option value="guru">Guru / Tenaga Pendidik</option>
              <option value="dinas">Dinas Pendidikan</option>
            </select>
            <select value={form.school_id} onChange={(e) => setForm({ ...form, school_id: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="">Seluruh Sekolah</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <input required type="password" minLength={8} placeholder="Kata sandi awal (min. 8 karakter) *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Buat Akun</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmClearDemo}
        onCancel={() => setConfirmClearDemo(false)}
        onConfirm={async () => {
          await apiRequest('/api/settings/clear-demo', { method: 'POST' });
          setConfirmClearDemo(false);
          onToast('success', 'Seluruh data demonstrasi telah dihapus. Sistem siap untuk data produksi.');
          loadAll();
          onSettingsUpdated();
        }}
        title="Hapus Seluruh Data Demonstrasi?"
        message="Tindakan ini akan menghapus sekolah simulasi dan penilaian demonstrasi serta menonaktifkan login demo. Data yang Anda input manual tetap aman."
        confirmLabel="Ya, Bersihkan Data Demo"
      />
    </div>
  );
}
