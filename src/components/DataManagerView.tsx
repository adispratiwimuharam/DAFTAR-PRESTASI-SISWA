import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  STATUS_LABEL,
  formatTanggalID,
  type Achievement,
  type AchievementInput,
  type StatusPrestasi,
} from '../types';
import { downloadImportTemplate, parseImportFile } from '../lib/exports';

interface DataManagerViewProps {
  achievements: Achievement[];
  currentUserId: string;
  isAdmin: boolean;
  onAddNew: () => void;
  onEdit: (item: Achievement) => void;
  onApprove: (item: Achievement, status: StatusPrestasi) => Promise<void>;
  onDelete: (item: Achievement) => Promise<void>;
  onBulkImport: (rows: AchievementInput[]) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function DataManagerView({
  achievements,
  currentUserId,
  isAdmin,
  onAddNew,
  onEdit,
  onApprove,
  onDelete,
  onBulkImport,
  onNotify,
}: DataManagerViewProps) {
  const [statusTab, setStatusTab] = useState<'SEMUA' | StatusPrestasi>('SEMUA');
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Achievement | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const counts = useMemo(() => {
    return {
      all: achievements.length,
      menunggu: achievements.filter((a) => a.status === 'menunggu').length,
      disetujui: achievements.filter((a) => a.status === 'disetujui').length,
      ditolak: achievements.filter((a) => a.status === 'ditolak').length,
    };
  }, [achievements]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return achievements
      .filter((a) => (statusTab === 'SEMUA' ? true : a.status === statusTab))
      .filter((a) => {
        if (!q) return true;
        return (
          a.namaSiswa.toLowerCase().includes(q) ||
          a.namaLomba.toLowerCase().includes(q) ||
          a.kelas.toLowerCase().includes(q) ||
          a.jenjang.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [achievements, statusTab, search]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    try {
      const parsed = await parseImportFile(file);
      if (parsed.length === 0) {
        onNotify(
          'Tidak ditemukan baris valid. Pastikan kolom memiliki Nama Siswa dan Nama Lomba.',
          'error'
        );
        return;
      }
      await onBulkImport(parsed);
    } catch {
      onNotify('Gagal membaca file Excel/CSV. Gunakan template yang tersedia.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await onDelete(confirmDelete);
      setConfirmDelete(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (item: Achievement, status: StatusPrestasi) => {
    setBusyId(item.id);
    try {
      await onApprove(item, status);
    } finally {
      setBusyId(null);
    }
  };

  const statusTextColor: Record<StatusPrestasi, string> = {
    disetujui: 'text-emerald-800',
    menunggu: 'text-amber-700',
    ditolak: 'text-red-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Database Prestasi Firestore · {isAdmin ? 'Mode Administrator' : 'Mode Guru / Pengusul'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Kelola Data & Persetujuan Prestasi
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={downloadImportTemplate}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Template Excel
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            {importing ? 'Mengimpor...' : 'Impor Excel / CSV'}
          </button>
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Prestasi
          </button>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'SEMUA', label: `Semua (${counts.all})` },
              { id: 'menunggu', label: `Menunggu (${counts.menunggu})` },
              { id: 'disetujui', label: `Disetujui (${counts.disetujui})` },
              { id: 'ditolak', label: `Ditolak (${counts.ditolak})` },
            ] as { id: 'SEMUA' | StatusPrestasi; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusTab === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari siswa, lomba, atau kelas..."
            className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Siswa / Kelas</th>
                <th className="py-3 px-3 font-semibold">Lomba & Penyelenggara</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">Kategori / Tingkat</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">Peringkat</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">Status</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-slate-500">
                    Belum ada data prestasi pada tampilan ini. Gunakan tombol{' '}
                    <strong>Tambah Prestasi</strong> atau <strong>Impor Excel / CSV</strong> untuk
                    memasukkan data asli.
                  </td>
                </tr>
              ) : (
                rows.map((item) => {
                  const canEdit =
                    isAdmin ||
                    (item.submittedBy === currentUserId && item.status === 'menunggu');
                  const isBusy = busyId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{item.namaSiswa}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.jenjang} · Kelas {item.kelas}
                          {item.nisn ? ` · ${item.nisn}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-900">{item.namaLomba}</p>
                        <p className="text-[11px] text-slate-500">{item.penyelenggara}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-slate-800">{item.kategori}</p>
                        <p className="text-[11px] text-slate-500">{item.tingkat}</p>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {item.peringkat}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatTanggalID(item.tanggal)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`font-semibold ${statusTextColor[item.status]}`}>
                          {STATUS_LABEL[item.status]}
                        </span>
                        {item.status === 'disetujui' && item.approvedByName && (
                          <p className="text-[11px] text-slate-500">oleh {item.approvedByName}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isAdmin && item.status !== 'disetujui' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(item, 'disetujui')}
                              title="Setujui untuk laporan resmi"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Setujui
                            </button>
                          )}
                          {isAdmin && item.status === 'menunggu' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(item, 'ditolak')}
                              title="Tolak pengajuan"
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Tolak
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onEdit(item)}
                              title="Edit"
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDelete(item)}
                              title="Hapus"
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal (replaces window.confirm) */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <h3 className="text-base font-bold text-slate-900">Hapus Data Prestasi?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Anda yakin ingin menghapus prestasi <strong>{confirmDelete.namaLomba}</strong> atas
              nama <strong>{confirmDelete.namaSiswa}</strong>? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {busyId === confirmDelete.id ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
