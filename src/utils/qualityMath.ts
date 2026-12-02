export type QualityCategory = 'Baik' | 'Cukup' | 'Perlu Penguatan' | 'Prioritas Pendampingan';

export interface ScaleThreshold {
  baikMin: number;
  cukupMin: number;
  perluPenguatanMin: number;
}

export const DEFAULT_SCALE_THRESHOLD: ScaleThreshold = {
  baikMin: 85,
  cukupMin: 70,
  perluPenguatanMin: 55,
};

export function classifyQualityScore(
  score: number,
  thresholds: ScaleThreshold = DEFAULT_SCALE_THRESHOLD
): QualityCategory {
  if (!Number.isFinite(score) || score < 0) return 'Prioritas Pendampingan';
  if (score >= thresholds.baikMin) return 'Baik';
  if (score >= thresholds.cukupMin) return 'Cukup';
  if (score >= thresholds.perluPenguatanMin) return 'Perlu Penguatan';
  return 'Prioritas Pendampingan';
}

export function formatDateID(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return '-';
  const cleaned = isoOrDate.trim();
  // Match YYYY-MM-DD or YYYY-MM-DDTHH:mm...
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(cleaned);
  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`;
  }
  const d = new Date(cleaned);
  if (Number.isNaN(d.getTime())) return cleaned;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function validateNPSN(npsn: string): boolean {
  return /^\d{8}$/.test((npsn || '').trim());
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidGoogleDriveUrl(url: string): boolean {
  if (!isSafeHttpUrl(url)) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'drive.google.com' || host === 'docs.google.com';
  } catch {
    return false;
  }
}

export interface SchoolProgressInput {
  programScores: number[];
  snpScores: number[];
  raporScores: number[];
  followUpTotal: number;
  followUpCompleted: number;
  documentTotal: number;
  documentCompleted: number;
  priorityProgramScores: number[];
}

export interface SchoolProgressBreakdown {
  programSekolahPct: number;
  peningkatanMutuPct: number;
  tindakLanjutPct: number;
  pemenuhanDokumenPct: number;
  programPrioritasPct: number;
  totalProgresPct: number;
  hasAnyData: boolean;
  emptyDimensions: string[];
}

function averageOrZero(values: number[]): number {
  if (!values.length) return 0;
  const sum = values.reduce((acc, v) => acc + (Number.isFinite(v) ? v : 0), 0);
  return Math.round((sum / values.length) * 10) / 10;
}

/**
 * Menghitung progres komposit sekolah secara transparan dan konsisten.
 * Data kosong bernilai 0% (tidak pernah otomatis dianggap 100%).
 * Rumus: Total = (Program Sekolah + Peningkatan Mutu + Tindak Lanjut + Kelengkapan Dokumen + Program Prioritas) / 5
 */
export function calculateSchoolProgress(input: SchoolProgressInput): SchoolProgressBreakdown {
  const emptyDimensions: string[] = [];

  const programSekolahPct = input.programScores.length > 0 ? averageOrZero(input.programScores) : 0;
  if (input.programScores.length === 0) emptyDimensions.push('Program Sekolah');

  const qualityCombined = [...input.snpScores, ...input.raporScores];
  const peningkatanMutuPct = qualityCombined.length > 0 ? averageOrZero(qualityCombined) : 0;
  if (qualityCombined.length === 0) emptyDimensions.push('Pemetaan Mutu');

  const tindakLanjutPct =
    input.followUpTotal > 0
      ? Math.round((input.followUpCompleted / input.followUpTotal) * 1000) / 10
      : 0;
  if (input.followUpTotal === 0) emptyDimensions.push('Tindak Lanjut Supervisi');

  const pemenuhanDokumenPct =
    input.documentTotal > 0
      ? Math.round((input.documentCompleted / input.documentTotal) * 1000) / 10
      : 0;
  if (input.documentTotal === 0) emptyDimensions.push('Kelengkapan Dokumen');

  const programPrioritasPct =
    input.priorityProgramScores.length > 0 ? averageOrZero(input.priorityProgramScores) : 0;
  if (input.priorityProgramScores.length === 0) emptyDimensions.push('Program Prioritas');

  const totalProgresPct =
    Math.round(
      ((programSekolahPct +
        peningkatanMutuPct +
        tindakLanjutPct +
        pemenuhanDokumenPct +
        programPrioritasPct) /
        5) *
        10
    ) / 10;

  return {
    programSekolahPct,
    peningkatanMutuPct,
    tindakLanjutPct,
    pemenuhanDokumenPct,
    programPrioritasPct,
    totalProgresPct,
    hasAnyData: emptyDimensions.length < 5,
    emptyDimensions,
  };
}

export function computeRaporDelta(currentScore: number, previousScore: number | null): {
  delta: number | null;
  trend: 'naik' | 'turun' | 'stabil' | 'baru';
} {
  if (previousScore === null || !Number.isFinite(previousScore)) {
    return { delta: null, trend: 'baru' };
  }
  const delta = Math.round((currentScore - previousScore) * 100) / 100;
  if (delta > 0.05) return { delta, trend: 'naik' };
  if (delta < -0.05) return { delta, trend: 'turun' };
  return { delta: 0, trend: 'stabil' };
}
