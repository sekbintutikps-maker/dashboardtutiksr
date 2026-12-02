import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Plus, CheckCircle2, Upload, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { AuthUser } from '../types';
import { apiRequest, uploadFile } from '../utils/api';
import { formatDateID } from '../utils/qualityMath';
import { LoadingSkeleton, Modal, StatusText } from '../components/UiPrimitives';

// ==========================================
// MODULE D: PEMETAAN MUTU 8 SNP
// ==========================================
interface SnpPayload {
  standards: Array<{ id: number; code: string; name: string; description: string }>;
  indicators: Array<{ id: number; standard_id: number; code: string; title: string; max_score: number }>;
  schools: Array<{ id: number; name: string; status: string; level: string }>;
  assessments: Array<{
    id: number;
    school_id: number;
    school_name: string;
    standard_id: number;
    standard_code: string;
    standard_name: string;
    year: number;
    indicator_summary: string;
    score: number;
    category: string;
    evidence_url: string;
    supervisor_notes: string;
    recommendation: string;
    data_source: string;
    is_validated: number;
  }>;
  radarData: Array<{ standardId: number; code: string; subject: string; fullName: string; score: number; previousScore: number }>;
  strongestStandard: { fullName: string; score: number } | null;
  weakestStandard: { fullName: string; score: number } | null;
  schoolRanking: Array<{ id: number; name: string; avgScore: number; category: string; byCode: Record<string, number> }>;
  thresholds: { baikMin: number; cukupMin: number; perluPenguatanMin: number };
}

export function SnpQualityModule({
  user,
  onToast,
}: {
  user: AuthUser;
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [schoolId, setSchoolId] = useState(0);
  const [year, setYear] = useState(2026);
  const [data, setData] = useState<SnpPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [indModalOpen, setIndModalOpen] = useState(false);
  const [form, setForm] = useState({
    school_id: 0,
    standard_id: 0,
    year: 2026,
    indicator_summary: '',
    score: 80,
    evidence_url: '',
    supervisor_notes: '',
    recommendation: '',
    data_source: 'input_pengguna',
  });
  const [indForm, setIndForm] = useState({ standard_id: 0, code: '', title: '', max_score: 100 });

  const perms = user.permissions.mutu_snp || { can_view: true, can_create: false, can_edit: false, can_delete: false, can_validate: false };

  function loadData() {
    setLoading(true);
    apiRequest<SnpPayload>(`/api/snp?schoolId=${schoolId}&year=${year}`)
      .then((res) => {
        setData(res);
        if (!form.school_id && res.schools[0]) {
          setForm((prev) => ({
            ...prev,
            school_id: user.school_id || res.schools[0].id,
            standard_id: res.standards[0]?.id || 1,
          }));
        }
        if (!indForm.standard_id && res.standards[0]) {
          setIndForm((prev) => ({ ...prev, standard_id: res.standards[0].id }));
        }
      })
      .catch((err) => onToast('error', err instanceof Error ? err.message : 'Gagal memuat pemetaan 8 SNP.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
  }, [schoolId, year]);

  if (loading && !data) return <LoadingSkeleton rows={6} />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col gap-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Pemetaan Mutu 8 Standar Nasional Pendidikan (SNP)</h2>
            <p className="mt-1 text-xs text-slate-600">
              Skala aktif: Baik &ge; {data.thresholds.baikMin} · Cukup &ge; {data.thresholds.cukupMin} · Perlu Penguatan &ge; {data.thresholds.perluPenguatanMin} · Prioritas &lt; {data.thresholds.perluPenguatanMin}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          <select
            aria-label="Filter Sekolah 8 SNP"
            value={schoolId}
            onChange={(e) => setSchoolId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value={0}>Semua Sekolah Binaan</option>
            {data.schools.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter Tahun 8 SNP"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value={2026}>Tahun 2026</option>
            <option value={2025}>Tahun 2025</option>
          </select>
          {perms.can_validate && (
            <button
              type="button"
              onClick={() => setIndModalOpen(true)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50"
            >
              Atur Indikator
            </button>
          )}
          {perms.can_create && (
            <button
              type="button"
              onClick={() => {
                setForm((p) => ({ ...p, year }));
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163560]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Input Penilaian SNP</span>
            </button>
          )}
        </div>
      </section>

      {/* Strongest / Weakest Analysis */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#0B1F3A]/20 bg-[#EAF0F8]/70 p-4">
          <p className="text-xs font-semibold text-[#0B1F3A]">Standar Paling Kuat (Tahun {year})</p>
          <p className="mt-1 font-display text-base font-bold text-[#0B1F3A]">
            {data.strongestStandard ? `${data.strongestStandard.fullName} (${data.strongestStandard.score})` : 'Belum ada data'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5A913]/45 bg-[#FEF6D8]/70 p-4">
          <p className="text-xs font-semibold text-[#7A4F00]">Standar Paling Perlu Ditingkatkan</p>
          <p className="mt-1 font-display text-base font-bold text-[#0B1F3A]">
            {data.weakestStandard ? `${data.weakestStandard.fullName} (${data.weakestStandard.score})` : 'Belum ada data'}
          </p>
        </div>
      </section>

      {/* Radar + Bar Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-2">Grafik Radar 8 SNP ({year} vs {year - 1})</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={data.radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="code" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar name={`Tahun ${year}`} dataKey="score" stroke="#0B1F3A" fill="#0B1F3A" fillOpacity={0.28} />
                <Radar name={`Tahun ${year - 1}`} dataKey="previousScore" stroke="#D99B00" fill="#F5B700" fillOpacity={0.2} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-2">Capaian per Standar Nasional Pendidikan</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.radarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="score" name={`Tahun ${year}`} fill="#0B1F3A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="previousScore" name={`Tahun ${year - 1}`} fill="#E5A913" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* School Comparison Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Peringkat & Perbandingan 8 SNP Antarsekolah</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Peringkat</th>
                <th className="px-3 py-2.5">Nama Sekolah</th>
                {data.standards.map((st) => (
                  <th key={st.code} className="px-2 py-2.5 text-right font-mono-num">{st.code}</th>
                ))}
                <th className="px-3 py-2.5 text-right">Rata-rata</th>
                <th className="px-3 py-2.5">Kategori</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.schoolRanking.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono-num font-bold text-[#0B1F3A]">#{idx + 1}</td>
                  <td className="px-3 py-2.5 font-medium text-[#0B1F3A]">{row.name}</td>
                  {data.standards.map((st) => (
                    <td key={st.code} className="px-2 py-2.5 text-right font-mono-num">
                      {row.byCode[st.code] ?? '-'}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right font-mono-num font-bold text-[#0B1F3A]">{row.avgScore}</td>
                  <td className="px-3 py-2.5"><StatusText status={row.category} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Assessments List */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Rincian Penilaian & Rekomendasi Pengawas</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Sekolah</th>
                <th className="px-4 py-2.5">Standar</th>
                <th className="px-4 py-2.5 text-right">Skor</th>
                <th className="px-4 py-2.5">Sumber</th>
                <th className="px-4 py-2.5">Catatan & Rekomendasi</th>
                <th className="px-4 py-2.5 text-right">Validasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.assessments.slice(0, 32).map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 font-medium text-[#0B1F3A]">{a.school_name}</td>
                  <td className="px-4 py-2.5">{a.standard_code} · {a.standard_name}</td>
                  <td className="px-4 py-2.5 text-right font-mono-num font-bold">{a.score}</td>
                  <td className="px-4 py-2.5 text-slate-500">{a.data_source}</td>
                  <td className="px-4 py-2.5 max-w-md">
                    <p className="text-slate-700">{a.supervisor_notes || '-'}</p>
                    <p className="text-[11px] text-[#9A6B00]">{a.recommendation}</p>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {a.is_validated === 1 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Tervalidasi
                      </span>
                    ) : perms.can_validate ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/snp/assessments/${a.id}/validate`, { method: 'PUT' });
                          onToast('success', 'Penilaian SNP divalidasi.');
                          loadData();
                        }}
                        className="rounded border border-[#0B1F3A] px-2.5 py-1 text-[11px] font-semibold text-[#0B1F3A] hover:bg-[#EAF0F8]"
                      >
                        Validasi
                      </button>
                    ) : (
                      <span className="text-slate-400">Menunggu</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Input Penilaian Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Input / Perbarui Penilaian 8 SNP">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiRequest('/api/snp/assessments', { method: 'POST', body: JSON.stringify(form) });
              onToast('success', 'Penilaian SNP berhasil disimpan.');
              setModalOpen(false);
              loadData();
            } catch (err) {
              onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan penilaian.');
            }
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sekolah *</label>
              <select
                value={form.school_id}
                onChange={(e) => setForm({ ...form, school_id: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {data.schools.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Standar Nasional Pendidikan *</label>
              <select
                value={form.standard_id}
                onChange={(e) => setForm({ ...form, standard_id: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {data.standards.map((st) => (
                  <option key={st.id} value={st.id}>{st.code} · {st.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Penilaian</label>
              <input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Skor (0–100) *</label>
              <input type="number" step="0.1" min={0} max={100} required value={form.score} onChange={(e) => setForm({ ...form, score: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sumber Data</label>
              <select value={form.data_source} onChange={(e) => setForm({ ...form, data_source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="input_pengguna">Input Pengguna</option>
                <option value="aktual">Data Aktual</option>
                <option value="demonstrasi">Data Demonstrasi</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unggah Bukti Pendukung</label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 w-full">
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate">{form.evidence_url ? 'Berkas terunggah' : 'Pilih PDF / Gambar'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const up = await uploadFile(f);
                    setForm({ ...form, evidence_url: up.url });
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Catatan Pengawas</label>
            <textarea rows={2} value={form.supervisor_notes} onChange={(e) => setForm({ ...form, supervisor_notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rekomendasi Perbaikan</label>
            <textarea rows={2} value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Penilaian</button>
          </div>
        </form>
      </Modal>

      {/* Configure Indicators Modal */}
      <Modal open={indModalOpen} onClose={() => setIndModalOpen(false)} title="Pengaturan Indikator Penilaian 8 SNP">
        <div className="space-y-4">
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 text-xs">
            {data.indicators.map((ind) => (
              <div key={ind.id} className="py-2 flex justify-between gap-3">
                <span><strong className="font-mono-num">{ind.code}</strong> · {ind.title}</span>
                <span className="font-mono-num text-slate-500">Maks {ind.max_score}</span>
              </div>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/snp/indicators', { method: 'POST', body: JSON.stringify(indForm) });
              setIndForm({ ...indForm, code: '', title: '' });
              onToast('success', 'Indikator baru ditambahkan.');
              loadData();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2 border-t border-slate-200 pt-3"
          >
            <select value={indForm.standard_id} onChange={(e) => setIndForm({ ...indForm, standard_id: Number(e.target.value) })} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
              {data.standards.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
            </select>
            <input required placeholder="Kode (mis. SNP-1.3)" value={indForm.code} onChange={(e) => setIndForm({ ...indForm, code: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
            <input required placeholder="Nama indikator" value={indForm.title} onChange={(e) => setIndForm({ ...indForm, title: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-3 py-2 text-xs font-semibold text-white">Tambah Indikator</button>
          </form>
        </div>
      </Modal>
    </div>
  );
}

// ==========================================
// MODULE E: 6 INDIKATOR RAPOR PENDIDIKAN
// ==========================================
interface RaporPayload {
  indicators: Array<{ id: number; code: string; name: string; description: string }>;
  schools: Array<{ id: number; name: string }>;
  assessments: Array<{
    id: number;
    school_id: number;
    school_name: string;
    indicator_code: string;
    indicator_name: string;
    score: number;
    previous_score: number | null;
    delta: number | null;
    trend: 'naik' | 'turun' | 'stabil' | 'baru';
    category: string;
    data_source: string;
    supervisor_notes: string;
    recommendation: string;
  }>;
  chartData: Array<{ code: string; name: string; shortName: string; score: number; previousScore: number }>;
  strongestIndicator: { name: string; score: number } | null;
  weakestIndicator: { name: string; score: number } | null;
  schoolRanking: Array<{ id: number; name: string; avgScore: number; category: string; byCode: Record<string, number> }>;
}

export function RaporPendidikanModule({
  user,
  onToast,
}: {
  user: AuthUser;
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [schoolId, setSchoolId] = useState(0);
  const [year, setYear] = useState(2026);
  const [data, setData] = useState<RaporPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    school_id: 0,
    indicator_id: 0,
    year: 2026,
    score: 80,
    previous_score: '',
    data_source: 'input_pengguna',
    supervisor_notes: '',
    recommendation: '',
  });

  const perms = user.permissions.rapor_pendidikan || { can_view: true, can_create: false };

  function loadData() {
    setLoading(true);
    apiRequest<RaporPayload>(`/api/rapor?schoolId=${schoolId}&year=${year}`)
      .then((res) => {
        setData(res);
        if (!form.school_id && res.schools[0]) {
          setForm((p) => ({
            ...p,
            school_id: user.school_id || res.schools[0].id,
            indicator_id: res.indicators[0]?.id || 1,
          }));
        }
      })
      .catch((err) => onToast('error', err instanceof Error ? err.message : 'Gagal memuat Rapor Pendidikan.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
  }, [schoolId, year]);

  if (loading && !data) return <LoadingSkeleton rows={6} />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Pemetaan 6 Indikator Rapor Pendidikan</h2>
          <p className="mt-1 text-xs text-slate-600">
            A.1 Literasi · A.2 Numerasi · A.3 Karakter · D.1 Kualitas Pembelajaran · D.4 Iklim Keamanan · D.8 Iklim Kebhinekaan. Sumber data dibedakan antara Aktual, Input Pengguna, dan Demonstrasi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select aria-label="Filter Sekolah Rapor" value={schoolId} onChange={(e) => setSchoolId(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
            <option value={0}>Semua Sekolah Binaan</option>
            {data.schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select aria-label="Filter Tahun Rapor" value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
            <option value={2026}>Tahun 2026</option>
            <option value={2025}>Tahun 2025</option>
          </select>
          {perms.can_create && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163560]">
              <Plus className="h-3.5 w-3.5" />
              <span>Input Skor Rapor</span>
            </button>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#0B1F3A]/20 bg-[#EAF0F8]/70 p-4">
          <p className="text-xs font-semibold text-[#0B1F3A]">Indikator Paling Kuat</p>
          <p className="mt-1 font-display text-base font-bold text-[#0B1F3A]">
            {data.strongestIndicator ? `${data.strongestIndicator.name} (${data.strongestIndicator.score})` : '-'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5A913]/45 bg-[#FEF6D8]/70 p-4">
          <p className="text-xs font-semibold text-[#7A4F00]">Indikator Paling Perlu Ditingkatkan</p>
          <p className="mt-1 font-display text-base font-bold text-[#0B1F3A]">
            {data.weakestIndicator ? `${data.weakestIndicator.name} (${data.weakestIndicator.score})` : '-'}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">Grafik Capaian 6 Indikator ({year} vs {year - 1})</h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-10} textAnchor="end" height={48} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="score" name={`Skor ${year}`} fill="#0B1F3A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="previousScore" name={`Skor ${year - 1}`} fill="#E5A913" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Tabel Perbandingan & Peringkat Antarsekolah</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Peringkat</th>
                <th className="px-3 py-2.5">Sekolah</th>
                {data.indicators.map((i) => <th key={i.code} className="px-2 py-2.5 text-right font-mono-num">{i.code}</th>)}
                <th className="px-3 py-2.5 text-right">Rata-rata</th>
                <th className="px-3 py-2.5">Kategori</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.schoolRanking.map((r, idx) => (
                <tr key={r.id}>
                  <td className="px-3 py-2.5 font-mono-num font-bold">#{idx + 1}</td>
                  <td className="px-3 py-2.5 font-medium text-[#0B1F3A]">{r.name}</td>
                  {data.indicators.map((i) => <td key={i.code} className="px-2 py-2.5 text-right font-mono-num">{r.byCode[i.code] ?? '-'}</td>)}
                  <td className="px-3 py-2.5 text-right font-mono-num font-bold text-[#0B1F3A]">{r.avgScore}</td>
                  <td className="px-3 py-2.5"><StatusText status={r.category} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Delta Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Perubahan Skor & Rekomendasi</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Sekolah</th>
                <th className="px-4 py-2.5">Indikator</th>
                <th className="px-4 py-2.5 text-right">Skor</th>
                <th className="px-4 py-2.5 text-right">Delta</th>
                <th className="px-4 py-2.5">Sumber Data</th>
                <th className="px-4 py-2.5">Rekomendasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.assessments.slice(0, 30).map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 font-medium text-[#0B1F3A]">{a.school_name}</td>
                  <td className="px-4 py-2.5">{a.indicator_code} · {a.indicator_name}</td>
                  <td className="px-4 py-2.5 text-right font-mono-num font-bold">{a.score}</td>
                  <td className="px-4 py-2.5 text-right font-mono-num">
                    {a.delta === null ? (
                      <span className="text-slate-400">Baru</span>
                    ) : a.trend === 'naik' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold"><TrendingUp className="h-3.5 w-3.5" /> +{a.delta}</span>
                    ) : a.trend === 'turun' ? (
                      <span className="inline-flex items-center gap-1 text-rose-700 font-semibold"><TrendingDown className="h-3.5 w-3.5" /> {a.delta}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-600"><Minus className="h-3.5 w-3.5" /> 0</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{a.data_source}</td>
                  <td className="px-4 py-2.5 text-slate-600">{a.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Input Skor Indikator Rapor Pendidikan">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiRequest('/api/rapor/assessments', { method: 'POST', body: JSON.stringify(form) });
              onToast('success', 'Skor Rapor Pendidikan berhasil disimpan.');
              setModalOpen(false);
              loadData();
            } catch (err) {
              onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan skor Rapor.');
            }
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sekolah *</label>
              <select value={form.school_id} onChange={(e) => setForm({ ...form, school_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                {data.schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Indikator Rapor *</label>
              <select value={form.indicator_id} onChange={(e) => setForm({ ...form, indicator_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                {data.indicators.map((i) => <option key={i.id} value={i.id}>{i.code} · {i.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tahun</label>
              <input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Skor (0–100) *</label>
              <input type="number" step="0.1" min={0} max={100} required value={form.score} onChange={(e) => setForm({ ...form, score: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Skor Tahun Sebelumnya (opsional)</label>
              <input type="number" step="0.1" value={form.previous_score} onChange={(e) => setForm({ ...form, previous_score: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sumber Data</label>
              <select value={form.data_source} onChange={(e) => setForm({ ...form, data_source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="input_pengguna">Input Pengguna</option>
                <option value="aktual">Data Aktual Rapor</option>
                <option value="demonstrasi">Data Demonstrasi</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Catatan Pengawas</label>
            <textarea rows={2} value={form.supervisor_notes} onChange={(e) => setForm({ ...form, supervisor_notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rekomendasi Perbaikan</label>
            <textarea rows={2} value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Skor</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==========================================
// MODULE I: MONITORING PROGRES SEKOLAH
// ==========================================
interface ProgressItem {
  id: number;
  name: string;
  status: string;
  level: string;
  district: string;
  programSekolahPct: number;
  peningkatanMutuPct: number;
  tindakLanjutPct: number;
  pemenuhanDokumenPct: number;
  programPrioritasPct: number;
  totalProgresPct: number;
  emptyDimensions: string[];
  unresolvedCount: number;
  unresolvedIssues: Array<{ finding_summary: string; target_date: string; status: string }>;
  recommendation: string;
}

export function MonitoringProgressModule() {
  const [year, setYear] = useState(2026);
  const [schoolId, setSchoolId] = useState(0);
  const [formula, setFormula] = useState('');
  const [items, setItems] = useState<ProgressItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ formula: string; items: ProgressItem[] }>(`/api/progress?year=${year}&schoolId=${schoolId}`)
      .then((res) => {
        setFormula(res.formula);
        setItems(res.items);
      })
      .finally(() => setLoading(false));
  }, [year, schoolId]);

  if (loading && !items.length) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Monitoring Progres Sekolah Binaan</h2>
          <p className="mt-1 text-xs text-slate-600">{formula}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <select aria-label="Filter Sekolah Progres" value={schoolId} onChange={(e) => setSchoolId(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
            <option value={0}>Semua Sekolah</option>
            {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <select aria-label="Filter Tahun Progres" value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
            <option value={2026}>2026</option>
            <option value={2025}>2025</option>
          </select>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">Perbandingan Progres Gabungan Antarsekolah (%)</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={items}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-10} textAnchor="end" height={45} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="totalProgresPct" name="Progres Gabungan (%)" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {items.map((item) => (
          <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B1F3A]">{item.name}</h3>
                <p className="text-xs text-slate-500">{item.level} · {item.status} · {item.district}</p>
              </div>
              <div className="text-right">
                <span className="font-mono-num text-xl font-bold text-[#9A6B00]">{item.totalProgresPct}%</span>
                <p className="text-[10px] text-slate-500">Progres Komposit</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Progres Program Sekolah', val: item.programSekolahPct, color: 'bg-[#0B1F3A]' },
                { label: 'Peningkatan Mutu (8 SNP & Rapor)', val: item.peningkatanMutuPct, color: 'bg-[#E5A913]' },
                { label: 'Penyelesaian Tindak Lanjut', val: item.tindakLanjutPct, color: 'bg-[#1D4ED8]' },
                { label: 'Kelengkapan Dokumen', val: item.pemenuhanDokumenPct, color: 'bg-[#B45309]' },
                { label: 'Program Prioritas', val: item.programPrioritasPct, color: 'bg-emerald-600' },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-700">{bar.label}</span>
                    <span className="font-mono-num font-semibold text-[#0B1F3A]">{bar.val}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full ${bar.color}`} style={{ width: `${bar.val}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {item.emptyDimensions.length > 0 && (
              <p className="text-[11px] text-slate-500">
                Dimensi belum memiliki data (dihitung 0%): {item.emptyDimensions.join(', ')}
              </p>
            )}

            <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
              <p className="font-semibold text-[#0B1F3A]">
                Masalah Belum Diselesaikan ({item.unresolvedCount})
              </p>
              {item.unresolvedIssues.length === 0 ? (
                <p className="text-slate-500">Tidak ada tunggakan tindak lanjut supervisi.</p>
              ) : (
                <ul className="space-y-1 text-slate-600">
                  {item.unresolvedIssues.map((iss, i) => (
                    <li key={i}>
                      • {iss.finding_summary} <span className="font-mono-num text-[11px] text-slate-500">(Target: {formatDateID(iss.target_date)})</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-[#9A6B00] pt-1">
                <strong>Rekomendasi Pendampingan:</strong> {item.recommendation}
              </p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
