import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Printer,
  RotateCcw,
  Search,
  Table2,
  Plus,
  ArrowUpDown,
} from 'lucide-react';
import {
  JENJANG_OPTIONS,
  KATEGORI_OPTIONS,
  TINGKAT_OPTIONS,
  formatTanggalHariIni,
  formatTanggalID,
  type Achievement,
  type Jenjang,
  type KategoriPrestasi,
  type ReportFilters,
  type SchoolSettings,
  type TingkatKejuaraan,
} from '../types';
import {
  computeSummary,
  describeActiveFilters,
  exportToExcel,
  exportToPdf,
  filterApprovedAchievements,
} from '../lib/exports';
import { KopSekolah } from './KopSekolah';

interface ReportViewProps {
  achievements: Achievement[];
  school: SchoolSettings;
  filters: ReportFilters;
  onFiltersChange: (next: ReportFilters) => void;
  onOpenSpreadsheet: () => void;
  onGoToDataManager: () => void;
  onAddNew: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

type SortKey = 'tanggal' | 'namaSiswa' | 'jenjang' | 'kelas' | 'tingkat' | 'kategori';

const TINGKAT_RANK: Record<TingkatKejuaraan, number> = {
  Sekolah: 1,
  Kecamatan: 2,
  'Kabupaten/Kota': 3,
  Provinsi: 4,
  Nasional: 5,
  Internasional: 6,
};

export function ReportView({
  achievements,
  school,
  filters,
  onFiltersChange,
  onOpenSpreadsheet,
  onGoToDataManager,
  onAddNew,
  onNotify,
}: ReportViewProps) {
  const [excelMenuOpen, setExcelMenuOpen] = useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('tanggal');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Strictly approved achievements are eligible for official reports
  const allApproved = useMemo(
    () => achievements.filter((a) => a.status === 'disetujui'),
    [achievements]
  );

  // Dynamic filter options sourced strictly from real approved DB records
  const filterOptions = useMemo(() => {
    const years = Array.from(new Set(allApproved.map((a) => String(a.tahun)))).sort(
      (a, b) => Number(b) - Number(a)
    );
    const scopedForKelas =
      filters.jenjang === 'SEMUA'
        ? allApproved
        : allApproved.filter((a) => a.jenjang === filters.jenjang);
    const kelasList = Array.from(new Set(scopedForKelas.map((a) => a.kelas))).sort((a, b) =>
      a.localeCompare(b, 'id', { numeric: true })
    );
    const scopedForSiswa = scopedForKelas.filter((a) =>
      filters.kelas === 'SEMUA' ? true : a.kelas === filters.kelas
    );
    const siswaList = Array.from(new Set(scopedForSiswa.map((a) => a.namaSiswa))).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
    return { years, kelasList, siswaList };
  }, [allApproved, filters.jenjang, filters.kelas]);

  const filtered = useMemo(
    () => filterApprovedAchievements(achievements, filters),
    [achievements, filters]
  );

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'tanggal') cmp = a.tanggal.localeCompare(b.tanggal);
      else if (sortKey === 'namaSiswa') cmp = a.namaSiswa.localeCompare(b.namaSiswa, 'id');
      else if (sortKey === 'jenjang') cmp = a.jenjang.localeCompare(b.jenjang);
      else if (sortKey === 'kelas') cmp = a.kelas.localeCompare(b.kelas, 'id', { numeric: true });
      else if (sortKey === 'kategori') cmp = a.kategori.localeCompare(b.kategori, 'id');
      else if (sortKey === 'tingkat') cmp = TINGKAT_RANK[a.tingkat] - TINGKAT_RANK[b.tingkat];
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const summary = useMemo(() => computeSummary(filtered), [filtered]);
  const filterDescription = useMemo(() => describeActiveFilters(filters), [filters]);

  const hasActiveFilter =
    filters.jenjang !== 'SEMUA' ||
    filters.tahun !== 'SEMUA' ||
    filters.kelas !== 'SEMUA' ||
    filters.siswa !== 'SEMUA' ||
    filters.kategori !== 'SEMUA' ||
    filters.tingkat !== 'SEMUA' ||
    filters.search.trim() !== '';

  const pendingCount = useMemo(
    () => achievements.filter((a) => a.status === 'menunggu').length,
    [achievements]
  );

  const updateFilter = <K extends keyof ReportFilters>(key: K, value: ReportFilters[K]) => {
    const next: ReportFilters = { ...filters, [key]: value };
    if (key === 'jenjang') {
      next.kelas = 'SEMUA';
      next.siswa = 'SEMUA';
    } else if (key === 'kelas') {
      next.siswa = 'SEMUA';
    }
    onFiltersChange(next);
  };

  const resetFilters = () => {
    onFiltersChange({
      jenjang: 'SEMUA',
      tahun: 'SEMUA',
      kelas: 'SEMUA',
      siswa: 'SEMUA',
      kategori: 'SEMUA',
      tingkat: 'SEMUA',
      search: '',
    });
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'tanggal' ? 'desc' : 'asc');
    }
  };

  const handleExportExcel = (scope: 'FILTERED' | 'ALL_APPROVED' | 'SDIT' | 'SMPIT') => {
    setExcelMenuOpen(false);
    const source = scope === 'FILTERED' ? filtered : allApproved;
    const count =
      scope === 'SDIT'
        ? source.filter((i) => i.jenjang === 'SDIT').length
        : scope === 'SMPIT'
        ? source.filter((i) => i.jenjang === 'SMPIT').length
        : source.length;
    if (count === 0) {
      onNotify('Tidak ada prestasi yang disetujui untuk diekspor pada pilihan ini.', 'error');
      return;
    }
    const fileName = exportToExcel(source, school, filters, scope);
    onNotify(`Berhasil mengunduh file Excel: ${fileName}`);
  };

  const handleDownloadPdf = async (scope: 'FILTERED' | 'SDIT' | 'SMPIT') => {
    setPdfMenuOpen(false);
    const source = scope === 'FILTERED' ? filtered : allApproved;
    const count =
      scope === 'SDIT'
        ? source.filter((i) => i.jenjang === 'SDIT').length
        : scope === 'SMPIT'
        ? source.filter((i) => i.jenjang === 'SMPIT').length
        : source.length;
    if (count === 0) {
      onNotify('Tidak ada prestasi yang disetujui untuk dibuat PDF pada pilihan ini.', 'error');
      return;
    }
    setExportingPdf(true);
    try {
      const fileName = await exportToPdf(source, school, filters, scope);
      onNotify(`Berhasil mengunduh laporan PDF: ${fileName}`);
    } catch {
      onNotify('Gagal membuat file PDF. Silakan coba lagi.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    setExcelMenuOpen(false);
    setPdfMenuOpen(false);
    window.print();
  };

  const selectClass =
    'w-full px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700';

  return (
    <div className="space-y-6">
      {/* Screen-only interactive report workspace */}
      <div className="no-print space-y-6">
        {/* Heading + Required 4 Action Buttons */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Sumber Database Langsung · Hanya Prestasi Disetujui
              {pendingCount > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <button
                    type="button"
                    onClick={onGoToDataManager}
                    className="text-amber-700 hover:underline font-medium cursor-pointer"
                  >
                    {pendingCount} menunggu persetujuan
                  </button>
                </>
              )}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
              Laporan & Rekapitulasi Prestasi
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* EXPORT EXCEL */}
            <div className="relative">
              <div className="inline-flex rounded-lg overflow-hidden border border-emerald-800">
                <button
                  type="button"
                  onClick={() => handleExportExcel('FILTERED')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wide text-white bg-emerald-800 hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  EXPORT EXCEL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExcelMenuOpen((v) => !v);
                    setPdfMenuOpen(false);
                  }}
                  aria-label="Pilihan export Excel"
                  className="px-2 py-2 text-white bg-emerald-800 hover:bg-emerald-900 border-l border-emerald-700 transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
              {excelMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-30">
                  <button
                    type="button"
                    onClick={() => handleExportExcel('FILTERED')}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Sesuai Filter Aktif ({filtered.length} data)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportExcel('ALL_APPROVED')}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Semua Data Disetujui ({allApproved.length} data)
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => handleExportExcel('SDIT')}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Khusus Jenjang SDIT ({allApproved.filter((a) => a.jenjang === 'SDIT').length} data)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportExcel('SMPIT')}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Khusus Jenjang SMPIT ({allApproved.filter((a) => a.jenjang === 'SMPIT').length} data)
                  </button>
                </div>
              )}
            </div>

            {/* DOWNLOAD PDF */}
            <div className="relative">
              <div className="inline-flex rounded-lg overflow-hidden border border-slate-800">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => handleDownloadPdf('FILTERED')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wide text-white bg-slate-800 hover:bg-slate-900 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileText className="w-4 h-4" />
                  {exportingPdf ? 'MEMPROSES...' : 'DOWNLOAD PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPdfMenuOpen((v) => !v);
                    setExcelMenuOpen(false);
                  }}
                  aria-label="Pilihan download PDF"
                  className="px-2 py-2 text-white bg-slate-800 hover:bg-slate-900 border-l border-slate-700 transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
              {pdfMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-30">
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf('FILTERED')}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    PDF Sesuai Filter Aktif
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf('SDIT')}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    PDF Khusus SDIT
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf('SMPIT')}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    PDF Khusus SMPIT
                  </button>
                </div>
              )}
            </div>

            {/* CETAK LAPORAN */}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wide text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              CETAK LAPORAN
            </button>

            {/* BUKA SPREADSHEET */}
            <button
              type="button"
              onClick={onOpenSpreadsheet}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wide text-emerald-900 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Table2 className="w-4 h-4" />
              BUKA SPREADSHEET
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            {/* Segmented Jenjang Switch */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['SEMUA', ...JENJANG_OPTIONS] as ('SEMUA' | Jenjang)[]).map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => updateFilter('jenjang', j)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filters.jenjang === j
                      ? 'bg-white text-emerald-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {j === 'SEMUA' ? 'Semua Jenjang' : j}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => updateFilter('search', e.target.value)}
                  placeholder="Cari nama siswa, lomba, sertifikat..."
                  className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
              </div>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1" htmlFor="filter-tahun">
                Tahun
              </label>
              <select
                id="filter-tahun"
                value={filters.tahun}
                onChange={(e) => updateFilter('tahun', e.target.value)}
                className={selectClass}
              >
                <option value="SEMUA">Semua Tahun</option>
                {filterOptions.years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1" htmlFor="filter-kelas">
                Kelas
              </label>
              <select
                id="filter-kelas"
                value={filters.kelas}
                onChange={(e) => updateFilter('kelas', e.target.value)}
                className={selectClass}
              >
                <option value="SEMUA">Semua Kelas</option>
                {filterOptions.kelasList.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1" htmlFor="filter-siswa">
                Siswa
              </label>
              <select
                id="filter-siswa"
                value={filters.siswa}
                onChange={(e) => updateFilter('siswa', e.target.value)}
                className={selectClass}
              >
                <option value="SEMUA">Semua Siswa</option>
                {filterOptions.siswaList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1" htmlFor="filter-kategori">
                Kategori
              </label>
              <select
                id="filter-kategori"
                value={filters.kategori}
                onChange={(e) => updateFilter('kategori', e.target.value as 'SEMUA' | KategoriPrestasi)}
                className={selectClass}
              >
                <option value="SEMUA">Semua Kategori</option>
                {KATEGORI_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1" htmlFor="filter-tingkat">
                Tingkat Kejuaraan
              </label>
              <select
                id="filter-tingkat"
                value={filters.tingkat}
                onChange={(e) => updateFilter('tingkat', e.target.value as 'SEMUA' | TingkatKejuaraan)}
                className={selectClass}
              >
                <option value="SEMUA">Semua Tingkat</option>
                {TINGKAT_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Automatic Rekapitulasi KPI Strip (Single elevation, hairline grid dividers) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Total Prestasi Disetujui</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums mt-1.5">{summary.total}</p>
            <p className="text-xs text-slate-500 mt-1">
              {allApproved.length > 0
                ? `${Math.round((summary.total / allApproved.length) * 100)}% dari total resmi`
                : 'Belum ada data resmi'}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Prestasi SDIT</p>
            <p className="text-3xl font-bold text-emerald-800 tabular-nums mt-1.5">{summary.sdit}</p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.total > 0
                ? `${Math.round((summary.sdit / summary.total) * 100)}% porsi filter aktif`
                : 'Jenjang Sekolah Dasar'}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Prestasi SMPIT</p>
            <p className="text-3xl font-bold text-amber-700 tabular-nums mt-1.5">{summary.smpit}</p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.total > 0
                ? `${Math.round((summary.smpit / summary.total) * 100)}% porsi filter aktif`
                : 'Jenjang Menengah Pertama'}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Siswa Berprestasi (Unik)</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums mt-1.5">
              {summary.uniqueStudents}
            </p>
            <p className="text-xs text-slate-500 mt-1">Berdasarkan NISN / nama siswa</p>
          </div>
        </section>

        {/* Empty State if database has zero approved records */}
        {allApproved.length === 0 ? (
          <section className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto mb-4">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Belum Ada Prestasi yang Disetujui di Database
            </h2>
            <p className="text-sm text-slate-600 max-w-lg mx-auto mt-2 leading-relaxed">
              Aplikasi ini menggunakan data asli langsung dari database Firestore tanpa data contoh.
              Tambahkan atau impor data prestasi siswa asli melalui menu Kelola Data untuk melihat
              grafik, spreadsheet, export Excel, download PDF, dan cetak laporan resmi.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Prestasi Pertama
              </button>
              <button
                type="button"
                onClick={onGoToDataManager}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                Buka Kelola Data / Impor Excel
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Charts Grid */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Chart 1: Tingkat Kejuaraan SDIT vs SMPIT */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="mb-4">
                  <h2 className="text-sm font-bold text-slate-900">
                    Prestasi per Tingkat Kejuaraan
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Perbandingan capaian disetujui jenjang SDIT dan SMPIT
                  </p>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={summary.byTingkat}
                      margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="tingkat"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="SDIT" fill="#065f46" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      <Bar dataKey="SMPIT" fill="#b45309" radius={[4, 4, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Chart 2: Distribusi Kategori */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="mb-4">
                  <h2 className="text-sm font-bold text-slate-900">
                    Distribusi per Kategori Prestasi
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Jumlah prestasi disetujui berdasarkan bidang lomba
                  </p>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={summary.byKategori}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="kategori"
                        width={110}
                        tick={{ fontSize: 11, fill: '#334155' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="jumlah"
                        name="Jumlah"
                        fill="#065f46"
                        radius={[0, 4, 4, 0]}
                        maxBarSize={22}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            {/* Chart 3: Tren Tahunan & Rekap Per Kelas */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
                <div className="mb-4">
                  <h2 className="text-sm font-bold text-slate-900">Tren Prestasi per Tahun</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Perkembangan jumlah prestasi resmi berdasarkan tahun pelaksanaan
                  </p>
                </div>
                {summary.byTahun.length === 0 ? (
                  <div className="h-[220px] flex items-center justify-center text-xs text-slate-500">
                    Tidak ada data pada filter aktif.
                  </div>
                ) : (
                  <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={summary.byTahun}
                        margin={{ top: 8, right: 16, left: -16, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="tahun"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          axisLine={{ stroke: '#cbd5e1' }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: '#475569' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar
                          dataKey="SDIT"
                          stackId="a"
                          fill="#065f46"
                          maxBarSize={44}
                        />
                        <Bar
                          dataKey="SMPIT"
                          stackId="a"
                          fill="#b45309"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={44}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                <div className="mb-3">
                  <h2 className="text-sm font-bold text-slate-900">Rekap per Kelas</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Ringkasan otomatis per rombel</p>
                </div>
                <div className="overflow-y-auto max-h-[220px] flex-1">
                  {summary.byKelas.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">Belum ada data.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-2 text-left font-semibold">Jenjang</th>
                          <th className="py-2 text-left font-semibold">Kelas</th>
                          <th className="py-2 text-right font-semibold">Jumlah</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {summary.byKelas.map((row) => (
                          <tr key={`${row.jenjang}-${row.kelas}`}>
                            <td className="py-2 text-slate-600">{row.jenjang}</td>
                            <td className="py-2 font-medium text-slate-900">Kelas {row.kelas}</td>
                            <td className="py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {row.jumlah}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </section>

            {/* Official Report Table */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Daftar Prestasi Resmi ({filtered.length} baris)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{filterDescription}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-3 px-4 font-semibold w-10">No</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort('jenjang')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          Jenjang <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort('kelas')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          Kelas <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort('namaSiswa')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          Nama Siswa <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold">Nama Lomba / Kegiatan</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort('kategori')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          Kategori <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort('tingkat')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          Tingkat <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Peringkat</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort('tanggal')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          Tanggal <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">No. Sertifikat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sorted.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-10 px-4 text-center text-slate-500">
                          Tidak ada prestasi disetujui yang cocok dengan filter aktif.{' '}
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="text-emerald-800 font-semibold hover:underline cursor-pointer"
                          >
                            Reset filter
                          </button>
                        </td>
                      </tr>
                    ) : (
                      sorted.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                            {item.jenjang}
                          </td>
                          <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                            {item.kelas}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-semibold text-slate-900">{item.namaSiswa}</p>
                            {item.nisn && (
                              <p className="text-[11px] font-mono text-slate-500">{item.nisn}</p>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-slate-900">{item.namaLomba}</p>
                            <p className="text-[11px] text-slate-500">{item.penyelenggara}</p>
                          </td>
                          <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                            {item.kategori}
                          </td>
                          <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                            {item.tingkat}
                          </td>
                          <td className="py-3 px-3 font-semibold text-emerald-800 whitespace-nowrap">
                            {item.peringkat}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {formatTanggalID(item.tanggal)}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                            {item.nomorSertifikat || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>

      {/* Print-only Official School Report Layout with Kop Sekolah & Logo Cahaya Qurani */}
      <div className="print-only bg-white text-slate-900">
        <KopSekolah school={school} />

        <div className="text-center mt-5 mb-4">
          <h1 className="text-lg font-extrabold tracking-wide text-slate-900">
            LAPORAN RESMI PRESTASI SISWA{' '}
            {filters.jenjang === 'SEMUA' ? 'SDIT & SMPIT' : `JENJANG ${filters.jenjang}`}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Tahun Ajaran: {school.tahunAjaranAktif || '-'} · {filterDescription} · Status: Disetujui
          </p>
        </div>

        {/* Summary strip for print */}
        <table className="w-full border-collapse border border-slate-300 text-xs mb-4">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="border border-slate-300 py-1.5 px-3 text-center font-semibold">
                Total Prestasi Disetujui
              </th>
              <th className="border border-slate-300 py-1.5 px-3 text-center font-semibold">
                Prestasi SDIT
              </th>
              <th className="border border-slate-300 py-1.5 px-3 text-center font-semibold">
                Prestasi SMPIT
              </th>
              <th className="border border-slate-300 py-1.5 px-3 text-center font-semibold">
                Siswa Berprestasi (Unik)
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 py-2 px-3 text-center text-base font-bold font-mono tabular-nums text-emerald-800">
                {summary.total}
              </td>
              <td className="border border-slate-300 py-2 px-3 text-center text-base font-bold font-mono tabular-nums text-emerald-800">
                {summary.sdit}
              </td>
              <td className="border border-slate-300 py-2 px-3 text-center text-base font-bold font-mono tabular-nums text-amber-700">
                {summary.smpit}
              </td>
              <td className="border border-slate-300 py-2 px-3 text-center text-base font-bold font-mono tabular-nums text-slate-900">
                {summary.uniqueStudents}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Detailed official table for print */}
        <div className="print-table-wrapper">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead>
              <tr className="bg-emerald-800 text-white">
                <th className="border border-emerald-900 py-1.5 px-1.5 text-center">No</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-center">Jenjang</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Kelas</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Nama Siswa</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Nama Lomba / Kegiatan</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Kategori</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Tingkat</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Peringkat</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Penyelenggara</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">Tanggal</th>
                <th className="border border-emerald-900 py-1.5 px-1.5 text-left">No. Sertifikat</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={11} className="border border-slate-300 py-6 text-center text-slate-500">
                    Tidak ada data prestasi yang disetujui pada filter yang dipilih.
                  </td>
                </tr>
              ) : (
                sorted.map((item, idx) => (
                  <tr key={item.id} className={idx % 2 === 1 ? 'bg-slate-50' : ''}>
                    <td className="border border-slate-300 py-1 px-1.5 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-1 px-1.5 text-center font-semibold">
                      {item.jenjang}
                    </td>
                    <td className="border border-slate-300 py-1 px-1.5">{item.kelas}</td>
                    <td className="border border-slate-300 py-1 px-1.5 font-medium">
                      {item.namaSiswa}
                      {item.nisn ? ` (${item.nisn})` : ''}
                    </td>
                    <td className="border border-slate-300 py-1 px-1.5">{item.namaLomba}</td>
                    <td className="border border-slate-300 py-1 px-1.5">{item.kategori}</td>
                    <td className="border border-slate-300 py-1 px-1.5">{item.tingkat}</td>
                    <td className="border border-slate-300 py-1 px-1.5 font-semibold">
                      {item.peringkat}
                    </td>
                    <td className="border border-slate-300 py-1 px-1.5">{item.penyelenggara}</td>
                    <td className="border border-slate-300 py-1 px-1.5 whitespace-nowrap tabular-nums">
                      {formatTanggalID(item.tanggal)}
                    </td>
                    <td className="border border-slate-300 py-1 px-1.5 font-mono">
                      {item.nomorSertifikat || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Official signatures */}
        <div className="print-break-avoid mt-10 flex justify-between text-xs px-8">
          <div className="w-64">
            <p>Mengetahui,</p>
            <p className="font-semibold">Kepala Sekolah</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {school.namaKepalaSekolah || '___________________________'}
            </p>
            {school.nipKepalaSekolah && <p className="mt-0.5">NIP/NIY. {school.nipKepalaSekolah}</p>}
          </div>
          <div className="w-64">
            <p>
              {school.kota}, {formatTanggalHariIni()}
            </p>
            <p className="font-semibold">Penanggung Jawab Prestasi</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {school.namaPenanggungJawab || '___________________________'}
            </p>
            {school.nipPenanggungJawab && (
              <p className="mt-0.5">NIP/NIY. {school.nipPenanggungJawab}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
