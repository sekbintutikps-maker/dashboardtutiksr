import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { buildXlsxBytes, ReportSheetPayload } from './exportXlsx';
import { formatDateID } from './qualityMath';

export function downloadExcelReport(payload: ReportSheetPayload, filenameBase: string): void {
  const bytes = buildXlsxBytes(payload);
  const blob = new Blob([bytes as unknown as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenameBase}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadPdfReport(
  payload: ReportSheetPayload & { isDemoData?: boolean },
  filenameBase: string
): void {
  const doc = new jsPDF({ orientation: payload.columns.length > 6 ? 'landscape' : 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(payload.institutionName.toUpperCase(), 14, 14);

  doc.setFontSize(14);
  doc.setTextColor(11, 31, 58);
  doc.text(payload.title, 14, 22);

  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Periode: ${payload.period}   |   Sekolah: ${payload.schoolName}   |   Tanggal Cetak: ${formatDateID(payload.generatedAt)}`,
    14,
    29
  );

  if (payload.isDemoData) {
    doc.setFontSize(8);
    doc.setTextColor(154, 107, 0);
    doc.text('CATATAN: SEBAGIAN ATAU SELURUH DATA BERASAL DARI DATASET DEMONSTRASI — BUKAN DATA RESMI', 14, 34);
  }

  autoTable(doc, {
    startY: payload.isDemoData ? 38 : 34,
    head: [payload.columns],
    body: payload.rows.map((r) => r.map((c) => String(c))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [11, 31, 58], textColor: [250, 204, 21], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 251] },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120) + 10;
  doc.setFontSize(10);
  doc.setTextColor(11, 31, 58);
  doc.text('Kesimpulan:', 14, finalY);
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const concLines = doc.splitTextToSize(payload.conclusion, pageWidth - 28);
  doc.text(concLines, 14, finalY + 5);

  const recY = finalY + 5 + concLines.length * 4.5 + 4;
  doc.setFontSize(10);
  doc.setTextColor(11, 31, 58);
  doc.text('Rekomendasi:', 14, recY);
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const recLines = doc.splitTextToSize(payload.recommendation, pageWidth - 28);
  doc.text(recLines, 14, recY + 5);

  const sigY = Math.min(doc.internal.pageSize.getHeight() - 32, recY + 12 + recLines.length * 4.5);
  const sigX = pageWidth - 78;
  doc.setFontSize(9);
  doc.text(`Wilayah Binaan, ${formatDateID(payload.generatedAt)}`, sigX, sigY);
  doc.text('Pengawas Sekolah Pembina,', sigX, sigY + 5);
  doc.text('(_________________________)', sigX, sigY + 22);

  doc.save(`${filenameBase}.pdf`);
}
