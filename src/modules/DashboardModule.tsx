import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  ArrowUpRight,
  Calendar,
  Clock,
  AlertCircle,
  School as SchoolIcon,
  Landmark,
  Building2,
  UserCheck,
  Users,
  GraduationCap,
  Award,
  ClipboardList,
  CheckCircle2,
} from 'lucide-react';
import { ModuleKey, School } from '../types';
import { apiRequest } from '../utils/api';
import { formatDateID } from '../utils/qualityMath';
import { LoadingSkeleton, StatusText } from '../components/UiPrimitives';

interface DashboardResponse {
  stats: {
    schoolCount: number;
    negeriCount: number;
    swastaCount: number;
    principalCount: number;
    teacherCount: number;
    studentCount: number;
    avgQualityScore: number;
    workProgramCompletionPct: number;
    totalSupervisions: number;
    unfinishedFollowUps: number;
  };
  qualityTrend: Array<{ year: string; snpAvg: number; raporAvg: number }>;
  workProgramChart: Array<{ name: string; value: number }>;
  followUpChart: Array<{ name: string; value: number }>;
  schoolComparison: Array<{
    id: number;
    name: string;
    shortName: string;
    status: string;
    level: string;
    snpAvg: number;
    raporAvg: number;
    combined: number;
    category: string;
  }>;
  topSchools: Array<{ id: number; name: string; combined: number; category: string; level: string }>;
  needsMentoringSchools: Array<{ id: number; name: string; combined: number; category: string; level: string }>;
  upcomingSchedules: Array<{ id: number; title: string; schedule_date: string; status: string; pic_name: string }>;
  deadlineFollowUps: Array<{ id: number; school_name: string; finding_summary: string; target_date: string; status: string; pic_name: string }>;
  recentActivities: Array<{ id: number; user_name: string; action: string; details: string; created_at: string }>;
  priorityPrograms: Array<{ id: number; name: string; progress_pct: number }>;
  latestGoodPractices: Array<{ id: number; title: string; school_name: string; category: string; activity_date: string }>;
  latestAchievements: Array<{ id: number; title: string; school_name: string; level: string; year: number }>;
  latestAnnouncements: Array<{ id: number; title: string; category: string; publish_date: string }>;
}

const CHART_COLORS = ['#0B1F3A', '#E5A913', '#2563EB', '#B45309'];

export function DashboardModule({
  schools,
  onNavigate,
  onOpenSchool,
}: {
  schools: School[];
  onNavigate: (mod: ModuleKey) => void;
  onOpenSchool: (schoolId: number) => void;
}) {
  const [year, setYear] = useState(2026);
  const [schoolId, setSchoolId] = useState(0);
  const [status, setStatus] = useState('');
  const [level, setLevel] = useState('');
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const qs = new URLSearchParams({
      year: String(year),
      schoolId: String(schoolId),
      status,
      level,
    });
    apiRequest<DashboardResponse>(`/api/dashboard?${qs.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, schoolId, status, level]);

  if (loading && !data) {
    return <LoadingSkeleton rows={6} />;
  }
  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {error || 'Data dashboard tidak tersedia.'}
      </div>
    );
  }

  const statCards: Array<{
    label: string;
    value: string | number;
    accent: string;
    icon: React.ComponentType<{ className?: string }>;
    target: ModuleKey;
  }> = [
    { label: 'Sekolah Binaan', value: data.stats.schoolCount, accent: 'bg-[#EAF0F8] text-[#0B1F3A]', icon: SchoolIcon, target: 'profil_sekolah' },
    { label: 'Sekolah Negeri', value: data.stats.negeriCount, accent: 'bg-[#FEF6D8] text-[#9A6B00]', icon: Landmark, target: 'profil_sekolah' },
    { label: 'Sekolah Swasta', value: data.stats.swastaCount, accent: 'bg-[#EAF0F8] text-[#163560]', icon: Building2, target: 'profil_sekolah' },
    { label: 'Kepala Sekolah', value: data.stats.principalCount, accent: 'bg-[#FEF6D8] text-[#9A6B00]', icon: UserCheck, target: 'profil_sekolah' },
    { label: 'Jumlah Guru', value: data.stats.teacherCount, accent: 'bg-[#EAF0F8] text-[#0B1F3A]', icon: Users, target: 'profil_sekolah' },
    { label: 'Peserta Didik', value: data.stats.studentCount, accent: 'bg-[#FEF6D8] text-[#9A6B00]', icon: GraduationCap, target: 'profil_sekolah' },
    { label: 'Rata-rata Mutu', value: `${data.stats.avgQualityScore}`, accent: 'bg-[#0B1F3A] text-[#FACC15]', icon: Award, target: 'mutu_snp' },
    { label: 'Progres Program Kerja', value: `${data.stats.workProgramCompletionPct}%`, accent: 'bg-[#FEF6D8] text-[#9A6B00]', icon: ClipboardList, target: 'program_kerja' },
    { label: 'Supervisi Terlaksana', value: data.stats.totalSupervisions, accent: 'bg-[#EAF0F8] text-[#0B1F3A]', icon: CheckCircle2, target: 'supervisi_manajerial' },
    { label: 'Tindak Lanjut Terbuka', value: data.stats.unfinishedFollowUps, accent: 'bg-[#FEF6D8] text-[#B45309]', icon: AlertCircle, target: 'supervisi_manajerial' },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Filter Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
            Ringkasan Kondisi Mutu dan Supervisi Wilayah Binaan
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Seluruh metrik, grafik perkembangan mutu, dan daftar tindak lanjut dihitung langsung dari basis data sistem. Klik kartu statistik untuk meninjau rincian modul.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-100">
          <label className="text-[11px] font-medium text-slate-600">
            Tahun
            <select
              aria-label="Filter Tahun"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B1F3A]"
            >
              <option value={2026}>2026</option>
              <option value={2025}>2025</option>
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Sekolah
            <select
              aria-label="Filter Sekolah"
              value={schoolId}
              onChange={(e) => setSchoolId(Number(e.target.value))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B1F3A]"
            >
              <option value={0}>Semua Sekolah</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Status
            <select
              aria-label="Filter Status Sekolah"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B1F3A]"
            >
              <option value="">Semua Status</option>
              <option value="Negeri">Negeri</option>
              <option value="Swasta">Swasta</option>
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Jenjang
            <select
              aria-label="Filter Jenjang"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B1F3A]"
            >
              <option value="">Semua Jenjang</option>
              <option value="SD">SD</option>
              <option value="SMP">SMP</option>
              <option value="SMA">SMA</option>
              <option value="SMK">SMK</option>
            </select>
          </label>
        </div>
      </section>

      {/* 10 Stat Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5" data-testid="dashboard-stat-grid">
        {statCards.map((card) => {
          const CardIcon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#0B1F3A]/40 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${card.accent}`}>
                  <CardIcon className="h-4 w-4" />
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0B1F3A] transition-colors" />
              </div>
              <p className="mt-3 font-mono-num text-2xl font-bold text-[#0B1F3A]">{card.value}</p>
              <p className="mt-1 text-xs font-medium text-slate-600 truncate">{card.label}</p>
            </button>
          );
        })}
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Perkembangan Mutu Sekolah</h3>
              <p className="text-xs text-slate-500">Perbandingan rata-rata 8 SNP dan Rapor Pendidikan</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('mutu_snp')}
              className="text-xs font-medium text-[#9A6B00] hover:underline whitespace-nowrap"
            >
              Rincian SNP
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.qualityTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="snpAvg" name="Rata-rata 8 SNP" stroke="#0B1F3A" fill="#EAF0F8" strokeWidth={2} />
                <Area type="monotone" dataKey="raporAvg" name="Rapor Pendidikan" stroke="#D99B00" fill="#FEF6D8" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Perbandingan Capaian Mutu Antarsekolah</h3>
              <p className="text-xs text-slate-500">Skor komposit tahun {year}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rapor_pendidikan')}
              className="text-xs font-medium text-[#9A6B00] hover:underline whitespace-nowrap"
            >
              Buka Rapor
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.schoolComparison} margin={{ top: 6, right: 10, left: -8, bottom: 14 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 10 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={52}
                  tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="snpAvg" name="8 SNP" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="raporAvg" name="Rapor Pendidikan" fill="#E5A913" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Secondary Charts + Top & Priority Schools */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Progres Program Kerja</h3>
          <p className="text-xs text-slate-500 mb-3">Distribusi status agenda pengawas</p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.workProgramChart} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" width={128} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="value" name="Jumlah" fill="#0B1F3A" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Status Tindak Lanjut</h3>
          <p className="text-xs text-slate-500 mb-3">Tindak lanjut supervisi manajerial & akademik</p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.followUpChart} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={38} outerRadius={64} paddingAngle={3}>
                  {data.followUpChart.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Capaian Terbaik</h3>
            <button type="button" onClick={() => onNavigate('monitoring_progres')} className="text-xs font-medium text-[#9A6B00] hover:underline">
              Semua
            </button>
          </div>
          <div className="space-y-3">
            {data.topSchools.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSchool(s.id)}
                className="w-full flex items-center justify-between rounded-lg border border-slate-100 bg-[#F5F7FB] px-3 py-2.5 text-left hover:border-[#0B1F3A]/40"
              >
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold text-[#0B1F3A] truncate">{s.name}</p>
                  <p className="text-[11px] text-slate-500">{s.level} · {s.category}</p>
                </div>
                <span className="font-mono-num text-sm font-bold text-[#0B1F3A] shrink-0">{s.combined}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Perlu Pendampingan</h3>
            <button type="button" onClick={() => onNavigate('peta')} className="text-xs font-medium text-[#9A6B00] hover:underline">
              Lihat Peta
            </button>
          </div>
          <div className="space-y-3">
            {data.needsMentoringSchools.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSchool(s.id)}
                className="w-full flex items-center justify-between rounded-lg border border-[#E5A913]/35 bg-[#FEF6D8] px-3 py-2.5 text-left hover:border-[#D99B00]"
              >
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold text-[#0B1F3A] truncate">{s.name}</p>
                  <p className="text-[11px] text-slate-600">{s.level} · {s.category}</p>
                </div>
                <span className="font-mono-num text-sm font-bold text-[#7A4F00] shrink-0">{s.combined}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Operational Lists Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Upcoming Schedules */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#9A6B00]" />
              <span>Daftar Kegiatan Terdekat</span>
            </h3>
            <button type="button" onClick={() => onNavigate('program_kerja')} className="text-xs font-medium text-[#9A6B00] hover:underline">
              Kelola
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.upcomingSchedules.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">Semua agenda program kerja telah selesai.</p>
            ) : (
              data.upcomingSchedules.map((w) => (
                <div key={w.id} className="py-2.5">
                  <p className="text-xs font-semibold text-[#0B1F3A]">{w.title}</p>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono-num">{formatDateID(w.schedule_date)} · {w.pic_name}</span>
                    <StatusText status={w.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Follow-up Deadlines */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <span>Tindak Lanjut Mendekati Tenggat</span>
            </h3>
            <button type="button" onClick={() => onNavigate('supervisi_manajerial')} className="text-xs text-[#9A6B00] hover:underline">
              Detail
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.deadlineFollowUps.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">Tidak ada tindak lanjut terbuka.</p>
            ) : (
              data.deadlineFollowUps.map((f) => (
                <div key={f.id} className="py-2.5">
                  <p className="text-xs font-semibold text-[#0B1F3A]">{f.school_name}</p>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-1">{f.finding_summary}</p>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono-num">Tenggat: {formatDateID(f.target_date)}</span>
                    <StatusText status={f.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activities */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#1D4ED8]" />
              <span>Aktivitas Sistem Terbaru</span>
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentActivities.map((a) => (
              <div key={a.id} className="py-2.5">
                <p className="text-xs text-[#0B1F3A]">{a.details}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {a.user_name} · <span className="font-mono-num">{formatDateID(a.created_at)}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Highlights: Priority Programs, Good Practices, Achievements, Announcements */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Program Prioritas</h3>
            <button type="button" onClick={() => onNavigate('program_prioritas')} className="text-xs text-[#9A6B00] hover:underline">
              12 Program
            </button>
          </div>
          <div className="space-y-2.5">
            {data.priorityPrograms.map((p) => (
              <div key={p.id}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-700 truncate pr-2">{p.name}</span>
                  <span className="font-mono-num font-semibold text-[#0B1F3A]">{p.progress_pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-[#E5A913]" style={{ width: `${p.progress_pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Praktik Baik Terbaru</h3>
            <button type="button" onClick={() => onNavigate('praktik_baik')} className="text-xs text-[#9A6B00] hover:underline">
              Galeri
            </button>
          </div>
          <div className="space-y-3">
            {data.latestGoodPractices.map((g) => (
              <div key={g.id} className="border-b border-slate-100 pb-2 last:border-0">
                <p className="text-xs font-semibold text-[#0B1F3A] line-clamp-1">{g.title}</p>
                <p className="text-[11px] text-slate-500">{g.school_name} · {g.category}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Prestasi Sekolah</h3>
            <button type="button" onClick={() => onNavigate('prestasi')} className="text-xs text-[#9A6B00] hover:underline">
              Rekap
            </button>
          </div>
          <div className="space-y-3">
            {data.latestAchievements.map((a) => (
              <div key={a.id} className="border-b border-slate-100 pb-2 last:border-0">
                <p className="text-xs font-semibold text-[#0B1F3A] line-clamp-1">{a.title}</p>
                <p className="text-[11px] text-slate-500">{a.school_name} · {a.level} · {a.year}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Informasi Kedinasan</h3>
            <button type="button" onClick={() => onNavigate('informasi_kedinasan')} className="text-xs text-[#9A6B00] hover:underline">
              Semua
            </button>
          </div>
          <div className="space-y-3">
            {data.latestAnnouncements.map((ann) => (
              <div key={ann.id} className="border-b border-slate-100 pb-2 last:border-0">
                <p className="text-xs font-semibold text-[#0B1F3A] line-clamp-1">{ann.title}</p>
                <p className="text-[11px] text-slate-500">{ann.category} · {formatDateID(ann.publish_date)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
