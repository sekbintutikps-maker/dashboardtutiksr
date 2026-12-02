import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  ExternalLink,
  Archive,
  Trash2,
  CheckCircle2,
  Share2,
  Upload,
  Trophy,
  Pencil,
} from 'lucide-react';
import { AuthUser, School } from '../types';
import { apiRequest, uploadFile } from '../utils/api';
import { formatDateID, isSafeHttpUrl } from '../utils/qualityMath';
import { ConfirmDialog, ImageWithFallback, LoadingSkeleton, Modal, StatusText } from '../components/UiPrimitives';

// ==========================================
// MODULE J: PROGRAM PRIORITAS WILAYAH BINAAN
// ==========================================
export function PriorityProgramsModule({
  user,
  onToast,
}: {
  user: AuthUser;
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [programs, setPrograms] = useState<Array<Record<string, unknown>>>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState({
    name: '',
    background: '',
    objective: '',
    success_indicator: '',
    target_desc: '',
    target_schools: 'Seluruh Sekolah Binaan',
    pic_name: 'Pengawas & Kepala Sekolah',
    schedule_info: 'Tahun Ajaran 2025/2026',
    progress_pct: 50,
    execution_results: '',
    evaluation_notes: '',
    is_archived: 0,
  });

  const perms = user.permissions.program_prioritas || { can_view: true, can_create: false, can_edit: false, can_delete: false };

  function loadData() {
    setLoading(true);
    apiRequest<{ programs: Array<Record<string, unknown>> }>(`/api/priority-programs?archived=${showArchived ? '1' : '0'}`)
      .then((res) => setPrograms(res.programs))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
  }, [showArchived]);

  if (loading && !programs.length) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Program Prioritas Wilayah Binaan</h2>
          <p className="mt-1 text-xs text-slate-600">
            Pengelolaan 12 program prioritas pendidikan beserta indikator keberhasilan, target, progres, hasil pelaksanaan, dan evaluasi.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A]"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{showArchived ? 'Sembunyikan Arsip' : 'Tampilkan Arsip'}</span>
          </button>
          {perms.can_create && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({
                  name: '', background: '', objective: '', success_indicator: '', target_desc: '',
                  target_schools: 'Seluruh Sekolah Binaan', pic_name: user.name, schedule_info: '2026',
                  progress_pct: 0, execution_results: '', evaluation_notes: '', is_archived: 0,
                });
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Program</span>
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {programs.map((p) => (
          <div key={String(p.id)} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">{String(p.name)}</h3>
                <span className="font-mono-num text-xs font-bold text-[#9A6B00] shrink-0">{Number(p.progress_pct)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-[#E5A913]" style={{ width: `${Number(p.progress_pct)}%` }} />
              </div>
              <p className="text-xs text-slate-600">{String(p.background)}</p>
              <div className="text-[11px] text-slate-500 space-y-1 border-t border-slate-100 pt-2">
                <p><strong>Tujuan:</strong> {String(p.objective)}</p>
                <p><strong>Indikator:</strong> {String(p.success_indicator)}</p>
                <p><strong>Sasaran:</strong> {String(p.target_schools)} · <strong>PIC:</strong> {String(p.pic_name)}</p>
                <p><strong>Evaluasi:</strong> {String(p.evaluation_notes || '-')}</p>
              </div>
            </div>
            {(perms.can_edit || perms.can_delete) && (
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
                {perms.can_edit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(p);
                      setForm({
                        name: String(p.name),
                        background: String(p.background || ''),
                        objective: String(p.objective || ''),
                        success_indicator: String(p.success_indicator || ''),
                        target_desc: String(p.target_desc || ''),
                        target_schools: String(p.target_schools || ''),
                        pic_name: String(p.pic_name || ''),
                        schedule_info: String(p.schedule_info || ''),
                        progress_pct: Number(p.progress_pct || 0),
                        execution_results: String(p.execution_results || ''),
                        evaluation_notes: String(p.evaluation_notes || ''),
                        is_archived: Number(p.is_archived || 0),
                      });
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                )}
                {perms.can_delete && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/priority-programs/${p.id}`, { method: 'DELETE' });
                      onToast('success', 'Program prioritas dihapus.');
                      loadData();
                    }}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3 w-3" /> Hapus
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Program Prioritas' : 'Tambah Program Prioritas'}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (editing) {
              await apiRequest(`/api/priority-programs/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
              onToast('success', 'Program prioritas diperbarui.');
            } else {
              await apiRequest('/api/priority-programs', { method: 'POST', body: JSON.stringify(form) });
              onToast('success', 'Program prioritas ditambahkan.');
            }
            setModalOpen(false);
            loadData();
          }}
          className="space-y-3"
        >
          <input required placeholder="Nama program prioritas *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Latar belakang" value={form.background} onChange={(e) => setForm({ ...form, background: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Tujuan" value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input placeholder="Indikator keberhasilan" value={form.success_indicator} onChange={(e) => setForm({ ...form, success_indicator: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Penanggung jawab" value={form.pic_name} onChange={(e) => setForm({ ...form, pic_name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input type="number" min={0} max={100} placeholder="Progres (%)" value={form.progress_pct} onChange={(e) => setForm({ ...form, progress_pct: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <textarea rows={2} placeholder="Hasil pelaksanaan & evaluasi" value={form.evaluation_notes} onChange={(e) => setForm({ ...form, evaluation_notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          {editing && (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={form.is_archived === 1} onChange={(e) => setForm({ ...form, is_archived: e.target.checked ? 1 : 0 })} />
              Arsipkan program ini
            </label>
          )}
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
// MODULE K: GOOGLE DRIVE & DOKUMEN SEKOLAH
// ==========================================
export function DocumentsDriveModule({
  user,
  schools,
  onToast,
}: {
  user: AuthUser;
  schools: School[];
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [form, setForm] = useState({
    school_id: user.school_id || schools[0]?.id || 1,
    title: '',
    category: 'Perencanaan & Kurikulum',
    drive_url: '',
    completeness_status: 'Lengkap',
    notes: '',
    updated_date: new Date().toISOString().slice(0, 10),
  });

  const perms = user.permissions.dokumen_drive || { can_view: true, can_create: false, can_delete: false };

  function loadData() {
    setLoading(true);
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/documents')
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
  }, []);

  if (loading && !items.length) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Google Drive & Kelengkapan Dokumen Sekolah</h2>
          <p className="mt-1 text-xs text-slate-600">
            Pengelolaan tautan folder Google Drive resmi yang dimasukkan pengguna (divalidasi format https://drive.google.com atau docs.google.com). Tidak ada tautan palsu atau klaim sinkronisasi otomatis.
          </p>
        </div>
        {perms.can_create && (
          <button
            type="button"
            onClick={() => {
              setErrMsg('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah / Tautkan Drive</span>
          </button>
        )}
      </section>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3">Sekolah</th>
                <th className="px-4 py-3">Judul & Kategori Dokumen</th>
                <th className="px-4 py-3">Diperbarui</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3 text-right">Folder Drive / Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((d) => {
                const url = String(d.drive_url || '');
                const hasValidUrl = url.startsWith('https://drive.google.com') || url.startsWith('https://docs.google.com');
                return (
                  <tr key={String(d.id)}>
                    <td className="px-4 py-3 font-semibold text-[#0B1F3A]">{String(d.school_name)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#0B1F3A]">{String(d.title)}</p>
                      <p className="text-[11px] text-slate-500">{String(d.category)}</p>
                    </td>
                    <td className="px-4 py-3 font-mono-num">{formatDateID(String(d.updated_date))}</td>
                    <td className="px-4 py-3"><StatusText status={String(d.completeness_status)} /></td>
                    <td className="px-4 py-3 max-w-xs text-slate-600">{String(d.notes || '-')}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {hasValidUrl ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#EAF0F8] px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-[#FACC15] transition-colors"
                          >
                            <span>Buka Drive</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400">Belum ditautkan</span>
                        )}
                        {perms.can_delete && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/documents/${d.id}`, { method: 'DELETE' });
                              onToast('success', 'Catatan dokumen dihapus.');
                              loadData();
                            }}
                            aria-label={`Hapus ${d.title}`}
                            className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Dokumen & Tautan Google Drive">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErrMsg('');
            try {
              await apiRequest('/api/documents', { method: 'POST', body: JSON.stringify(form) });
              onToast('success', 'Dokumen dan tautan Drive tersimpan.');
              setModalOpen(false);
              loadData();
            } catch (err) {
              setErrMsg(err instanceof Error ? err.message : 'Gagal menyimpan dokumen.');
            }
          }}
          className="space-y-3"
        >
          {errMsg && <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-800">{errMsg}</div>}
          <select value={form.school_id} onChange={(e) => setForm({ ...form, school_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input required placeholder="Judul dokumen *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="Perencanaan & Kurikulum">Perencanaan & Kurikulum</option>
              <option value="Supervisi & Penilaian">Supervisi & Penilaian</option>
              <option value="Kesiswaan & PTK">Kesiswaan & PTK</option>
              <option value="Sarpras & Pembiayaan">Sarpras & Pembiayaan</option>
            </select>
            <select value={form.completeness_status} onChange={(e) => setForm({ ...form, completeness_status: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="Lengkap">Lengkap</option>
              <option value="Belum Lengkap">Belum Lengkap</option>
            </select>
          </div>
          <input placeholder="Tautan Google Drive (https://drive.google.com/...)" value={form.drive_url} onChange={(e) => setForm({ ...form, drive_url: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Keterangan kelengkapan dokumen" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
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
// MODULE L: BRANDING SEKOLAH
// ==========================================
export function BrandingModule({
  onOpenSchool,
}: {
  onOpenSchool: (schoolId: number) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');

  useEffect(() => {
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/branding').then((res) => setItems(res.items));
  }, []);

  const filtered = items.filter((i) => {
    if (level && i.level !== level) return false;
    if (search) {
      const hay = `${i.name} ${i.slogan} ${i.flagship_programs}`.toLowerCase();
      if (!hay.includes(search.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Branding & Profil Keunggulan Sekolah</h2>
          <p className="mt-1 text-xs text-slate-600">Galeri slogan, program unggulan, inovasi, dan karakteristik setiap sekolah binaan.</p>
        </div>
        <div className="flex gap-2.5">
          <input
            type="text"
            placeholder="Cari keunggulan sekolah..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            <option value="">Semua Jenjang</option>
            <option value="SD">SD</option>
            <option value="SMP">SMP</option>
            <option value="SMA">SMA</option>
          </select>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((b) => (
          <button
            key={String(b.id)}
            type="button"
            onClick={() => onOpenSchool(Number(b.id))}
            className="group rounded-xl border border-slate-200 bg-white overflow-hidden text-left hover:border-[#D99B00] transition-colors flex flex-col"
          >
            <div className="relative h-44 w-full overflow-hidden">
              <ImageWithFallback src={String(b.photo_url || '')} alt={String(b.name)} className="h-full w-full object-cover" />
            </div>
            <div className="p-5 space-y-2 flex-1">
              <p className="text-[11px] text-slate-500">{String(b.level)} · {String(b.status)} · Akreditasi {String(b.accreditation)}</p>
              <h3 className="font-display text-base font-bold text-[#0B1F3A] group-hover:text-[#9A6B00]">{String(b.name)}</h3>
              <p className="text-xs italic text-[#9A6B00]">“{String(b.slogan || 'Sekolah Berdaya Mutu')}”</p>
              <p className="text-xs text-slate-600"><strong>Program Unggulan:</strong> {String(b.flagship_programs || '-')}</p>
              <p className="text-xs text-slate-600 line-clamp-2"><strong>Inovasi:</strong> {String(b.innovation_summary || '-')}</p>
              <p className="pt-2 text-[11px] font-semibold text-[#0B1F3A]">
                {Number(b.achievement_count || 0)} Prestasi Tercatat
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// MODULE M: PRAKTIK BAIK SEKOLAH
// ==========================================
export function GoodPracticesModule({
  user,
  schools,
  onToast,
}: {
  user: AuthUser;
  schools: School[];
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [detailItem, setDetailItem] = useState<Record<string, unknown> | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    school_id: user.school_id || schools[0]?.id || 1,
    title: '',
    category: 'Literasi',
    activity_date: new Date().toISOString().slice(0, 10),
    description: '',
    objective: '',
    impact_results: '',
    media_url: '',
  });

  const perms = user.permissions.praktik_baik || { can_view: true, can_create: false, can_validate: false };

  function loadData() {
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/good-practices').then((res) => setItems(res.items));
  }

  useEffect(() => {
    loadData();
  }, []);

  const filtered = items.filter((g) => {
    if (category && g.category !== category) return false;
    if (search && !`${g.title} ${g.school_name} ${g.description}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Praktik Baik & Inovasi Sekolah</h2>
          <p className="mt-1 text-xs text-slate-600">Dokumentasi inspirasi inovasi pembelajaran, literasi, numerasi, dan manajemen sekolah.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input placeholder="Cari praktik baik..." value={search} onChange={(e) => setSearch(e.target.value)} className="rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            <option value="">Semua Kategori</option>
            <option value="Literasi">Literasi</option>
            <option value="Inovasi Pembelajaran">Inovasi Pembelajaran</option>
            <option value="Lingkungan & Karakter">Lingkungan & Karakter</option>
          </select>
          {perms.can_create && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" />
              <span>Bagikan Praktik Baik</span>
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((g) => (
          <div key={String(g.id)} className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="h-44 w-full">
              <ImageWithFallback src={String(g.media_url || '')} alt={String(g.title)} className="h-full w-full object-cover" />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <p className="text-[11px] text-slate-500">
                  {String(g.category)} · {formatDateID(String(g.activity_date))} · <StatusText status={String(g.publication_status)} />
                </p>
                <h3 className="mt-1 font-display text-sm font-bold text-[#0B1F3A]">{String(g.title)}</h3>
                <p className="text-xs text-[#9A6B00] font-medium">{String(g.school_name)}</p>
                <p className="mt-2 text-xs text-slate-600 line-clamp-3">{String(g.description)}</p>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setDetailItem(g)} className="text-xs font-semibold text-[#0B1F3A] hover:underline">
                  Baca Detail
                </button>
                <div className="flex items-center gap-2">
                  {Number(g.allow_share) === 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(window.location.href);
                        onToast('info', 'Tautan praktik baik disalin ke papan klip.');
                      }}
                      aria-label="Salin tautan"
                      className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {perms.can_validate && Number(g.is_validated) === 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/good-practices/${g.id}/validate`, { method: 'PUT' });
                        onToast('success', 'Praktik baik divalidasi & dipublikasikan.');
                        loadData();
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[#E5A913] px-2.5 py-1 text-[11px] font-semibold text-[#0B1F3A] hover:bg-[#D99B00]"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Validasi
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={Boolean(detailItem)} onClose={() => setDetailItem(null)} title={String(detailItem?.title || 'Detail Praktik Baik')}>
        {detailItem && (
          <div className="space-y-3 text-xs">
            <ImageWithFallback src={String(detailItem.media_url || '')} alt={String(detailItem.title)} className="h-56 w-full rounded-lg object-cover" />
            <p className="text-slate-500">{String(detailItem.school_name)} · {String(detailItem.category)} · {formatDateID(String(detailItem.activity_date))}</p>
            <div><strong>Deskripsi Kegiatan:</strong><p className="mt-1 text-slate-700">{String(detailItem.description)}</p></div>
            <div><strong>Tujuan:</strong><p className="mt-1 text-slate-700">{String(detailItem.objective || '-')}</p></div>
            <div><strong>Hasil dan Dampak:</strong><p className="mt-1 text-slate-700">{String(detailItem.impact_results || '-')}</p></div>
          </div>
        )}
      </Modal>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Bagikan Praktik Baik Sekolah">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/good-practices', { method: 'POST', body: JSON.stringify(form) });
            onToast('success', 'Praktik baik tersimpan.');
            setModalOpen(false);
            loadData();
          }}
          className="space-y-3"
        >
          <select value={form.school_id} onChange={(e) => setForm({ ...form, school_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input required placeholder="Judul praktik baik *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="Literasi">Literasi</option>
              <option value="Inovasi Pembelajaran">Inovasi Pembelajaran</option>
              <option value="Lingkungan & Karakter">Lingkungan & Karakter</option>
            </select>
            <input type="date" value={form.activity_date} onChange={(e) => setForm({ ...form, activity_date: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <textarea required rows={2} placeholder="Deskripsi kegiatan *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Tujuan kegiatan" value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Hasil dan dampak" value={form.impact_results} onChange={(e) => setForm({ ...form, impact_results: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700">
            <Upload className="h-3.5 w-3.5" />
            <span>{form.media_url ? 'Foto dokumentasi terunggah' : 'Unggah Foto Dokumentasi'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const up = await uploadFile(f); setForm({ ...form, media_url: up.url }); } }} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Kirim</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==========================================
// MODULE N: PRESTASI & APRESIASI
// ==========================================
export function AchievementsModule({
  user,
  schools,
  onToast,
}: {
  user: AuthUser;
  schools: School[];
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [catFilter, setCatFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    school_id: user.school_id || schools[0]?.id || 1,
    recipient_category: 'Peserta Didik',
    title: '',
    level: 'Kabupaten/Kota',
    organizer: '',
    year: 2026,
    recipient_name: '',
    documentation_url: '',
  });

  const perms = user.permissions.prestasi || { can_view: true, can_create: false, can_delete: false };

  function loadData() {
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/achievements').then((res) => setItems(res.items));
  }

  useEffect(() => {
    loadData();
  }, []);

  const filtered = items.filter((a) => {
    if (catFilter && a.recipient_category !== catFilter) return false;
    if (search && !`${a.title} ${a.recipient_name} ${a.school_name}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Prestasi & Apresiasi Sekolah Binaan</h2>
          <p className="mt-1 text-xs text-slate-600">Pendataan capaian prestasi peserta didik, guru, kepala sekolah, dan satuan pendidikan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input placeholder="Cari prestasi..." value={search} onChange={(e) => setSearch(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            <option value="">Semua Kategori</option>
            <option value="Peserta Didik">Peserta Didik</option>
            <option value="Guru">Guru</option>
            <option value="Kepala Sekolah">Kepala Sekolah</option>
            <option value="Sekolah">Sekolah</option>
          </select>
          {perms.can_create && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" />
              <span>Catat Prestasi</span>
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {filtered.map((a) => (
          <div key={String(a.id)} className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="h-40 w-full">
              <ImageWithFallback src={String(a.documentation_url || '')} alt={String(a.title)} className="h-full w-full object-cover" />
            </div>
            <div className="p-4 space-y-1.5 flex-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{String(a.recipient_category)} · {String(a.level)}</span>
                <span className="font-mono-num font-bold text-[#0B1F3A]">{String(a.year)}</span>
              </div>
              <h3 className="font-display text-sm font-bold text-[#0B1F3A] flex items-start gap-1.5">
                <Trophy className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{String(a.title)}</span>
              </h3>
              <p className="text-xs text-slate-700">Penerima: <strong>{String(a.recipient_name)}</strong></p>
              <p className="text-xs text-slate-500">{String(a.school_name)} · {String(a.organizer)}</p>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Prestasi Baru">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/achievements', { method: 'POST', body: JSON.stringify(form) });
            onToast('success', 'Prestasi berhasil dicatat.');
            setModalOpen(false);
            loadData();
          }}
          className="space-y-3"
        >
          <select value={form.school_id} onChange={(e) => setForm({ ...form, school_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input required placeholder="Nama prestasi / kejuaraan *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.recipient_category} onChange={(e) => setForm({ ...form, recipient_category: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="Peserta Didik">Peserta Didik</option>
              <option value="Guru">Guru</option>
              <option value="Kepala Sekolah">Kepala Sekolah</option>
              <option value="Sekolah">Sekolah</option>
            </select>
            <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="Kecamatan">Kecamatan</option>
              <option value="Kabupaten/Kota">Kabupaten/Kota</option>
              <option value="Provinsi">Provinsi</option>
              <option value="Nasional">Nasional</option>
              <option value="Internasional">Internasional</option>
            </select>
            <input required placeholder="Nama penerima *" value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <input required placeholder="Penyelenggara *" value={form.organizer} onChange={(e) => setForm({ ...form, organizer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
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
// MODULE Q: GALERI KEGIATAN
// ==========================================
export function GalleryModule({
  user,
  schools,
  onToast,
}: {
  user: AuthUser;
  schools: School[];
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    school_id: schools[0]?.id || 1,
    title: '',
    media_type: 'foto',
    media_url: '',
    category: 'Supervisi Manajerial',
    activity_date: new Date().toISOString().slice(0, 10),
    description: '',
  });

  const perms = user.permissions.galeri || { can_view: true, can_create: false };

  function loadData() {
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/galleries').then((res) => setItems(res.items));
  }

  useEffect(() => {
    loadData();
  }, []);

  const filtered = items.filter((g) => !search || `${g.title} ${g.school_name} ${g.category}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Galeri Kegiatan Pengawas & Sekolah Binaan</h2>
          <p className="mt-1 text-xs text-slate-600">Dokumentasi foto dan video kegiatan pembinaan, supervisi, serta program prioritas.</p>
        </div>
        <div className="flex gap-2">
          <input placeholder="Cari dokumentasi..." value={search} onChange={(e) => setSearch(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          {perms.can_create && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" />
              <span>Unggah Dokumentasi</span>
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((item) => (
          <button
            key={String(item.id)}
            type="button"
            onClick={() => setDetail(item)}
            className="rounded-xl border border-slate-200 bg-white overflow-hidden text-left hover:border-[#D99B00]"
          >
            <div className="h-48 w-full">
              <ImageWithFallback src={String(item.media_url)} alt={String(item.title)} className="h-full w-full object-cover" />
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">{String(item.category)} · {formatDateID(String(item.activity_date))}</p>
              <h3 className="mt-1 font-display text-sm font-bold text-[#0B1F3A] line-clamp-1">{String(item.title)}</h3>
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">{String(item.description)}</p>
              <p className="mt-2 text-[11px] text-slate-500">Oleh: {String(item.uploader_name)}</p>
            </div>
          </button>
        ))}
      </div>

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={String(detail?.title || 'Detail Dokumentasi')}>
        {detail && (
          <div className="space-y-3 text-xs">
            <ImageWithFallback src={String(detail.media_url)} alt={String(detail.title)} className="h-64 w-full rounded-lg object-cover" />
            <p className="text-slate-500">{String(detail.school_name || 'Wilayah Binaan')} · {String(detail.category)} · {formatDateID(String(detail.activity_date))}</p>
            <p className="text-slate-700">{String(detail.description)}</p>
            <p className="text-slate-500">Pengunggah: {String(detail.uploader_name)}</p>
          </div>
        )}
      </Modal>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Unggah Dokumentasi Kegiatan">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/galleries', { method: 'POST', body: JSON.stringify(form) });
            onToast('success', 'Dokumentasi ditambahkan ke galeri.');
            setModalOpen(false);
            loadData();
          }}
          className="space-y-3"
        >
          <select value={form.school_id} onChange={(e) => setForm({ ...form, school_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input required placeholder="Judul kegiatan *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Kategori" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input type="date" value={form.activity_date} onChange={(e) => setForm({ ...form, activity_date: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <textarea rows={2} placeholder="Deskripsi kegiatan" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700">
              <Upload className="h-3.5 w-3.5" />
              <span>{form.media_url ? 'Berkas foto terunggah' : 'Unggah Foto dari Perangkat'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const up = await uploadFile(f); setForm({ ...form, media_url: up.url }); } }} />
            </label>
            <input placeholder="Atau masukkan tautan URL video/foto (https://...)" value={form.media_url} onChange={(e) => setForm({ ...form, media_url: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
