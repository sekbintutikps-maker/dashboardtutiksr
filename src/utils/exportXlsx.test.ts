import test from 'node:test';
import assert from 'node:assert/strict';
import { buildXlsxBytes } from './exportXlsx';

test('buildXlsxBytes produces valid ZIP/OOXML header and report content', () => {
  const bytes = buildXlsxBytes({
    institutionName: 'Korwil Pendidikan Simulasi',
    title: 'Laporan Mutu 8 SNP',
    period: 'Tahun 2026',
    schoolName: 'SDN Harapan Nusantara 01 (Demo)',
    generatedAt: '2026-12-02',
    columns: ['No', 'Standar', 'Skor'],
    rows: [
      [1, 'SKL & Isi', 88.5],
      [2, 'Proses', 91],
    ],
    conclusion: 'Capaian baik.',
    recommendation: 'Pertahankan.',
  });

  // ZIP magic bytes: PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes('xl/worksheets/sheet1.xml'));
  assert.ok(text.includes('Laporan Mutu 8 SNP'));
  assert.ok(text.includes('SKL &amp; Isi'));
});
