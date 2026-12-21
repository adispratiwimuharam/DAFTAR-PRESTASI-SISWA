import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Info,
} from 'lucide-react';
import type { Achievement, ReportFilters, SchoolSettings } from '../types';
import {
  buildTsvForGoogleSheets,
  computeSummary,
  exportToCsv,
  exportToExcel,
  filterApprovedAchievements,
} from '../lib/exports';

interface SpreadsheetViewProps {
  achievements: Achievement[];
  school: SchoolSettings;
  filters: ReportFilters;
  onBackToReport: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

type SheetTab = 'SEMUA' | 'SDIT' | 'SMPIT' | 'REKAP';

const COLUMNS = [
  { key: 'no', label: 'A', title: 'No', width: 'w-12' },
  { key: 'jenjang', label: 'B', title: 'Jenjang', width: 'w-20' },
  { key: 'kelas', label: 'C', title: 'Kelas', width: 'w-20' },
  { key: 'nisn', label: 'D', title: 'NISN', width: 'w-28' },
  { key: 'namaSiswa', label: 'E', title: 'Nama Siswa', width: 'w-52' },
  { key: 'tahun', label: 'F', title: 'Tahun', width: 'w-20' },
  { key: 'tanggal', label: 'G', title: 'Tanggal', width: 'w-28' },
  { key: 'namaLomba', label: 'H', title: 'Nama Lomba / Kegiatan', width: 'w-64' },
  { key: 'kategori', label: 'I', title: 'Kategori', width: 'w-36' },
  { key: 'tingkat', label: 'J', title: 'Tingkat Kejuaraan', width: 'w-36' },
  { key: 'peringkat', label: 'K', title: 'Peringkat', width: 'w-36' },
  { key: 'penyelenggara', label: 'L', title: 'Penyelenggara', width: 'w-52' },
  { key: 'pembimbing', label: 'M', title: 'Pembimbing', width: 'w-40' },
  { key: 'nomorSertifikat', label: 'N', title: 'Nomor Sertifikat', width: 'w-40' },
  { key: 'status', label: 'O', title: 'Status', width: 'w-28' },
  { key: 'approvedByName', label: 'P', title: 'Disetujui Oleh', width: 'w-40' },
  { key: 'catatan', label: 'Q', title: 'Catatan', width: 'w-56' },
] as const;

export function SpreadsheetView({
  achievements,
  school,
  filters,
  onBackToReport,
  onNotify,
}: SpreadsheetViewProps) {
  const [activeTab, setActiveTab] = useState<SheetTab>('SEMUA');
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({
    row: 0,
    col: 0,
  });
  const [copied, setCopied] = useState(false);

  const filteredApproved = useMemo(
    () => filterApprovedAchievements(achievements, filters),
    [achievements, filters]
  );

  const sditRows = useMemo(
    () => filteredApproved.filter((a) => a.jenjang === 'SDIT'),
    [filteredApproved]
  );
  const smpitRows = useMemo(
    () => filteredApproved.filter((a) => a.jenjang === 'SMPIT'),
    [filteredApproved]
  );
  const activeRows = useMemo(() => {
    if (activeTab === 'SDIT') return sditRows;
    if (activeTab === 'SMPIT') return smpitRows;
    return filteredApproved;
  }, [activeTab, filteredApproved, sditRows, smpitRows]);

  const summary = useMemo(() => computeSummary(filteredApproved), [filteredApproved]);

  const gridRows: string[][] = useMemo(() => {
    if (activeTab === 'REKAP') {
      const rows: string[][] = [
        ['REKAPITULASI UTAMA', 'Jumlah', '', ''],
        ['Total Prestasi Disetujui', String(summary.total), '', ''],
        ['Prestasi Jenjang SDIT', String(summary.sdit), '', ''],
        ['Prestasi Jenjang SMPIT', String(summary.smpit), '', ''],
        ['Siswa Berprestasi (Unik)', String(summary.uniqueStudents), '', ''],
        ['', '', '', ''],
        ['TINGKAT KEJUARAAN', 'SDIT', 'SMPIT', 'Total'],
        ...summary.byTingkat.map((r) => [
          r.tingkat,
          String(r.SDIT),
          String(r.SMPIT),
          String(r.total),
        ]),
        ['', '', '', ''],
        ['KATEGORI PRESTASI', 'SDIT', 'SMPIT', 'Total'],
        ...summary.byKategori.map((r) => [
          r.kategori,
          String(r.SDIT),
          String(r.SMPIT),
          String(r.jumlah),
        ]),
      ];
      return rows;
    }

    return activeRows.map((item, idx) => [
      String(idx + 1),
      item.jenjang,
      item.kelas,
      item.nisn || '-',
      item.namaSiswa,
      String(item.tahun),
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
  }, [activeTab, activeRows, summary]);

  const activeCellLabel =
    activeTab === 'REKAP'
      ? `${['A', 'B', 'C', 'D'][selectedCell.col] ?? 'A'}${selectedCell.row + 1}`
      : `${COLUMNS[selectedCell.col]?.label ?? 'A'}${selectedCell.row + 2}`;

  const activeCellValue =
    gridRows[selectedCell.row]?.[selectedCell.col] ??
    (activeTab === 'REKAP' ? '' : COLUMNS[selectedCell.col]?.title ?? '');

  const handleCopyForSheets = async () => {
    const tsv = buildTsvForGoogleSheets(activeRows);
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      onNotify(
        'Data tersalin dalam format TSV. Buka Google Sheets atau Excel lalu tekan Ctrl+V / Cmd+V.'
      );
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify('Browser memblokir akses clipboard. Gunakan Export Excel (.xlsx) atau CSV.', 'error');
    }
  };

  const handleDownloadXlsx = () => {
    const scope =
      activeTab === 'SDIT' ? 'SDIT' : activeTab === 'SMPIT' ? 'SMPIT' : 'FILTERED';
    if (activeRows.length === 0 && activeTab !== 'REKAP') {
      onNotify('Tidak ada baris prestasi untuk diekspor.', 'error');
      return;
    }
    const file = exportToExcel(activeTab === 'REKAP' ? filteredApproved : activeRows, school, filters, scope);
    onNotify(`Berhasil mengunduh spreadsheet: ${file}`);
  };

  const handleDownloadCsv = () => {
    if (activeRows.length === 0) {
      onNotify('Tidak ada baris prestasi untuk diekspor.', 'error');
      return;
    }
    const file = exportToCsv(activeRows, activeTab);
    onNotify(`Berhasil mengunduh CSV: ${file}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const maxRow = Math.max(0, gridRows.length - 1);
    const maxCol = activeTab === 'REKAP' ? 3 : COLUMNS.length - 1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedCell((c) => ({ row: Math.min(maxRow, c.row + 1), col: c.col }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedCell((c) => ({ row: Math.max(0, c.row - 1), col: c.col }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSelectedCell((c) => ({ row: c.row, col: Math.min(maxCol, c.col + 1) }));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedCell((c) => ({ row: c.row, col: Math.max(0, c.col - 1) }));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Spreadsheet Prestasi Cahaya Qurani
            </h1>
            <p className="text-xs text-slate-500">
              Kompatibel dengan Microsoft Excel (.xlsx) dan Google Sheets (.xlsx / .csv / TSV)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyForSheets}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Tersalin!' : 'Salin ke Google Sheets'}
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadXlsx}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Info strip for opening in Excel & Google Sheets */}
      <div className="flex items-start gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-emerald-800" />
        <p className="leading-relaxed">
          File <strong>.xlsx</strong> yang diunduh berisi sheet <em>Rekapitulasi</em>,{' '}
          <em>Data Prestasi</em>, <em>SDIT</em>, dan <em>SMPIT</em> sehingga dapat langsung dibuka di{' '}
          <strong>Microsoft Excel</strong> maupun diunggah ke <strong>Google Sheets</strong> (menu
          File → Impor → Upload). Atau klik <strong>Salin ke Google Sheets</strong> lalu tempel
          langsung dengan Ctrl+V.
        </p>
      </div>

      {/* Spreadsheet Container */}
      <div
        className="bg-white border border-slate-300 rounded-xl overflow-hidden flex flex-col focus:outline-none"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        {/* Formula Bar */}
        <div className="flex items-center border-b border-slate-200 bg-slate-50 text-xs">
          <div className="w-16 px-3 py-2 font-mono font-semibold text-slate-700 text-center border-r border-slate-200 shrink-0">
            {activeCellLabel}
          </div>
          <div className="px-3 py-2 font-mono text-slate-400 italic border-r border-slate-200 select-none">
            fx
          </div>
          <div className="flex-1 px-3 py-2 font-mono text-slate-800 truncate">
            {activeCellValue || ' '}
          </div>
          <div className="px-3 py-2 text-[11px] font-mono text-slate-500 border-l border-slate-200 whitespace-nowrap tabular-nums">
            {activeTab === 'REKAP'
              ? `=COUNTA(Data!E:E) → ${summary.total}`
              : `BARIS: ${activeRows.length}`}
          </div>
        </div>

        {/* Grid Viewport */}
        <div className="overflow-auto max-h-[540px]">
          {activeTab === 'REKAP' ? (
            <table className="w-full border-collapse text-xs font-mono">
              <thead className="sticky top-0 z-10 bg-slate-100">
                <tr>
                  <th className="w-12 border-r border-b border-slate-300 py-1.5 text-center text-slate-500 font-normal" />
                  {['A', 'B', 'C', 'D'].map((col) => (
                    <th
                      key={col}
                      className="border-r border-b border-slate-300 py-1.5 px-3 text-center font-semibold text-slate-600"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gridRows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    <td className="border-r border-b border-slate-200 bg-slate-50 py-2 text-center text-slate-500 tabular-nums select-none">
                      {rIdx + 1}
                    </td>
                    {row.map((cell, cIdx) => {
                      const isSelected = selectedCell.row === rIdx && selectedCell.col === cIdx;
                      const isHeaderRow =
                        rIdx === 0 || rIdx === 6 || rIdx === 14;
                      return (
                        <td
                          key={cIdx}
                          onClick={() => setSelectedCell({ row: rIdx, col: cIdx })}
                          className={`border-r border-b border-slate-200 py-2 px-3 cursor-cell ${
                            isHeaderRow ? 'bg-slate-100 font-bold text-slate-900' : 'text-slate-800'
                          } ${cIdx > 0 ? 'text-right tabular-nums' : 'text-left'} ${
                            isSelected ? 'ring-2 ring-inset ring-emerald-700 bg-emerald-50/40' : ''
                          }`}
                        >
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="border-collapse text-xs min-w-max w-full">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-100">
                  <th className="w-12 border-r border-b border-slate-300 py-1.5 text-center text-slate-500 font-mono font-normal sticky left-0 bg-slate-100 z-20" />
                  {COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      className={`${col.width} border-r border-b border-slate-300 py-1 px-2 text-center font-mono text-[11px] font-semibold text-slate-500`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
                <tr className="bg-emerald-800 text-white">
                  <th className="w-12 border-r border-b border-emerald-900 py-2 text-center font-mono text-[11px] sticky left-0 bg-emerald-800 z-20">
                    1
                  </th>
                  {COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      className="border-r border-b border-emerald-900 py-2 px-2.5 text-left font-semibold whitespace-nowrap"
                    >
                      {col.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gridRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={COLUMNS.length + 1}
                      className="py-12 px-6 text-center text-slate-500 font-sans"
                    >
                      Tidak ada data prestasi disetujui pada sheet {activeTab}.
                    </td>
                  </tr>
                ) : (
                  gridRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50">
                      <td className="border-r border-b border-slate-200 bg-slate-50 py-1.5 text-center font-mono text-[11px] text-slate-500 tabular-nums sticky left-0 select-none">
                        {rIdx + 2}
                      </td>
                      {row.map((cell, cIdx) => {
                        const isSelected =
                          selectedCell.row === rIdx && selectedCell.col === cIdx;
                        const isNumeric = cIdx === 0 || cIdx === 5;
                        return (
                          <td
                            key={cIdx}
                            onClick={() => setSelectedCell({ row: rIdx, col: cIdx })}
                            className={`border-r border-b border-slate-200 py-1.5 px-2.5 whitespace-nowrap cursor-cell max-w-[260px] truncate ${
                              isNumeric
                                ? 'text-right font-mono tabular-nums text-slate-700'
                                : cIdx === 6 || cIdx === 3 || cIdx === 13
                                ? 'font-mono text-slate-700'
                                : 'text-slate-900'
                            } ${
                              isSelected ? 'ring-2 ring-inset ring-emerald-700 bg-emerald-50/40' : ''
                            }`}
                            title={cell}
                          >
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Bottom Sheet Tabs */}
        <div className="flex items-center gap-1 px-2 py-1.5 bg-slate-100 border-t border-slate-300 overflow-x-auto">
          {(
            [
              { id: 'SEMUA', label: `Data Prestasi (${filteredApproved.length})` },
              { id: 'SDIT', label: `SDIT (${sditRows.length})` },
              { id: 'SMPIT', label: `SMPIT (${smpitRows.length})` },
              { id: 'REKAP', label: 'Rekapitulasi' },
            ] as { id: SheetTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedCell({ row: 0, col: 0 });
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white text-emerald-900 border border-slate-300 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
