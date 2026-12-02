import React, { useEffect, useState } from 'react';
import { Plus, Calendar, List, GitCommitHorizontal, CheckCircle2, Printer, Upload, Settings2 } from 'lucide-react';
import { AuthUser, School } from '../types';
import { apiRequest, uploadFile } from '../utils/api';
import { formatDateID } from '../utils/qualityMath';
import { LoadingSkeleton, Modal, StatusText } from '../components/UiPrimitives';

// ==========================================
// MODULE F: PROGRAM KERJA & 4 SIKLUS PENDAMPINGAN
// ==========================================
interface WorkProgram {
  id: number;
  title: string;
  objective: string;
  target_schools: string;
  schedule_date: string;
  end_date: string | null;
  success_indicator: string;
  target_achievement: string;
  pic_name: string;
  progress_pct: number;
  status: string;
}

interface MentoringCycle {
  id: number;
  cycle_number: number;
  cycle_name: string;
  school_id: number;
  school_name: string;
  priority_order: number;
  readiness_level: string;
  support_needed: string;
  strategy_name: string;
  method_name: string;
  schedule_date: string;
  notes: string;
  recommendations: string;
  report_summary: string;
  follow_up_plan: string;
  status: string;
}

interface StrategyItem {
  id: number;
  name: string;
  description: string;
}

export function WorkProgramModule({
  user,
  schools,
  onToast,
}: {
  user: AuthUser;
  schools: School[];
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [viewMode, setViewMode] = useState<'cycles' | 'list' | 'calendar' | 'timeline'>('cycles');
  const [activeCycle, setActiveCycle] = useState(1);
  const [programs, setPrograms] = useState<WorkProgram[]>([]);
  const [cycles, setCycles] = useState<MentoringCycle[]>([]);
  const [activities, setActivities] = useState<Array<{ id: number; cycle_id: number; title: string; activity_date: string; constraints_found: string; strengthening_notes: string; progress_notes: string }>>([]);
  const [strategies, setStrategies] = useState<StrategyItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [wpModal, setWpModal] = useState(false);
  const [cycleModal, setCycleModal] = useState(false);
  const [stratModal, setStratModal] = useState(false);
  const [actModalCycleId, setActModalCycleId] = useState<number | null>(null);

  const [wpForm, setWpForm] = useState({
    title: '',
    objective: '',
    target_schools: 'Semua Sekolah Binaan',
    schedule_date: '2026-12-15',
    end_date: '2026-12-20',
    success_indicator: '',
    target_achievement: '',
    pic_name: user.name,
    progress_pct: 0,
    status: 'Belum Dimulai',
  });

  const [cycleForm, setCycleForm] = useState({
    cycle_number: 1,
    school_id: schools[0]?.id || 1,
    priority_order: 1,
    readiness_level: 'Sedang',
    support_needed: '',
    strategy_name: 'Penyemai Perubahan',
    method_name: 'Pendampingan',
    schedule_date: '2026-12-10',
    notes: '',
    recommendations: '',
    report_summary: '',
    follow_up_plan: '',
    status: 'Sedang Berlangsung',
  });

  const [actForm, setActForm] = useState({ title: '', activity_date: '2026-12-05', constraints_found: '', strengthening_notes: '', progress_notes: '' });
  const [editStrategies, setEditStrategies] = useState<StrategyItem[]>([]);

  const perms = user.permissions.program_kerja || { can_view: true, can_create: false, can_edit: false, can_delete: false, can_validate: false };

  function loadData() {
    setLoading(true);
    apiRequest<{
      programs: WorkProgram[];
      cycles: MentoringCycle[];
      activities: Array<{ id: number; cycle_id: number; title: string; activity_date: string; constraints_found: string; strengthening_notes: string; progress_notes: string }>;
      strategies: StrategyItem[];
    }>('/api/work-programs?year=2026')
      .then((res) => {
        setPrograms(res.programs);
        setCycles(res.cycles);
        setActivities(res.activities);
        setStrategies(res.strategies);
        setEditStrategies(res.strategies);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
  }, []);

  if (loading && !programs.length) return <LoadingSkeleton rows={6} />;

  const cycleTitles = [
    { num: 1, title: '1. Perencanaan Pendampingan Satuan Pendidikan' },
    { num: 2, title: '2. Pendampingan terhadap Perencanaan Program' },
    { num: 3, title: '3. Pendampingan Pelaksanaan Program' },
    { num: 4, title: '4. Pelaporan Hasil Pendampingan' },
  ];

  const filteredCycles = cycles.filter((c) => c.cycle_number === activeCycle);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Program Kerja Pengawas & 4 Siklus Pendampingan</h2>
          <p className="mt-1 text-xs text-slate-600">
            Pengelolaan rencana kerja satu tahun serta empat siklus pendampingan satuan pendidikan dan 6 strategi pendampingan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { key: 'cycles', label: '4 Siklus', icon: GitCommitHorizontal },
              { key: 'list', label: 'Daftar Program', icon: List },
              { key: 'calendar', label: 'Kalender', icon: Calendar },
              { key: 'timeline', label: 'Timeline', icon: CheckCircle2 },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setViewMode(tab.key as typeof viewMode)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === tab.key ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          {perms.can_validate && (
            <button
              type="button"
              onClick={() => setStratModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>6 Strategi</span>
            </button>
          )}
          {perms.can_create && (
            <button
              type="button"
              onClick={() => setWpModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163560]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Program Kerja</span>
            </button>
          )}
        </div>
      </section>

      {viewMode === 'cycles' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {cycleTitles.map((c) => (
              <button
                key={c.num}
                type="button"
                onClick={() => setActiveCycle(c.num)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  activeCycle === c.num
                    ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                    : 'border-slate-200 bg-white text-[#0B1F3A] hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-bold">{c.title}</p>
                <p className={`mt-1 text-[11px] ${activeCycle === c.num ? 'text-[#FACC15]' : 'text-slate-500'}`}>
                  {cycles.filter((x) => x.cycle_number === c.num).length} sekolah terjadwal
                </p>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                  {cycleTitles[activeCycle - 1].title}
                </h3>
                <p className="text-xs text-slate-600">
                  Metode pendampingan: Pembinaan · Pendampingan · Pelatihan · Fasilitasi · Konsultasi
                </p>
              </div>
              {perms.can_create && (
                <button
                  type="button"
                  onClick={() => {
                    setCycleForm((p) => ({ ...p, cycle_number: activeCycle, school_id: schools[0]?.id || 1 }));
                    setCycleModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A913] px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-[#D99B00]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Rencana Siklus {activeCycle}</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              {filteredCycles.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">Belum ada rencana pendampingan pada siklus ini.</p>
              ) : (
                filteredCycles.map((mc) => {
                  const cycActs = activities.filter((a) => a.cycle_id === mc.id);
                  return (
                    <div key={mc.id} className="rounded-xl border border-slate-200 bg-[#F5F7FB]/70 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#0B1F3A]">
                            Prioritas #{mc.priority_order} · {mc.school_name}
                          </p>
                          <p className="text-xs text-slate-600">
                            Kesiapan: {mc.readiness_level} · Strategi: <strong>{mc.strategy_name}</strong> · Metode: {mc.method_name} · Jadwal: <span className="font-mono-num">{formatDateID(mc.schedule_date)}</span>
                          </p>
                        </div>
                        <StatusText status={mc.status} />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 bg-white rounded-lg border border-slate-200 p-3">
                        <div><strong>Kebutuhan Dukungan:</strong> {mc.support_needed || '-'}</div>
                        <div><strong>Rekomendasi:</strong> {mc.recommendations || '-'}</div>
                        <div><strong>Catatan / Laporan:</strong> {mc.report_summary || mc.notes || '-'}</div>
                        <div><strong>Rencana Tindak Lanjut:</strong> {mc.follow_up_plan || '-'}</div>
                      </div>
                      <div className="pt-1">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-semibold text-[#0B1F3A]">Dokumentasi Kegiatan Siklus ({cycActs.length})</span>
                          {perms.can_create && (
                            <button
                              type="button"
                              onClick={() => setActModalCycleId(mc.id)}
                              className="text-xs font-medium text-[#9A6B00] hover:underline"
                            >
                              + Catat Kegiatan
                            </button>
                          )}
                        </div>
                        {cycActs.map((act) => (
                          <div key={act.id} className="text-xs text-slate-600 border-t border-slate-200 py-1.5">
                            <span className="font-semibold text-[#0B1F3A]">{act.title}</span> ({formatDateID(act.activity_date)}) — {act.progress_notes} {act.constraints_found ? `· Kendala: ${act.constraints_found}` : ''}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'list' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3">Program Kerja</th>
                  <th className="px-4 py-3">Sasaran</th>
                  <th className="px-4 py-3">Jadwal</th>
                  <th className="px-4 py-3">Penanggung Jawab</th>
                  <th className="px-4 py-3 text-right">Progres</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {programs.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0B1F3A]">{p.title}</p>
                      <p className="text-[11px] text-slate-500">{p.objective}</p>
                    </td>
                    <td className="px-4 py-3">{p.target_schools}</td>
                    <td className="px-4 py-3 font-mono-num whitespace-nowrap">{formatDateID(p.schedule_date)}</td>
                    <td className="px-4 py-3">{p.pic_name}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold">{p.progress_pct}%</td>
                    <td className="px-4 py-3">
                      {perms.can_edit ? (
                        <select
                          aria-label={`Ubah status ${p.title}`}
                          value={p.status}
                          onChange={async (e) => {
                            const newStatus = e.target.value;
                            const newPct = newStatus === 'Selesai' ? 100 : p.progress_pct;
                            await apiRequest(`/api/work-programs/${p.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ ...p, status: newStatus, progress_pct: newPct }),
                            });
                            loadData();
                          }}
                          className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                        >
                          <option value="Belum Dimulai">Belum Dimulai</option>
                          <option value="Sedang Berlangsung">Sedang Berlangsung</option>
                          <option value="Selesai">Selesai</option>
                          <option value="Tertunda">Tertunda</option>
                        </select>
                      ) : (
                        <StatusText status={p.status} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewMode === 'calendar' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-4">Kalender Agenda Program Kerja 2026</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 12 }).map((_, mIdx) => {
              const monthNum = String(mIdx + 1).padStart(2, '0');
              const monthName = new Date(2026, mIdx, 1).toLocaleDateString('id-ID', { month: 'long' });
              const items = programs.filter((p) => p.schedule_date.startsWith(`2026-${monthNum}`));
              return (
                <div key={monthNum} className="rounded-lg border border-slate-200 p-3 bg-[#F5F7FB]/40">
                  <p className="text-xs font-bold text-[#0B1F3A] capitalize mb-2">{monthName} 2026</p>
                  {items.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Tidak ada agenda terjadwal</p>
                  ) : (
                    items.map((it) => (
                      <div key={it.id} className="mb-1.5 rounded bg-white border border-slate-200 p-2 text-[11px]">
                        <p className="font-semibold text-[#0B1F3A]">{it.title}</p>
                        <p className="text-slate-500 font-mono-num">{formatDateID(it.schedule_date)} · {it.status}</p>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'timeline' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Timeline & Laporan Progres Program Kerja</h3>
          <div className="space-y-4">
            {programs.map((p) => (
              <div key={p.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <p className="text-sm font-bold text-[#0B1F3A]">{p.title}</p>
                    <p className="text-xs text-slate-500 font-mono-num">
                      {formatDateID(p.schedule_date)} s.d. {formatDateID(p.end_date)} · Indikator: {p.success_indicator || '-'}
                    </p>
                  </div>
                  <StatusText status={p.status} />
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-[#E5A913]" style={{ width: `${p.progress_pct}%` }} />
                </div>
                <p className="mt-1 text-right font-mono-num text-xs font-bold text-[#0B1F3A]">{p.progress_pct}%</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Work Program Modal */}
      <Modal open={wpModal} onClose={() => setWpModal(false)} title="Tambah Program Kerja Satu Tahun">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/work-programs', { method: 'POST', body: JSON.stringify(wpForm) });
            onToast('success', 'Program kerja berhasil ditambahkan.');
            setWpModal(false);
            loadData();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Judul Program Kerja *</label>
            <input required value={wpForm.title} onChange={(e) => setWpForm({ ...wpForm, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tujuan Program</label>
            <textarea rows={2} value={wpForm.objective} onChange={(e) => setWpForm({ ...wpForm, objective: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sasaran Sekolah</label>
              <input value={wpForm.target_schools} onChange={(e) => setWpForm({ ...wpForm, target_schools: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Penanggung Jawab *</label>
              <input required value={wpForm.pic_name} onChange={(e) => setWpForm({ ...wpForm, pic_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Mulai *</label>
              <input type="date" required value={wpForm.schedule_date} onChange={(e) => setWpForm({ ...wpForm, schedule_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Selesai</label>
              <input type="date" value={wpForm.end_date} onChange={(e) => setWpForm({ ...wpForm, end_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Indikator Keberhasilan</label>
              <input value={wpForm.success_indicator} onChange={(e) => setWpForm({ ...wpForm, success_indicator: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Progres (%)</label>
              <input type="number" min={0} max={100} value={wpForm.progress_pct} onChange={(e) => setWpForm({ ...wpForm, progress_pct: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWpModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Program</button>
          </div>
        </form>
      </Modal>

      {/* Add Mentoring Cycle Modal */}
      <Modal open={cycleModal} onClose={() => setCycleModal(false)} title={`Tambah Rencana Siklus ${cycleForm.cycle_number}`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/mentoring/cycles', { method: 'POST', body: JSON.stringify(cycleForm) });
            onToast('success', 'Rencana siklus pendampingan tersimpan.');
            setCycleModal(false);
            loadData();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sekolah Binaan *</label>
              <select value={cycleForm.school_id} onChange={(e) => setCycleForm({ ...cycleForm, school_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Urutan Prioritas</label>
              <input type="number" min={1} value={cycleForm.priority_order} onChange={(e) => setCycleForm({ ...cycleForm, priority_order: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Strategi Pendampingan (6 Pilihan)</label>
              <select value={cycleForm.strategy_name} onChange={(e) => setCycleForm({ ...cycleForm, strategy_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                {strategies.map((st) => <option key={st.id} value={st.name}>{st.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Metode Pendampingan</label>
              <select value={cycleForm.method_name} onChange={(e) => setCycleForm({ ...cycleForm, method_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="Pembinaan">Pembinaan</option>
                <option value="Pendampingan">Pendampingan</option>
                <option value="Pelatihan">Pelatihan</option>
                <option value="Fasilitasi">Fasilitasi</option>
                <option value="Konsultasi">Konsultasi</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kebutuhan Dukungan</label>
            <textarea rows={2} value={cycleForm.support_needed} onChange={(e) => setCycleForm({ ...cycleForm, support_needed: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rekomendasi & Tindak Lanjut</label>
            <textarea rows={2} value={cycleForm.recommendations} onChange={(e) => setCycleForm({ ...cycleForm, recommendations: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCycleModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan</button>
          </div>
        </form>
      </Modal>

      {/* Log Cycle Activity Modal */}
      <Modal open={actModalCycleId !== null} onClose={() => setActModalCycleId(null)} title="Catat Kegiatan Pendampingan">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/mentoring/activities', {
              method: 'POST',
              body: JSON.stringify({ ...actForm, cycle_id: actModalCycleId }),
            });
            onToast('success', 'Dokumentasi kegiatan pendampingan tercatat.');
            setActModalCycleId(null);
            setActForm({ title: '', activity_date: '2026-12-05', constraints_found: '', strengthening_notes: '', progress_notes: '' });
            loadData();
          }}
          className="space-y-3"
        >
          <input required placeholder="Judul kegiatan pendampingan" value={actForm.title} onChange={(e) => setActForm({ ...actForm, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input type="date" value={actForm.activity_date} onChange={(e) => setActForm({ ...actForm, activity_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Kendala yang ditemukan" value={actForm.constraints_found} onChange={(e) => setActForm({ ...actForm, constraints_found: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Penguatan & kemajuan" value={actForm.progress_notes} onChange={(e) => setActForm({ ...actForm, progress_notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActModalCycleId(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Kegiatan</button>
          </div>
        </form>
      </Modal>

      {/* Configure 6 Strategies Modal */}
      <Modal open={stratModal} onClose={() => setStratModal(false)} title="Konfigurasi 6 Strategi Pendampingan (Administrator)">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/settings/mentoring-strategies', {
              method: 'PUT',
              body: JSON.stringify({ strategies: editStrategies }),
            });
            onToast('success', 'Konfigurasi 6 strategi pendampingan diperbarui.');
            setStratModal(false);
            loadData();
          }}
          className="space-y-3"
        >
          <p className="text-xs text-slate-600">
            Dua strategi awal telah terisi (Penyemai Perubahan dan Perubahan Berkelanjutan). Silakan lengkapi atau sesuaikan keempat strategi lainnya sesuai kebijakan pengawasan Anda.
          </p>
          {editStrategies.map((st, idx) => (
            <div key={st.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
              <label className="block text-[11px] font-semibold text-[#0B1F3A]">Strategi {idx + 1}</label>
              <input
                required
                value={st.name}
                onChange={(e) => {
                  const next = [...editStrategies];
                  next[idx] = { ...next[idx], name: e.target.value };
                  setEditStrategies(next);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <input
                value={st.description}
                onChange={(e) => {
                  const next = [...editStrategies];
                  next[idx] = { ...next[idx], description: e.target.value };
                  setEditStrategies(next);
                }}
                placeholder="Deskripsi strategi"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStratModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Strategi</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==========================================
// MODULE G & H: SUPERVISI MANAJERIAL & AKADEMIK
// ==========================================
export function SupervisionModule({
  mode,
  user,
  schools,
  onToast,
}: {
  mode: 'manajerial' | 'akademik';
  user: AuthUser;
  schools: School[];
  onToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [followUps, setFollowUps] = useState<Array<Record<string, unknown>>>([]);
  const [instruments, setInstruments] = useState<Array<{ id: number; title: string; aspects_json: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [fuModalOpen, setFuModalOpen] = useState(false);

  const [form, setForm] = useState({
    school_id: schools[0]?.id || 1,
    principal_name: schools[0]?.principal_name || '',
    teacher_name: '',
    subject_name: '',
    supervision_kind: mode === 'manajerial' ? 'Supervisi Manajemen Berbasis Sekolah' : 'Observasi Pembelajaran Kelas',
    execution_date: '2026-12-02',
    aspects_observed: '',
    instrument_id: 0,
    instrument_name: '',
    observation_results: '',
    score: 82,
    strengths: '',
    improvement_areas: '',
    competency_recommendation: '',
    findings: '',
    recommendations: '',
    supervisor_notes: '',
    documentation_url: '',
  });

  const [fuForm, setFuForm] = useState({
    supervision_category: mode,
    supervision_id: 0,
    school_id: schools[0]?.id || 1,
    finding_summary: '',
    recommendation_summary: '',
    pic_name: '',
    target_date: '2026-12-20',
    status: 'Belum Ditindaklanjuti',
  });

  const permKey = mode === 'manajerial' ? 'supervisi_manajerial' : 'supervisi_akademik';
  const perms = user.permissions[permKey] || { can_view: true, can_create: false, can_validate: false };

  function loadAll() {
    setLoading(true);
    const endpoint = mode === 'manajerial' ? '/api/supervisions/managerial' : '/api/supervisions/academic';
    Promise.all([
      apiRequest<{ items: Array<Record<string, unknown>> }>(endpoint),
      apiRequest<{ items: Array<Record<string, unknown>> }>(`/api/follow-ups?category=${mode}`),
      apiRequest<{ instruments: Array<{ id: number; title: string; aspects_json: string }> }>(`/api/supervisions/instruments?type=${mode}`),
    ])
      .then(([supRes, fuRes, instRes]) => {
        setItems(supRes.items);
        setFollowUps(fuRes.items);
        setInstruments(instRes.instruments);
        if (instRes.instruments[0]) {
          setForm((p) => ({
            ...p,
            instrument_id: instRes.instruments[0].id,
            instrument_name: instRes.instruments[0].title,
            aspects_observed: JSON.parse(instRes.instruments[0].aspects_json || '[]').join(', '),
          }));
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadAll();
  }, [mode]);

  if (loading && !items.length) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
            {mode === 'manajerial'
              ? 'Monitoring & Supervisi Program Sekolah (Manajerial)'
              : 'Monitoring & Supervisi Pembelajaran (Akademik)'}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {mode === 'manajerial'
              ? 'Supervisi tata kelola sekolah, RKT/RKAS, dan program sekolah bersama kepala sekolah serta tindak lanjutnya.'
              : 'Observasi proses pembelajaran guru di kelas, kekuatan pembelajaran, area pengembangan kompetensi, serta tindak lanjut.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak Hasil</span>
          </button>
          {perms.can_create && (
            <>
              <button
                type="button"
                onClick={() => setFuModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A913]/60 bg-[#FEF6D8] px-3 py-2 text-xs font-semibold text-[#7A4F00] hover:bg-[#FDEBA8]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Tindak Lanjut</span>
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163560]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{mode === 'manajerial' ? 'Input Supervisi Program' : 'Input Observasi Pembelajaran'}</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Supervision Records */}
      <section className="space-y-3">
        {items.map((item) => (
          <div key={String(item.id)} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                  {String(item.school_name)} — {mode === 'akademik' ? `${String(item.teacher_name)} (${String(item.subject_name || 'Umum')})` : String(item.supervision_kind)}
                </h3>
                <p className="text-xs text-slate-500">
                  Kepala Sekolah: {String(item.principal_name)} · Tanggal: <span className="font-mono-num">{formatDateID(String(item.execution_date))}</span> · Instrumen: {String(item.instrument_name || '-')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-num text-base font-bold text-[#0B1F3A]">
                  Skor: {mode === 'manajerial' ? String(item.score ?? '-') : String(item.learning_score ?? '-')}
                </span>
                {item.is_validated === 1 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Tervalidasi
                  </span>
                ) : perms.can_validate ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const path = mode === 'manajerial' ? `/api/supervisions/managerial/${item.id}/validate` : `/api/supervisions/academic/${item.id}/validate`;
                      await apiRequest(path, { method: 'PUT' });
                      onToast('success', 'Hasil supervisi divalidasi.');
                      loadAll();
                    }}
                    className="rounded border border-[#0B1F3A] px-2.5 py-1 text-xs font-semibold text-[#0B1F3A]"
                  >
                    Validasi
                  </button>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-[#F5F7FB] rounded-lg p-3.5">
              <div><strong>Aspek Diamati:</strong> {String(item.aspects_observed || '-')}</div>
              <div><strong>Hasil Pengamatan:</strong> {String(item.observation_results || '-')}</div>
              {mode === 'akademik' && (
                <>
                  <div><strong>Kekuatan Pembelajaran:</strong> {String(item.strengths || '-')}</div>
                  <div><strong>Area Perlu Ditingkatkan:</strong> {String(item.improvement_areas || '-')}</div>
                  <div className="md:col-span-2"><strong>Rekomendasi Pengembangan Kompetensi:</strong> {String(item.competency_recommendation || '-')}</div>
                </>
              )}
              <div><strong>Temuan:</strong> {String(item.findings || '-')}</div>
              <div><strong>Rekomendasi Pengawas:</strong> {String(item.recommendations || '-')}</div>
            </div>
          </div>
        ))}
      </section>

      {/* Follow-up Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
            Daftar Tindak Lanjut Supervisi {mode === 'manajerial' ? 'Manajerial' : 'Pembelajaran'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FB] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Sekolah</th>
                <th className="px-4 py-2.5">Temuan & Rekomendasi</th>
                <th className="px-4 py-2.5">Penanggung Jawab</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Status Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {followUps.map((f) => (
                <tr key={String(f.id)}>
                  <td className="px-4 py-2.5 font-medium text-[#0B1F3A]">{String(f.school_name)}</td>
                  <td className="px-4 py-2.5 max-w-md">
                    <p className="text-[#0B1F3A]">{String(f.finding_summary)}</p>
                    <p className="text-[11px] text-slate-500">{String(f.recommendation_summary)}</p>
                  </td>
                  <td className="px-4 py-2.5">{String(f.pic_name)}</td>
                  <td className="px-4 py-2.5 font-mono-num whitespace-nowrap">{formatDateID(String(f.target_date))}</td>
                  <td className="px-4 py-2.5">
                    {user.role_code !== 'dinas' ? (
                      <select
                        aria-label={`Status tindak lanjut ${f.id}`}
                        value={String(f.status)}
                        onChange={async (e) => {
                          await apiRequest(`/api/follow-ups/${f.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ status: e.target.value, proof_url: f.proof_url, completion_notes: f.completion_notes }),
                          });
                          onToast('success', 'Status tindak lanjut diperbarui.');
                          loadAll();
                        }}
                        className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                      >
                        <option value="Belum Ditindaklanjuti">Belum Ditindaklanjuti</option>
                        <option value="Sedang Ditindaklanjuti">Sedang Ditindaklanjuti</option>
                        <option value="Perlu Verifikasi">Perlu Verifikasi</option>
                        <option value="Selesai">Selesai</option>
                      </select>
                    ) : (
                      <StatusText status={String(f.status)} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Input Supervision Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={mode === 'manajerial' ? 'Formulir Supervisi Manajerial' : 'Formulir Observasi Pembelajaran'}
        maxWidth="max-w-3xl"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const endpoint = mode === 'manajerial' ? '/api/supervisions/managerial' : '/api/supervisions/academic';
            const payload =
              mode === 'manajerial'
                ? form
                : { ...form, learning_score: form.score };
            await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(payload) });
            onToast('success', 'Data supervisi berhasil disimpan.');
            setModalOpen(false);
            loadAll();
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sekolah *</label>
              <select
                value={form.school_id}
                onChange={(e) => {
                  const sid = Number(e.target.value);
                  const sc = schools.find((s) => s.id === sid);
                  setForm({ ...form, school_id: sid, principal_name: sc?.principal_name || '' });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kepala Sekolah</label>
              <input value={form.principal_name} onChange={(e) => setForm({ ...form, principal_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            {mode === 'akademik' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Guru Disupervisi *</label>
                  <input required value={form.teacher_name} onChange={(e) => setForm({ ...form, teacher_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran / Kelas</label>
                  <input value={form.subject_name} onChange={(e) => setForm({ ...form, subject_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Supervisi *</label>
              <input required value={form.supervision_kind} onChange={(e) => setForm({ ...form, supervision_kind: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Pelaksanaan *</label>
              <input type="date" required value={form.execution_date} onChange={(e) => setForm({ ...form, execution_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Instrumen Supervisi</label>
              <select
                value={form.instrument_id}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  const ins = instruments.find((i) => i.id === id);
                  setForm({
                    ...form,
                    instrument_id: id,
                    instrument_name: ins?.title || '',
                    aspects_observed: ins ? JSON.parse(ins.aspects_json || '[]').join(', ') : form.aspects_observed,
                  });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {instruments.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Skor Penilaian (0–100)</label>
              <input type="number" min={0} max={100} value={form.score} onChange={(e) => setForm({ ...form, score: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Aspek yang Diamati</label>
            <input value={form.aspects_observed} onChange={(e) => setForm({ ...form, aspects_observed: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Hasil Pengamatan *</label>
            <textarea required rows={2} value={form.observation_results} onChange={(e) => setForm({ ...form, observation_results: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          {mode === 'akademik' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kekuatan Pembelajaran</label>
                <textarea rows={2} value={form.strengths} onChange={(e) => setForm({ ...form, strengths: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Area yang Perlu Ditingkatkan</label>
                <textarea rows={2} value={form.improvement_areas} onChange={(e) => setForm({ ...form, improvement_areas: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Rekomendasi Pengembangan Kompetensi</label>
                <input value={form.competency_recommendation} onChange={(e) => setForm({ ...form, competency_recommendation: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Temuan Supervisi</label>
              <textarea rows={2} value={form.findings} onChange={(e) => setForm({ ...form, findings: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rekomendasi Pengawas</label>
              <textarea rows={2} value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
          </div>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              <span>{form.documentation_url ? 'Dokumentasi terunggah' : 'Unggah Foto / PDF Dokumentasi'}</span>
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const up = await uploadFile(f);
                    setForm({ ...form, documentation_url: up.url });
                  }
                }}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Supervisi</button>
          </div>
        </form>
      </Modal>

      {/* Add Follow-up Modal */}
      <Modal open={fuModalOpen} onClose={() => setFuModalOpen(false)} title="Tambah Rencana Tindak Lanjut">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiRequest('/api/follow-ups', { method: 'POST', body: JSON.stringify(fuForm) });
            onToast('success', 'Tindak lanjut supervisi ditambahkan.');
            setFuModalOpen(false);
            loadAll();
          }}
          className="space-y-3"
        >
          <select value={fuForm.school_id} onChange={(e) => setFuForm({ ...fuForm, school_id: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <textarea required rows={2} placeholder="Ringkasan temuan supervisi *" value={fuForm.finding_summary} onChange={(e) => setFuForm({ ...fuForm, finding_summary: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea rows={2} placeholder="Rekomendasi pengawas" value={fuForm.recommendation_summary} onChange={(e) => setFuForm({ ...fuForm, recommendation_summary: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Penanggung jawab *" value={fuForm.pic_name} onChange={(e) => setFuForm({ ...fuForm, pic_name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input type="date" required value={fuForm.target_date} onChange={(e) => setFuForm({ ...fuForm, target_date: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFuModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white">Simpan Tindak Lanjut</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
