import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyQualityScore,
  formatDateID,
  validateNPSN,
  isSafeHttpUrl,
  isValidGoogleDriveUrl,
  calculateSchoolProgress,
  computeRaporDelta,
} from './qualityMath';

test('classifyQualityScore maps default Indonesian quality bands accurately', () => {
  assert.equal(classifyQualityScore(91.5), 'Baik');
  assert.equal(classifyQualityScore(85), 'Baik');
  assert.equal(classifyQualityScore(74), 'Cukup');
  assert.equal(classifyQualityScore(60), 'Perlu Penguatan');
  assert.equal(classifyQualityScore(48), 'Prioritas Pendampingan');
});

test('classifyQualityScore respects custom administrator thresholds', () => {
  const custom = { baikMin: 90, cukupMin: 75, perluPenguatanMin: 60 };
  assert.equal(classifyQualityScore(87, custom), 'Cukup');
  assert.equal(classifyQualityScore(90, custom), 'Baik');
});

test('formatDateID formats ISO dates to DD-MM-YYYY', () => {
  assert.equal(formatDateID('2026-12-02'), '02-12-2026');
  assert.equal(formatDateID('2026-03-15T08:30:00Z'), '15-03-2026');
  assert.equal(formatDateID(null), '-');
});

test('validateNPSN accepts only 8-digit numeric strings', () => {
  assert.equal(validateNPSN('20109901'), true);
  assert.equal(validateNPSN('2010990'), false);
  assert.equal(validateNPSN('2010ABCD'), false);
});

test('URL and Google Drive validators reject unsafe or mismatched URLs', () => {
  assert.equal(isSafeHttpUrl('https://kemdikbud.go.id'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidGoogleDriveUrl('https://drive.google.com/drive/folders/123'), true);
  assert.equal(isValidGoogleDriveUrl('https://docs.google.com/spreadsheets/d/abc'), true);
  assert.equal(isValidGoogleDriveUrl('http://drive.google.com/drive/folders/123'), false);
  assert.equal(isValidGoogleDriveUrl('https://example.com/drive'), false);
});

test('calculateSchoolProgress never inflates empty data to 100%', () => {
  const empty = calculateSchoolProgress({
    programScores: [],
    snpScores: [],
    raporScores: [],
    followUpTotal: 0,
    followUpCompleted: 0,
    documentTotal: 0,
    documentCompleted: 0,
    priorityProgramScores: [],
  });
  assert.equal(empty.totalProgresPct, 0);
  assert.equal(empty.tindakLanjutPct, 0);
  assert.equal(empty.hasAnyData, false);
  assert.equal(empty.emptyDimensions.length, 5);

  const partial = calculateSchoolProgress({
    programScores: [80, 90],
    snpScores: [85],
    raporScores: [75],
    followUpTotal: 4,
    followUpCompleted: 3,
    documentTotal: 2,
    documentCompleted: 1,
    priorityProgramScores: [60],
  });
  // (85 + 80 + 75 + 50 + 60) / 5 = 70
  assert.equal(partial.programSekolahPct, 85);
  assert.equal(partial.peningkatanMutuPct, 80);
  assert.equal(partial.tindakLanjutPct, 75);
  assert.equal(partial.pemenuhanDokumenPct, 50);
  assert.equal(partial.programPrioritasPct, 60);
  assert.equal(partial.totalProgresPct, 70);
  assert.equal(partial.hasAnyData, true);
});

test('computeRaporDelta computes directional trends accurately', () => {
  assert.deepEqual(computeRaporDelta(82.5, 78.0), { delta: 4.5, trend: 'naik' });
  assert.deepEqual(computeRaporDelta(70.0, 74.2), { delta: -4.2, trend: 'turun' });
  assert.deepEqual(computeRaporDelta(75.0, 75.02), { delta: 0, trend: 'stabil' });
  assert.deepEqual(computeRaporDelta(80.0, null), { delta: null, trend: 'baru' });
});
