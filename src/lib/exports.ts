import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  JENJANG_OPTIONS,
  KATEGORI_OPTIONS,
  TINGKAT_OPTIONS,
  formatTanggalHariIni,
  formatTanggalID,
  type Achievement,
  type AchievementInput,
  type Jenjang,
  type KategoriPrestasi,
  type ReportFilters,
  type SchoolSettings,
  type TingkatKejuaraan,
} from '../types';
import { getLogoDataUrl } from './logoDataUrl';

export interface AchievementSummary {
  total: number;
  sdit: number;
  smpit: number;
  uniqueStudents: number;
  byJenjang: { jenjang: Jenjang; jumlah: number }[];
  byTingkat: { tingkat: TingkatKejuaraan; SDIT: number; SMPIT: number; total: number }[];
  byKategori: { kategori: KategoriPrestasi; jumlah: number; SDIT: number; SMPIT: number }[];
  byTahun: { tahun: string; SDIT: number; SMPIT: number; total: number }[];
  byKelas: { jenjang: Jenjang; kelas: string; jumlah: number }[];
}

export function filterApprovedAchievements(
  items: Achievement[],
  filters: ReportFilters
): Achievement[] {
  const q = filters.search.trim().toLowerCase();
  return items
    .filter((item) => item.status === 'disetujui')
    .filter((item) => (filters.jenjang === 'SEMUA' ? true : item.jenjang === filters.jenjang))
    .filter((item) => (filters.tahun === 'SEMUA' ? true : String(item.tahun) === filters.tahun))
    .filter((item) => (filters.kelas === 'SEMUA' ? true : item.kelas === filters.kelas))
    .filter((item) => (filters.siswa === 'SEMUA' ? true : item.namaSiswa === filters.siswa))
    .filter((item) => (filters.kategori === 'SEMUA' ? true : item.kategori === filters.kategori))
    .filter((item) => (filters.tingkat === 'SEMUA' ? true : item.tingkat === filters.tingkat))
    .filter((item) => {
      if (!q) return true;
      return (
        item.namaSiswa.toLowerCase().includes(q) ||
        item.nisn.toLowerCase().includes(q) ||
        item.namaLomba.toLowerCase().includes(q) ||
        item.penyelenggara.toLowerCase().includes(q) ||
        item.peringkat.toLowerCase().includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        item.nomorSertifikat.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
}

export function computeSummary(items: Achievement[]): AchievementSummary {
  const sdit = items.filter((i) => i.jenjang === 'SDIT').length;
  const smpit = items.filter((i) => i.jenjang === 'SMPIT').length;
  const studentKeys = new Set(
    items.map((i) => `${i.jenjang}|${i.nisn || i.namaSiswa.toLowerCase()}`)
  );

  const byTingkat = TINGKAT_OPTIONS.map((tingkat) => {
    const matching = items.filter((i) => i.tingkat === tingkat);
    const s = matching.filter((i) => i.jenjang === 'SDIT').length;
    const m = matching.filter((i) => i.jenjang === 'SMPIT').length;
    return { tingkat, SDIT: s, SMPIT: m, total: s + m };
  });

  const byKategori = KATEGORI_OPTIONS.map((kategori) => {
    const matching = items.filter((i) => i.kategori === kategori);
    const s = matching.filter((i) => i.jenjang === 'SDIT').length;
    const m = matching.filter((i) => i.jenjang === 'SMPIT').length;
    return { kategori, jumlah: s + m, SDIT: s, SMPIT: m };
  });

  const tahunMap = new Map<number, { SDIT: number; SMPIT: number }>();
  items.forEach((i) => {
    const entry = tahunMap.get(i.tahun) ?? { SDIT: 0, SMPIT: 0 };
    entry[i.jenjang] += 1;
    tahunMap.set(i.tahun, entry);
  });
  const byTahun = Array.from(tahunMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([yr, counts]) => ({
      tahun: String(yr),
      SDIT: counts.SDIT,
      SMPIT: counts.SMPIT,
      total: counts.SDIT + counts.SMPIT,
    }));

  const kelasMap = new Map<string, { jenjang: Jenjang; kelas: string; jumlah: number }>();
  items.forEach((i) => {
    const key = `${i.jenjang}|${i.kelas}`;
    const entry = kelasMap.get(key) ?? { jenjang: i.jenjang, kelas: i.kelas, jumlah: 0 };
    entry.jumlah += 1;
    kelasMap.set(key, entry);
  });
  const byKelas = Array.from(kelasMap.values()).sort((a, b) => {
    if (a.jenjang !== b.jenjang) return a.jenjang.localeCompare(b.jenjang);
    return a.kelas.localeCompare(b.kelas, 'id', { numeric: true });
  });

  return {
    total: items.length,
    sdit,
    smpit,
    uniqueStudents: studentKeys.size,
    byJenjang: [
      { jenjang: 'SDIT', jumlah: sdit },
      { jenjang: 'SMPIT', jumlah: smpit },
    ],
    byTingkat,
    byKategori,
    byTahun,
    byKelas,
  };
}

export function describeActiveFilters(filters: ReportFilters): string {
  const parts: string[] = [];
  parts.push(`Jenjang: ${filters.jenjang === 'SEMUA' ? 'SDIT & SMPIT' : filters.jenjang}`);
  if (filters.tahun !== 'SEMUA') parts.push(`Tahun: ${filters.tahun}`);
  if (filters.kelas !== 'SEMUA') parts.push(`Kelas: ${filters.kelas}`);
  if (filters.siswa !== 'SEMUA') parts.push(`Siswa: ${filters.siswa}`);
  if (filters.kategori !== 'SEMUA') parts.push(`Kategori: ${filters.kategori}`);
  if (filters.tingkat !== 'SEMUA') parts.push(`Tingkat: ${filters.tingkat}`);
  if (filters.search.trim()) parts.push(`Pencarian: "${filters.search.trim()}"`);
  return parts.join('  ·  ');
}

const SHEET_HEADERS = [
  'No',
  'Jenjang',
  'Kelas',
  'NISN',
  'Nama Siswa',
  'Tahun',
  'Tanggal',
  'Nama Lomba / Kegiatan',
  'Kategori',
  'Tingkat Kejuaraan',
  'Peringkat / Capaian',
  'Penyelenggara',
  'Pembimbing',
  'Nomor Sertifikat',
  'Status',
  'Disetujui Oleh',
  'Catatan',
];

function toExcelRows(items: Achievement[]): (string | number)[][] {
  return items.map((item, idx) => [
    idx + 1,
    item.jenjang,
    item.kelas,
    item.nisn || '-',
    item.namaSiswa,
    item.tahun,
    item.tanggal,
    item.namaLomba,
    item.kategori,
    item.tingkat,
    item.peringkat,
    item.penyelenggara,
    item.pembimbing || '-',
    item.nomorSertifikat || '-',
    'Disetujui',
    item.approvedByName || '-',
    item.catatan || '-',
  ]);
}

function buildDataWorksheet(items: Achievement[], title: string, school: SchoolSettings, filterLabel: string) {
  const aoa: (string | number)[][] = [
    [school.namaYayasan],
    [school.namaSekolah],
    [`${school.alamat} | Telp: ${school.telepon} | Email: ${school.email}`],
    [],
    [title],
    [`Filter: ${filterLabel}  |  Tanggal Unduh: ${formatTanggalHariIni()}  |  Status: Hanya Prestasi Disetujui`],
    [],
    SHEET_HEADERS,
    ...toExcelRows(items),
    [],
    ['Total Prestasi', items.length],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: SHEET_HEADERS.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: SHEET_HEADERS.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: SHEET_HEADERS.length - 1 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: SHEET_HEADERS.length - 1 } },
    { s: { r: 5, c: 0 }, e: { r: 5, c: SHEET_HEADERS.length - 1 } },
  ];
  ws['!cols'] = [
    { wch: 5 },
    { wch: 9 },
    { wch: 10 },
    { wch: 14 },
    { wch: 24 },
    { wch: 8 },
    { wch: 13 },
    { wch: 30 },
    { wch: 18 },
    { wch: 17 },
    { wch: 18 },
    { wch: 24 },
    { wch: 20 },
    { wch: 20 },
    { wch: 12 },
    { wch: 20 },
    { wch: 24 },
  ];
  return ws;
}

function buildSummaryWorksheet(items: Achievement[], school: SchoolSettings, filterLabel: string) {
  const summary = computeSummary(items);
  const aoa: (string | number)[][] = [
    [school.namaYayasan],
    [school.namaSekolah],
    [`REKAPITULASI RESMI PRESTASI SISWA — TAHUN AJARAN ${school.tahunAjaranAktif || '-'}`],
    [`Filter: ${filterLabel}  |  Tanggal Cetak: ${formatTanggalHariIni()}`],
    [],
    ['RINGKASAN UTAMA', 'Jumlah'],
    ['Total Prestasi Disetujui', summary.total],
    ['Prestasi Jenjang SDIT', summary.sdit],
    ['Prestasi Jenjang SMPIT', summary.smpit],
    ['Siswa Berprestasi (Unik)', summary.uniqueStudents],
    [],
    ['REKAP PER TINGKAT KEJUARAAN', 'SDIT', 'SMPIT', 'Total'],
    ...summary.byTingkat.map((row) => [row.tingkat, row.SDIT, row.SMPIT, row.total]),
    [],
    ['REKAP PER KATEGORI PRESTASI', 'SDIT', 'SMPIT', 'Total'],
    ...summary.byKategori.map((row) => [row.kategori, row.SDIT, row.SMPIT, row.jumlah]),
    [],
    ['REKAP PER TAHUN', 'SDIT', 'SMPIT', 'Total'],
    ...summary.byTahun.map((row) => [row.tahun, row.SDIT, row.SMPIT, row.total]),
    [],
    ['REKAP PER KELAS', 'Jenjang', 'Jumlah Prestasi'],
    ...summary.byKelas.map((row) => [row.kelas, row.jenjang, row.jumlah]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 3 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 3 } },
  ];
  ws['!cols'] = [{ wch: 34 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
  return ws;
}

export function exportToExcel(
  items: Achievement[],
  school: SchoolSettings,
  filters: ReportFilters,
  scope: 'FILTERED' | 'ALL_APPROVED' | 'SDIT' | 'SMPIT' = 'FILTERED'
): string {
  const approvedOnly = items.filter((i) => i.status === 'disetujui');
  let targetItems = approvedOnly;
  let scopeTag = 'Semua_Jenjang';
  let title = 'LAPORAN RESMI DATA PRESTASI SISWA — SDIT & SMPIT CAHAYA QURANI';
  let filterDesc = describeActiveFilters(filters);

  if (scope === 'SDIT') {
    targetItems = approvedOnly.filter((i) => i.jenjang === 'SDIT');
    scopeTag = 'SDIT';
    title = 'LAPORAN RESMI DATA PRESTASI SISWA — JENJANG SDIT CAHAYA QURANI';
    filterDesc = 'Jenjang: SDIT (Seluruh Prestasi Disetujui)';
  } else if (scope === 'SMPIT') {
    targetItems = approvedOnly.filter((i) => i.jenjang === 'SMPIT');
    scopeTag = 'SMPIT';
    title = 'LAPORAN RESMI DATA PRESTASI SISWA — JENJANG SMPIT CAHAYA QURANI';
    filterDesc = 'Jenjang: SMPIT (Seluruh Prestasi Disetujui)';
  } else if (scope === 'ALL_APPROVED') {
    targetItems = approvedOnly;
    scopeTag = 'Semua_Data_Disetujui';
    filterDesc = 'Semua Jenjang SDIT & SMPIT (Seluruh Prestasi Disetujui)';
  } else {
    targetItems = items;
    scopeTag = filters.jenjang === 'SEMUA' ? 'Filtered_SDIT_SMPIT' : `Filtered_${filters.jenjang}`;
  }

  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: title,
    Subject: 'Laporan Prestasi Siswa Cahaya Qurani',
    Author: school.namaSekolah,
    CreatedDate: new Date(),
  };

  XLSX.utils.book_append_sheet(
    wb,
    buildSummaryWorksheet(targetItems, school, filterDesc),
    'Rekapitulasi'
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildDataWorksheet(targetItems, title, school, filterDesc),
    'Data Prestasi'
  );

  if (scope === 'FILTERED' || scope === 'ALL_APPROVED') {
    const sditItems = targetItems.filter((i) => i.jenjang === 'SDIT');
    const smpitItems = targetItems.filter((i) => i.jenjang === 'SMPIT');
    XLSX.utils.book_append_sheet(
      wb,
      buildDataWorksheet(sditItems, 'DAFTAR PRESTASI JENJANG SDIT CAHAYA QURANI', school, 'Jenjang: SDIT'),
      'SDIT'
    );
    XLSX.utils.book_append_sheet(
      wb,
      buildDataWorksheet(smpitItems, 'DAFTAR PRESTASI JENJANG SMPIT CAHAYA QURANI', school, 'Jenjang: SMPIT'),
      'SMPIT'
    );
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `Prestasi_Cahaya_Qurani_${scopeTag}_${dateStamp}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function exportToCsv(items: Achievement[], scopeTag = 'Laporan'): string {
  const rows = [SHEET_HEADERS, ...toExcelRows(items)];
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          return `"${s.replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\r\n');
  const bom = '\uFEFF';
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `Prestasi_Cahaya_Qurani_${scopeTag}_${dateStamp}.csv`;
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return fileName;
}

export function buildTsvForGoogleSheets(items: Achievement[]): string {
  const sanitize = (v: unknown) =>
    String(v ?? '')
      .replace(/[\t\r\n]+/g, ' ')
      .trim();
  const lines = [
    SHEET_HEADERS.join('\t'),
    ...toExcelRows(items).map((row) => row.map(sanitize).join('\t')),
  ];
  return lines.join('\n');
}

export async function exportToPdf(
  items: Achievement[],
  school: SchoolSettings,
  filters: ReportFilters,
  scope: 'FILTERED' | 'SDIT' | 'SMPIT' = 'FILTERED'
): Promise<string> {
  const targetItems =
    scope === 'SDIT'
      ? items.filter((i) => i.status === 'disetujui' && i.jenjang === 'SDIT')
      : scope === 'SMPIT'
      ? items.filter((i) => i.status === 'disetujui' && i.jenjang === 'SMPIT')
      : items.filter((i) => i.status === 'disetujui');

  const summary = computeSummary(targetItems);
  const filterLabel =
    scope === 'SDIT'
      ? 'Jenjang: SDIT  ·  Status: Disetujui'
      : scope === 'SMPIT'
      ? 'Jenjang: SMPIT  ·  Status: Disetujui'
      : `${describeActiveFilters(filters)}  ·  Status: Disetujui`;

  const docPdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const marginX = 14;

  // Logo Cahaya Qurani
  const logoData = await getLogoDataUrl();
  if (logoData) {
    try {
      docPdf.addImage(logoData, 'JPEG', marginX, 10, 22, 22);
    } catch {
      // Skip logo silently if unsupported
    }
  }

  // Kop Sekolah
  docPdf.setTextColor(6, 95, 70);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(10);
  docPdf.text(school.namaYayasan.toUpperCase(), pageWidth / 2 + 6, 15, { align: 'center' });

  docPdf.setTextColor(15, 23, 42);
  docPdf.setFontSize(15);
  docPdf.text(school.namaSekolah.toUpperCase(), pageWidth / 2 + 6, 22, { align: 'center' });

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(71, 85, 105);
  docPdf.text(school.alamat, pageWidth / 2 + 6, 27.5, { align: 'center' });
  const contactLine = [
    school.telepon && school.telepon !== '-' ? `Telp: ${school.telepon}` : '',
    school.email && school.email !== '-' ? `Email: ${school.email}` : '',
    school.website && school.website !== '-' ? `Web: ${school.website}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) {
    docPdf.text(contactLine, pageWidth / 2 + 6, 31.8, { align: 'center' });
  }

  // Double horizontal Kop line
  docPdf.setDrawColor(6, 95, 70);
  docPdf.setLineWidth(0.9);
  docPdf.line(marginX, 35, pageWidth - marginX, 35);
  docPdf.setLineWidth(0.3);
  docPdf.line(marginX, 36.4, pageWidth - marginX, 36.4);

  // Report title
  docPdf.setTextColor(15, 23, 42);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(11.5);
  const reportTitle =
    scope === 'SDIT'
      ? 'LAPORAN RESMI PRESTASI SISWA — JENJANG SDIT'
      : scope === 'SMPIT'
      ? 'LAPORAN RESMI PRESTASI SISWA — JENJANG SMPIT'
      : 'LAPORAN RESMI PRESTASI SISWA SDIT & SMPIT';
  docPdf.text(reportTitle, pageWidth / 2, 43, { align: 'center' });

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(71, 85, 105);
  docPdf.text(
    `Tahun Ajaran: ${school.tahunAjaranAktif || '-'}  ·  ${filterLabel}  ·  Dicetak: ${formatTanggalHariIni()}`,
    pageWidth / 2,
    47.8,
    { align: 'center' }
  );

  // Summary strip table
  autoTable(docPdf, {
    startY: 51,
    margin: { left: marginX, right: marginX },
    head: [[
      'Total Prestasi Disetujui',
      'Prestasi SDIT',
      'Prestasi SMPIT',
      'Siswa Berprestasi (Unik)',
    ]],
    body: [[
      String(summary.total),
      String(summary.sdit),
      String(summary.smpit),
      String(summary.uniqueStudents),
    ]],
    theme: 'grid',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
    },
    bodyStyles: {
      textColor: [6, 95, 70],
      fontStyle: 'bold',
      fontSize: 12,
      halign: 'center',
    },
    styles: {
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      cellPadding: 2.5,
    },
  });

  const tableStartY = ((docPdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 68) + 5;

  // Main achievement table
  autoTable(docPdf, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX, bottom: 16 },
    head: [[
      'No',
      'Jenjang',
      'Kelas',
      'Nama Siswa / NISN',
      'Nama Lomba / Kegiatan',
      'Kategori',
      'Tingkat',
      'Peringkat',
      'Penyelenggara',
      'Tanggal',
      'No. Sertifikat',
    ]],
    body:
      targetItems.length > 0
        ? targetItems.map((item, idx) => [
            String(idx + 1),
            item.jenjang,
            item.kelas,
            item.nisn ? `${item.namaSiswa}\n(${item.nisn})` : item.namaSiswa,
            item.namaLomba,
            item.kategori,
            item.tingkat,
            item.peringkat,
            item.penyelenggara,
            formatTanggalID(item.tanggal),
            item.nomorSertifikat || '-',
          ])
        : [[
            {
              content: 'Tidak ada data prestasi yang disetujui pada filter yang dipilih.',
              colSpan: 11,
              styles: { halign: 'center', textColor: [100, 116, 139], fontStyle: 'italic' },
            },
          ]],
    theme: 'grid',
    headStyles: {
      fillColor: [6, 95, 70],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'left',
      cellPadding: 2.4,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42],
      cellPadding: 2.2,
      valign: 'top',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 14, halign: 'center' },
      2: { cellWidth: 14 },
      3: { cellWidth: 34 },
      4: { cellWidth: 42 },
      5: { cellWidth: 23 },
      6: { cellWidth: 22 },
      7: { cellWidth: 22 },
      8: { cellWidth: 34 },
      9: { cellWidth: 24 },
      10: { cellWidth: 'auto' },
    },
    didDrawPage: (data) => {
      docPdf.setFontSize(7.5);
      docPdf.setTextColor(100, 116, 139);
      docPdf.text(
        `${school.namaSekolah} — Dokumen Resmi Sistem Prestasi`,
        marginX,
        pageHeight - 6
      );
      docPdf.text(`Halaman ${data.pageNumber}`, pageWidth - marginX, pageHeight - 6, {
        align: 'right',
      });
    },
  });

  // Signature block
  let sigY = ((docPdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120) + 12;
  if (sigY + 34 > pageHeight - 10) {
    docPdf.addPage();
    sigY = 24;
  }

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9);
  docPdf.setTextColor(15, 23, 42);

  // Left signature
  docPdf.text('Mengetahui,', marginX + 18, sigY);
  docPdf.text('Kepala Sekolah', marginX + 18, sigY + 5);
  docPdf.setFont('helvetica', 'bold');
  docPdf.text(school.namaKepalaSekolah || '__________________________', marginX + 18, sigY + 25);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8);
  if (school.nipKepalaSekolah) {
    docPdf.text(`NIP/NIY. ${school.nipKepalaSekolah}`, marginX + 18, sigY + 29.5);
  }

  // Right signature
  const rightX = pageWidth - marginX - 75;
  docPdf.setFontSize(9);
  docPdf.text(`${school.kota}, ${formatTanggalHariIni()}`, rightX, sigY);
  docPdf.text('Penanggung Jawab Prestasi', rightX, sigY + 5);
  docPdf.setFont('helvetica', 'bold');
  docPdf.text(school.namaPenanggungJawab || '__________________________', rightX, sigY + 25);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8);
  if (school.nipPenanggungJawab) {
    docPdf.text(`NIP/NIY. ${school.nipPenanggungJawab}`, rightX, sigY + 29.5);
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const scopeTag = scope === 'FILTERED' ? (filters.jenjang === 'SEMUA' ? 'SDIT_SMPIT' : filters.jenjang) : scope;
  const fileName = `Laporan_Resmi_Prestasi_Cahaya_Qurani_${scopeTag}_${dateStamp}.pdf`;
  docPdf.save(fileName);
  return fileName;
}

// Import helper for real school Excel / CSV files
function normalizeJenjang(raw: string): Jenjang {
  const s = raw.trim().toUpperCase();
  return s.includes('SMP') ? 'SMPIT' : 'SDIT';
}

function normalizeKategori(raw: string): KategoriPrestasi {
  const s = raw.trim().toLowerCase();
  for (const k of KATEGORI_OPTIONS) {
    if (s === k.toLowerCase() || s.includes(k.toLowerCase().split(' ')[0])) return k;
  }
  return 'Lainnya';
}

function normalizeTingkat(raw: string): TingkatKejuaraan {
  const s = raw.trim().toLowerCase();
  if (s.includes('internasional') || s.includes('international')) return 'Internasional';
  if (s.includes('nasional') || s.includes('national')) return 'Nasional';
  if (s.includes('provinsi') || s.includes('propinsi')) return 'Provinsi';
  if (s.includes('kab') || s.includes('kota')) return 'Kabupaten/Kota';
  if (s.includes('kec')) return 'Kecamatan';
  return 'Sekolah';
}

function normalizeDate(raw: unknown): string {
  if (typeof raw === 'number') {
    const d = XLSX.SSF.parse_date_code(raw);
    if (d) {
      return `${String(d.y).padStart(4, '0')}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    }
  }
  const s = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return new Date().toISOString().slice(0, 10);
}

export async function parseImportFile(file: File): Promise<AchievementInput[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('prestasi') || n.toLowerCase().includes('data')) ??
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const findVal = (row: Record<string, unknown>, keys: string[]): unknown => {
    const entries = Object.entries(row);
    for (const key of keys) {
      const found = entries.find(([k]) => k.toLowerCase().trim().includes(key));
      if (found && String(found[1]).trim() !== '') return found[1];
    }
    return '';
  };

  const results: AchievementInput[] = [];
  for (const row of rows) {
    const namaSiswa = String(findVal(row, ['nama siswa', 'nama', 'siswa'])).trim();
    const namaLomba = String(findVal(row, ['nama lomba', 'lomba', 'kegiatan', 'kejuaraan'])).trim();
    if (!namaSiswa || !namaLomba) continue;

    const tanggal = normalizeDate(findVal(row, ['tanggal', 'tgl']));
    const rawTahun = Number(findVal(row, ['tahun']));
    const tahun =
      Number.isFinite(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
        ? rawTahun
        : Number(tanggal.slice(0, 4)) || new Date().getFullYear();

    results.push({
      namaSiswa: namaSiswa.slice(0, 120),
      nisn: String(findVal(row, ['nisn', 'nis'])).trim().slice(0, 30),
      jenjang: normalizeJenjang(String(findVal(row, ['jenjang', 'unit', 'tingkatan']))),
      kelas: String(findVal(row, ['kelas']) || '-').trim().slice(0, 30),
      tahun,
      tanggal,
      namaLomba: namaLomba.slice(0, 180),
      kategori: normalizeKategori(String(findVal(row, ['kategori', 'bidang']))),
      tingkat: normalizeTingkat(String(findVal(row, ['tingkat', 'level']))),
      peringkat: String(findVal(row, ['peringkat', 'juara', 'capaian']) || 'Peserta').trim().slice(0, 60),
      penyelenggara: String(findVal(row, ['penyelenggara', 'instansi']) || '-').trim().slice(0, 160),
      pembimbing: String(findVal(row, ['pembimbing', 'guru', 'pelatih'])).trim().slice(0, 120),
      nomorSertifikat: String(findVal(row, ['sertifikat', 'nomor', 'piagam'])).trim().slice(0, 100),
      catatan: String(findVal(row, ['catatan', 'keterangan'])).trim().slice(0, 500),
    });
  }

  // Ensure JENJANG_OPTIONS is kept referenced cleanly
  void JENJANG_OPTIONS;
  return results;
}

export function downloadImportTemplate(): void {
  const headers = [
    'Jenjang',
    'Kelas',
    'NISN',
    'Nama Siswa',
    'Tahun',
    'Tanggal',
    'Nama Lomba',
    'Kategori',
    'Tingkat Kejuaraan',
    'Peringkat',
    'Penyelenggara',
    'Pembimbing',
    'Nomor Sertifikat',
    'Catatan',
  ];
  const guideRow = [
    'SDIT / SMPIT',
    'Contoh: 5A atau 8B',
    'Opsional',
    'Nama lengkap siswa',
    '2026',
    'YYYY-MM-DD',
    'Nama kegiatan lomba',
    KATEGORI_OPTIONS.join(' / '),
    TINGKAT_OPTIONS.join(' / '),
    'Juara 1 / Emas / dll',
    'Nama penyelenggara',
    'Nama pembimbing',
    'Opsional',
    'Hapus baris panduan ini sebelum impor',
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, guideRow]);
  ws['!cols'] = headers.map(() => ({ wch: 22 }));
  XLSX.utils.book_append_sheet(wb, ws, 'Template Import');
  XLSX.writeFile(wb, 'Template_Import_Prestasi_Cahaya_Qurani.xlsx');
}
