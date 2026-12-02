import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye, Upload, ArrowLeft } from 'lucide-react';
import { AuthUser, School } from '../types';
import { apiRequest, uploadFile } from '../utils/api';
import { formatDateID } from '../utils/qualityMath';
import { ConfirmDialog, EmptyState, ImageWithFallback, LoadingSkeleton, Modal, StatusText } from '../components/UiPrimitives';

interface SchoolDetailPayload {
  school: School;
  profile: {
    vision: string;
    mission: string;
    goals: string;
    flagship_programs: string;
    slogan: string;
    innovation_summary: string;
    characteristics: string;
  } | null;
  teachers: Array<{ id: number; name: string; nip: string; position: string; subject: string; employment_status: string; qualification: string; is_certified: number }>;
  students: Array<{ id: number; academic_year: string; grade_level: string; male_count: number; female_count: number; rombel_count: number }>;
  snpAssessments: Array<{ id: number; year: number; standard_code: string; standard_name: string; score: number; category: string }>;
  raporAssessments: Array<{ id: number; year: number; indicator_code: string; indicator_name: string; score: number; category: string }>;
  managerialSupervisions: Array<{ id: number; execution_date: string; supervision_kind: string; score: number | null; findings: string }>;
  academicSupervisions: Array<{ id: number; execution_date: string; teacher_name: string; subject_name: string; learning_score: number | null }>;
  documents: Array<{ id: number; title: string; category: string; drive_url: string; completeness_status: string; updated_date: string }>;
  achievements: Array<{ id: number; title: string; recipient_category: string; level: string; year: number; recipient_name: string }>;
  goodPractices: Array<{ id: number; title: string; category: string; activity_date: string; publication_status: string }>;
  history: Array<{ id: number; year: number; event_title: string; event_summary: string; snp_avg: number | null; rapor_avg: number | null }>;
}

const DETAIL_TABS = [
  'Identitas Sekolah',
  'Pendidik & Tenaga Kependidikan',
  'Peserta Didik',
  'Visi & Misi',
  'Program Unggulan',
  'Pemetaan Mutu',
  'Supervisi',
  'Dokumen',
  'Prestasi',
  'Riwayat Perkembangan',
] as const;

export function SchoolsModule({
  user,
  selectedSchoolId,
  onClearSelectedSchool,
  onSchoolsChanged,
  onToast,
}: {
  user: AuthUser;
  selectedSchoolId: number | null;
  onClearSelectedSchool: () => void;
  onSchoolsChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');

  const [detailId, setDetailId] = useState<number | null>(selectedSchoolId);
  const [detail, setDetail] = useState<SchoolDetailPayload | null>(null);
  const [activeTab, setActiveTab] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<School | null>(null);
  const [formError, setFormError] = useState('');

  const [formState, setFormState] = useState({
    npsn: '',
    name: '',
    status: 'Negeri' as 'Negeri' | 'Swasta',
    level: 'SD' as School['level'],
    address: '',
    district: '',
    principal_name: '',
    teacher_count: 0,
    student_count: 0,
    accreditation: 'A',
    phone: '',
    email: '',
    website: '',
    latitude: '',
    longitude: '',
    logo_url: '',
    photo_url: '',
    vision: '',
    mission: '',
    goals: '',
    flagship_programs: '',
  });

  // Add teacher / student state in detail tabs
  const [newTeacher, setNewTeacher] = useState({ name: '', nip: '', position: 'Guru', subject: '', employment_status: 'PNS', qualification: 'S1' });
  const [newStudent, setNewStudent] = useState({ academic_year: '2025/2026', grade_level: '', male_count: 0, female_count: 0, rombel_count: 1 });

  const perms = user.permissions.profil_sekolah || { can_view: true, can_create: false, can_edit: false, can_delete: false, can_validate: false };

  function loadSchools() {
    setLoading(true);
    const qs = new URLSearchParams({ search, status: statusFilter, level: levelFilter });
    apiRequest<{ schools: School[] }>(`/api/schools?${qs.toString()}`)
      .then((res) => setSchools(res.schools))
      .catch((err) => onToast('error', err instanceof Error ? err.message : 'Gagal memuat daftar sekolah.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadSchools();
  }, [search, statusFilter, levelFilter]);

  useEffect(() => {
    if (selectedSchoolId) {
      setDetailId(selectedSchoolId);
      setActiveTab(0);
    }
  }, [selectedSchoolId]);

  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      return;
    }
    apiRequest<SchoolDetailPayload>(`/api/schools/${detailId}`)
      .then((res) => setDetail(res))
      .catch((err) => onToast('error', err instanceof Error ? err.message : 'Gagal memuat profil sekolah.'));
  }, [detailId]);

  function openCreateForm() {
    setEditingId(null);
    setFormError('');
    setFormState({
      npsn: '',
      name: '',
      status: 'Negeri',
      level: 'SD',
      address: '',
      district: '',
      principal_name: '',
      teacher_count: 0,
      student_count: 0,
      accreditation: 'B',
      phone: '',
      email: '',
      website: '',
      latitude: '',
      longitude: '',
      logo_url: '',
      photo_url: '',
      vision: '',
      mission: '',
      goals: '',
      flagship_programs: '',
    });
    setFormOpen(true);
  }

  async function openEditForm(s: School) {
    setFormError('');
    setEditingId(s.id);
    try {
      const full = await apiRequest<SchoolDetailPayload>(`/api/schools/${s.id}`);
      setFormState({
        npsn: full.school.npsn,
        name: full.school.name,
        status: full.school.status,
        level: full.school.level,
        address: full.school.address,
        district: full.school.district,
        principal_name: full.school.principal_name,
        teacher_count: full.school.teacher_count,
        student_count: full.school.student_count,
        accreditation: full.school.accreditation,
        phone: full.school.phone || '',
        email: full.school.email || '',
        website: full.school.website || '',
        latitude: full.school.latitude !== null ? String(full.school.latitude) : '',
        longitude: full.school.longitude !== null ? String(full.school.longitude) : '',
        logo_url: full.school.logo_url || '',
        photo_url: full.school.photo_url || '',
        vision: full.profile?.vision || '',
        mission: full.profile?.mission || '',
        goals: full.profile?.goals || '',
        flagship_programs: full.profile?.flagship_programs || '',
      });
      setFormOpen(true);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal membuka data sekolah.');
    }
  }

  async function handleSaveSchool(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    try {
      if (editingId) {
        await apiRequest(`/api/schools/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(formState),
        });
        onToast('success', 'Profil sekolah berhasil diperbarui.');
        if (detailId === editingId) {
          const refreshed = await apiRequest<SchoolDetailPayload>(`/api/schools/${editingId}`);
          setDetail(refreshed);
        }
      } else {
        await apiRequest('/api/schools', {
          method: 'POST',
          body: JSON.stringify(formState),
        });
        onToast('success', 'Sekolah baru berhasil ditambahkan.');
      }
      setFormOpen(false);
      loadSchools();
      onSchoolsChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data sekolah.');
    }
  }

  async function handleUploadImage(file: File, field: 'logo_url' | 'photo_url') {
    try {
      const up = await uploadFile(file);
      setFormState((prev) => ({ ...prev, [field]: up.url }));
      onToast('success', `Berkas ${up.filename} berhasil diunggah.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/schools/${deleteTarget.id}`, { method: 'DELETE' });
      onToast('success', `Sekolah ${deleteTarget.name} berhasil dihapus.`);
      setDeleteTarget(null);
      if (detailId === deleteTarget.id) {
        setDetailId(null);
        onClearSelectedSchool();
      }
      loadSchools();
      onSchoolsChanged();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus sekolah.');
    }
  }

  // DETAIL 10-TAB VIEW
  if (detailId && detail) {
    const sc = detail.school;
    const canEditThis = perms.can_edit && (user.role_code === 'pengawas' || user.school_id === sc.id);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => {
                setDetailId(null);
                onClearSelectedSchool();
              }}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              aria-label="Kembali ke daftar sekolah"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#0B1F3A] truncate">{sc.name}</h2>
              <p className="text-xs text-slate-500">
                NPSN: <span className="font-mono-num">{sc.npsn}</span> · {sc.level} · {sc.status} · Akreditasi {sc.accreditation} · {sc.district}
              </p>
            </div>
          </div>
          {canEditThis && (
            <button
              type="button"
              onClick={() => openEditForm(sc)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163560]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Profil Sekolah</span>
            </button>
          )}
        </div>

        {/* 10 Tabs Navigation */}
        <div className="flex overflow-x-auto gap-1.5 rounded-xl border border-slate-200 bg-white p-2" role="tablist">
          {DETAIL_TABS.map((tab, idx) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === idx}
              onClick={() => setActiveTab(idx)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                activeTab === idx
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B1F3A]'
              }`}
            >
              {idx + 1}. {tab}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          {activeTab === 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <ImageWithFallback src={sc.photo_url} alt={sc.name} className="h-56 w-full object-cover" />
                </div>
                {sc.logo_url && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <ImageWithFallback src={sc.logo_url} alt={`Logo ${sc.name}`} className="h-14 w-14 rounded-lg object-contain" />
                    <span className="text-xs font-medium text-slate-600">Logo Resmi Satuan Pendidikan</span>
                  </div>
                )}
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div><span className="text-xs text-slate-500">Nama Sekolah</span><p className="font-semibold text-[#0B1F3A]">{sc.name}</p></div>
                <div><span className="text-xs text-slate-500">NPSN</span><p className="font-mono-num font-semibold">{sc.npsn}</p></div>
                <div><span className="text-xs text-slate-500">Kepala Sekolah</span><p className="font-semibold">{sc.principal_name}</p></div>
                <div><span className="text-xs text-slate-500">Status / Jenjang</span><p>{sc.status} / {sc.level}</p></div>
                <div><span className="text-xs text-slate-500">Alamat</span><p>{sc.address}</p></div>
                <div><span className="text-xs text-slate-500">Kecamatan</span><p>{sc.district}</p></div>
                <div><span className="text-xs text-slate-500">Jumlah Guru / Siswa</span><p className="font-mono-num">{sc.teacher_count} Guru · {sc.student_count} Siswa</p></div>
                <div><span className="text-xs text-slate-500">Akreditasi</span><p className="font-semibold">{sc.accreditation}</p></div>
                <div><span className="text-xs text-slate-500">Telepon / Email</span><p>{sc.phone || '-'} · {sc.email || '-'}</p></div>
                <div><span className="text-xs text-slate-500">Koordinat</span><p className="font-mono-num">{sc.latitude ?? '-'}, {sc.longitude ?? '-'}</p></div>
              </div>
            </div>
          )}

          {activeTab === 1 && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">Data Pendidik dan Tenaga Kependidikan</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F5F7FB] text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Nama</th>
                      <th className="px-3 py-2.5">NIP</th>
                      <th className="px-3 py-2.5">Jabatan</th>
                      <th className="px-3 py-2.5">Mapel</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Kualifikasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.teachers.map((t) => (
                      <tr key={t.id}>
                        <td className="px-3 py-2.5 font-medium text-[#0B1F3A]">{t.name}</td>
                        <td className="px-3 py-2.5 font-mono-num">{t.nip || '-'}</td>
                        <td className="px-3 py-2.5">{t.position}</td>
                        <td className="px-3 py-2.5">{t.subject || '-'}</td>
                        <td className="px-3 py-2.5">{t.employment_status}</td>
                        <td className="px-3 py-2.5">{t.qualification}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {canEditThis && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest(`/api/schools/${sc.id}/teachers`, { method: 'POST', body: JSON.stringify(newTeacher) });
                    setNewTeacher({ name: '', nip: '', position: 'Guru', subject: '', employment_status: 'PNS', qualification: 'S1' });
                    const refreshed = await apiRequest<SchoolDetailPayload>(`/api/schools/${sc.id}`);
                    setDetail(refreshed);
                    onToast('success', 'Data pendidik ditambahkan.');
                  }}
                  className="grid grid-cols-1 sm:grid-cols-6 gap-2 border-t border-slate-200 pt-4"
                >
                  <input required placeholder="Nama PTK" value={newTeacher.name} onChange={(e) => setNewTeacher({ ...newTeacher, name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input placeholder="NIP" value={newTeacher.nip} onChange={(e) => setNewTeacher({ ...newTeacher, nip: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input placeholder="Jabatan" value={newTeacher.position} onChange={(e) => setNewTeacher({ ...newTeacher, position: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input placeholder="Mapel" value={newTeacher.subject} onChange={(e) => setNewTeacher({ ...newTeacher, subject: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <select value={newTeacher.employment_status} onChange={(e) => setNewTeacher({ ...newTeacher, employment_status: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                    <option value="PNS">PNS</option>
                    <option value="PPPK">PPPK</option>
                    <option value="GTY">GTY</option>
                    <option value="Honorer">Honorer</option>
                  </select>
                  <button type="submit" className="rounded-lg bg-[#0B1F3A] px-3 py-2 text-xs font-semibold text-white">Tambah PTK</button>
                </form>
              )}
            </div>
          )}

          {activeTab === 2 && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">Data Peserta Didik per Tingkat / Rombel</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F5F7FB] text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Tahun Ajaran</th>
                      <th className="px-3 py-2.5">Tingkat / Kelompok</th>
                      <th className="px-3 py-2.5 text-right">Laki-laki</th>
                      <th className="px-3 py-2.5 text-right">Perempuan</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5 text-right">Rombel</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.students.map((st) => (
                      <tr key={st.id}>
                        <td className="px-3 py-2.5 font-mono-num">{st.academic_year}</td>
                        <td className="px-3 py-2.5 font-medium text-[#0B1F3A]">{st.grade_level}</td>
                        <td className="px-3 py-2.5 text-right font-mono-num">{st.male_count}</td>
                        <td className="px-3 py-2.5 text-right font-mono-num">{st.female_count}</td>
                        <td className="px-3 py-2.5 text-right font-mono-num font-semibold">{st.male_count + st.female_count}</td>
                        <td className="px-3 py-2.5 text-right font-mono-num">{st.rombel_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {canEditThis && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest(`/api/schools/${sc.id}/students`, { method: 'POST', body: JSON.stringify(newStudent) });
                    setNewStudent({ academic_year: '2025/2026', grade_level: '', male_count: 0, female_count: 0, rombel_count: 1 });
                    const refreshed = await apiRequest<SchoolDetailPayload>(`/api/schools/${sc.id}`);
                    setDetail(refreshed);
                    onToast('success', 'Data peserta didik ditambahkan.');
                  }}
                  className="grid grid-cols-1 sm:grid-cols-5 gap-2 border-t border-slate-200 pt-4"
                >
                  <input placeholder="Tahun Ajaran" value={newStudent.academic_year} onChange={(e) => setNewStudent({ ...newStudent, academic_year: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input required placeholder="Tingkat (mis. Kelas IV)" value={newStudent.grade_level} onChange={(e) => setNewStudent({ ...newStudent, grade_level: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input type="number" min={0} placeholder="Laki-laki" value={newStudent.male_count} onChange={(e) => setNewStudent({ ...newStudent, male_count: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <input type="number" min={0} placeholder="Perempuan" value={newStudent.female_count} onChange={(e) => setNewStudent({ ...newStudent, female_count: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                  <button type="submit" className="rounded-lg bg-[#0B1F3A] px-3 py-2 text-xs font-semibold text-white">Tambah Rombel</button>
                </form>
              )}
            </div>
          )}

          {activeTab === 3 && (
            <div className="space-y-4">
              <div><h3 className="text-xs font-semibold text-slate-500">Visi Sekolah</h3><p className="mt-1 text-sm text-[#0B1F3A] font-medium">{detail.profile?.vision || '-'}</p></div>
              <div><h3 className="text-xs font-semibold text-slate-500">Misi Sekolah</h3><p className="mt-1 text-sm text-slate-700 whitespace-pre-line">{detail.profile?.mission || '-'}</p></div>
              <div><h3 className="text-xs font-semibold text-slate-500">Tujuan Sekolah</h3><p className="mt-1 text-sm text-slate-700">{detail.profile?.goals || '-'}</p></div>
            </div>
          )}

          {activeTab === 4 && (
            <div className="space-y-4">
              <div><h3 className="text-xs font-semibold text-slate-500">Slogan Sekolah</h3><p className="mt-1 font-display text-base font-bold text-[#0B1F3A]">{detail.profile?.slogan || '-'}</p></div>
              <div><h3 className="text-xs font-semibold text-slate-500">Program Unggulan</h3><p className="mt-1 text-sm text-slate-700">{detail.profile?.flagship_programs || '-'}</p></div>
              <div><h3 className="text-xs font-semibold text-slate-500">Inovasi Sekolah</h3><p className="mt-1 text-sm text-slate-700">{detail.profile?.innovation_summary || '-'}</p></div>
            </div>
          )}

          {activeTab === 5 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">Pemetaan 8 SNP</h3>
                <div className="divide-y divide-slate-100 text-xs">
                  {detail.snpAssessments.map((a) => (
                    <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                      <span>{a.year} · {a.standard_code} {a.standard_name}</span>
                      <span className="font-mono-num font-bold text-[#0B1F3A]">{a.score} ({a.category})</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">Rapor Pendidikan (6 Indikator)</h3>
                <div className="divide-y divide-slate-100 text-xs">
                  {detail.raporAssessments.map((r) => (
                    <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                      <span>{r.year} · {r.indicator_code} {r.indicator_name}</span>
                      <span className="font-mono-num font-bold text-[#9A6B00]">{r.score} ({r.category})</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 6 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">Riwayat Supervisi Manajerial</h3>
                <div className="space-y-2.5 text-xs">
                  {detail.managerialSupervisions.length === 0 ? <p className="text-slate-500">Belum ada catatan.</p> : detail.managerialSupervisions.map((m) => (
                    <div key={m.id} className="rounded-lg border border-slate-200 p-3">
                      <p className="font-semibold text-[#0B1F3A]">{m.supervision_kind}</p>
                      <p className="text-slate-500 font-mono-num">{formatDateID(m.execution_date)} · Skor: {m.score ?? '-'}</p>
                      <p className="mt-1 text-slate-600">{m.findings}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">Riwayat Supervisi Pembelajaran</h3>
                <div className="space-y-2.5 text-xs">
                  {detail.academicSupervisions.length === 0 ? <p className="text-slate-500">Belum ada catatan.</p> : detail.academicSupervisions.map((a) => (
                    <div key={a.id} className="rounded-lg border border-slate-200 p-3">
                      <p className="font-semibold text-[#0B1F3A]">{a.teacher_name} — {a.subject_name}</p>
                      <p className="text-slate-500 font-mono-num">{formatDateID(a.execution_date)} · Skor: {a.learning_score ?? '-'}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 7 && (
            <div className="space-y-3 text-xs">
              <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Dokumen & Tautan Drive Sekolah</h3>
              {detail.documents.length === 0 ? <p className="text-slate-500">Belum ada dokumen tercatat.</p> : detail.documents.map((d) => (
                <div key={d.id} className="flex items-center justify-between border-b border-slate-100 py-2.5">
                  <div>
                    <p className="font-semibold text-[#0B1F3A]">{d.title}</p>
                    <p className="text-slate-500">{d.category} · Diperbarui {formatDateID(d.updated_date)}</p>
                  </div>
                  <StatusText status={d.completeness_status} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 8 && (
            <div className="space-y-3 text-xs">
              <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Prestasi & Apresiasi Sekolah</h3>
              {detail.achievements.length === 0 ? <p className="text-slate-500">Belum ada prestasi tercatat.</p> : detail.achievements.map((a) => (
                <div key={a.id} className="flex items-center justify-between border-b border-slate-100 py-2.5">
                  <div>
                    <p className="font-semibold text-[#0B1F3A]">{a.title}</p>
                    <p className="text-slate-500">{a.recipient_category}: {a.recipient_name} · Tingkat {a.level}</p>
                  </div>
                  <span className="font-mono-num font-bold text-[#0B1F3A]">{a.year}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 9 && (
            <div className="space-y-3 text-xs">
              <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Riwayat Perkembangan Sekolah</h3>
              {detail.history.map((h) => (
                <div key={h.id} className="rounded-lg border border-slate-200 p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-[#0B1F3A]">{h.event_title}</p>
                    <span className="font-mono-num font-bold text-[#9A6B00]">Tahun {h.year}</span>
                  </div>
                  <p className="mt-1 text-slate-600">{h.event_summary}</p>
                  <p className="mt-1.5 font-mono-num text-[11px] text-slate-500">
                    Rata-rata 8 SNP: {h.snp_avg ?? '-'} · Rata-rata Rapor: {h.rapor_avg ?? '-'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Profil & Direktori Sekolah Binaan</h2>
            <p className="mt-1 text-xs text-slate-600">
              Kelola identitas sekolah, validasi keunikan NPSN, logo, foto lingkungan, visi misi, dan riwayat perkembangan 10 tab.
            </p>
          </div>
          {perms.can_create && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163560] shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Sekolah</span>
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              aria-label="Cari sekolah"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama sekolah, NPSN, atau kepala sekolah..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            aria-label="Filter status sekolah"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="">Semua Status</option>
            <option value="Negeri">Negeri</option>
            <option value="Swasta">Swasta</option>
          </select>
          <select
            aria-label="Filter jenjang sekolah"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="">Semua Jenjang</option>
            <option value="SD">SD</option>
            <option value="SMP">SMP</option>
            <option value="SMA">SMA</option>
            <option value="SMK">SMK</option>
          </select>
        </div>
      </section>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : schools.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Sekolah"
          description="Belum ada sekolah yang cocok dengan filter atau data belum ditambahkan."
          actionLabel={perms.can_create ? 'Tambah Sekolah Pertama' : undefined}
          onAction={perms.can_create ? openCreateForm : undefined}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" data-testid="schools-table">
              <thead className="border-b border-slate-200 bg-[#F5F7FB] text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3">NPSN</th>
                  <th className="px-4 py-3">Nama Sekolah</th>
                  <th className="px-4 py-3">Jenjang · Status</th>
                  <th className="px-4 py-3">Kepala Sekolah</th>
                  <th className="px-4 py-3 text-right">Guru / Siswa</th>
                  <th className="px-4 py-3 text-right">Skor Mutu</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schools.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-num text-slate-600">{s.npsn}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setDetailId(s.id);
                          setActiveTab(0);
                        }}
                        className="font-semibold text-[#0B1F3A] hover:text-[#9A6B00] text-left"
                      >
                        {s.name}
                      </button>
                      <p className="text-[11px] text-slate-500">{s.district}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{s.level} · {s.status}</td>
                    <td className="px-4 py-3">{s.principal_name}</td>
                    <td className="px-4 py-3 text-right font-mono-num whitespace-nowrap">
                      {s.teacher_count} / {s.student_count}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#0B1F3A]">
                      {s.qualityScore ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={s.qualityCategory || 'Cukup'} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailId(s.id);
                            setActiveTab(0);
                          }}
                          aria-label={`Lihat profil ${s.name}`}
                          className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {perms.can_edit && (user.role_code === 'pengawas' || user.school_id === s.id) && (
                          <button
                            type="button"
                            onClick={() => openEditForm(s)}
                            aria-label={`Edit ${s.name}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {perms.can_delete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            aria-label={`Hapus ${s.name}`}
                            className="rounded-md border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit School Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Profil Sekolah' : 'Tambah Sekolah Binaan Baru'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveSchool} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sch-npsn" className="block text-xs font-medium text-slate-700 mb-1">NPSN (8 digit) *</label>
              <input id="sch-npsn" required maxLength={8} value={formState.npsn} onChange={(e) => setFormState({ ...formState, npsn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label htmlFor="sch-name" className="block text-xs font-medium text-slate-700 mb-1">Nama Sekolah *</label>
              <input id="sch-name" required value={formState.name} onChange={(e) => setFormState({ ...formState, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label htmlFor="sch-status" className="block text-xs font-medium text-slate-700 mb-1">Status *</label>
              <select id="sch-status" value={formState.status} onChange={(e) => setFormState({ ...formState, status: e.target.value as 'Negeri' | 'Swasta' })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="Negeri">Negeri</option>
                <option value="Swasta">Swasta</option>
              </select>
            </div>
            <div>
              <label htmlFor="sch-level" className="block text-xs font-medium text-slate-700 mb-1">Jenjang *</label>
              <select id="sch-level" value={formState.level} onChange={(e) => setFormState({ ...formState, level: e.target.value as School['level'] })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="SD">SD</option>
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
                <option value="SMK">SMK</option>
                <option value="SLB">SLB</option>
                <option value="TK">TK</option>
              </select>
            </div>
            <div>
              <label htmlFor="sch-principal" className="block text-xs font-medium text-slate-700 mb-1">Nama Kepala Sekolah *</label>
              <input id="sch-principal" required value={formState.principal_name} onChange={(e) => setFormState({ ...formState, principal_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label htmlFor="sch-district" className="block text-xs font-medium text-slate-700 mb-1">Kecamatan *</label>
              <input id="sch-district" required value={formState.district} onChange={(e) => setFormState({ ...formState, district: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sch-addr" className="block text-xs font-medium text-slate-700 mb-1">Alamat Lengkap *</label>
              <input id="sch-addr" required value={formState.address} onChange={(e) => setFormState({ ...formState, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label htmlFor="sch-teachers" className="block text-xs font-medium text-slate-700 mb-1">Jumlah Guru</label>
              <input id="sch-teachers" type="number" min={0} value={formState.teacher_count} onChange={(e) => setFormState({ ...formState, teacher_count: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label htmlFor="sch-students" className="block text-xs font-medium text-slate-700 mb-1">Jumlah Peserta Didik</label>
              <input id="sch-students" type="number" min={0} value={formState.student_count} onChange={(e) => setFormState({ ...formState, student_count: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label htmlFor="sch-accr" className="block text-xs font-medium text-slate-700 mb-1">Akreditasi</label>
              <select id="sch-accr" value={formState.accreditation} onChange={(e) => setFormState({ ...formState, accreditation: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="Belum Terakreditasi">Belum Terakreditasi</option>
              </select>
            </div>
            <div>
              <label htmlFor="sch-email" className="block text-xs font-medium text-slate-700 mb-1">Email Sekolah</label>
              <input id="sch-email" type="email" value={formState.email} onChange={(e) => setFormState({ ...formState, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label htmlFor="sch-lat" className="block text-xs font-medium text-slate-700 mb-1">Latitude (opsional)</label>
              <input id="sch-lat" value={formState.latitude} onChange={(e) => setFormState({ ...formState, latitude: e.target.value })} placeholder="-6.9147" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label htmlFor="sch-lng" className="block text-xs font-medium text-slate-700 mb-1">Longitude (opsional)</label>
              <input id="sch-lng" value={formState.longitude} onChange={(e) => setFormState({ ...formState, longitude: e.target.value })} placeholder="107.6098" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unggah Logo Sekolah</label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                <span>{formState.logo_url ? 'Ganti Logo' : 'Pilih Gambar Logo'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0], 'logo_url')} />
              </label>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unggah Foto Lingkungan</label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                <span>{formState.photo_url ? 'Ganti Foto' : 'Pilih Foto Sekolah'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0], 'photo_url')} />
              </label>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sch-vision" className="block text-xs font-medium text-slate-700 mb-1">Visi Sekolah</label>
              <textarea id="sch-vision" rows={2} value={formState.vision} onChange={(e) => setFormState({ ...formState, vision: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sch-flagship" className="block text-xs font-medium text-slate-700 mb-1">Program Unggulan</label>
              <input id="sch-flagship" value={formState.flagship_programs} onChange={(e) => setFormState({ ...formState, flagship_programs: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700">
              Batal
            </button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163560]">
              {editingId ? 'Simpan Perubahan' : 'Simpan Sekolah'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Konfirmasi Penghapusan Sekolah"
        message={`Apakah Anda yakin ingin menghapus ${deleteTarget?.name}? Data sekolah akan diarsipkan secara lunak oleh sistem.`}
      />
    </div>
  );
}
