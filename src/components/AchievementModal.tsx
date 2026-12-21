import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  JENJANG_OPTIONS,
  KATEGORI_OPTIONS,
  STATUS_OPTIONS,
  STATUS_LABEL,
  TINGKAT_OPTIONS,
  validateAchievementInput,
  type Achievement,
  type AchievementInput,
  type Jenjang,
  type KategoriPrestasi,
  type StatusPrestasi,
  type TingkatKejuaraan,
} from '../types';

interface AchievementModalProps {
  open: boolean;
  isAdmin: boolean;
  editing: Achievement | null;
  onClose: () => void;
  onSave: (input: AchievementInput, editingId?: string) => Promise<void>;
}

function getDefaultForm(): AchievementInput {
  const today = new Date().toISOString().slice(0, 10);
  return {
    namaSiswa: '',
    nisn: '',
    jenjang: 'SDIT',
    kelas: '',
    tahun: new Date().getFullYear(),
    tanggal: today,
    namaLomba: '',
    kategori: 'Tahfidz',
    tingkat: 'Kabupaten/Kota',
    peringkat: '',
    penyelenggara: '',
    pembimbing: '',
    nomorSertifikat: '',
    catatan: '',
    status: 'menunggu',
  };
}

export function AchievementModal({
  open,
  isAdmin,
  editing,
  onClose,
  onSave,
}: AchievementModalProps) {
  const [form, setForm] = useState<AchievementInput>(getDefaultForm());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        namaSiswa: editing.namaSiswa,
        nisn: editing.nisn,
        jenjang: editing.jenjang,
        kelas: editing.kelas,
        tahun: editing.tahun,
        tanggal: editing.tanggal,
        namaLomba: editing.namaLomba,
        kategori: editing.kategori,
        tingkat: editing.tingkat,
        peringkat: editing.peringkat,
        penyelenggara: editing.penyelenggara,
        pembimbing: editing.pembimbing,
        nomorSertifikat: editing.nomorSertifikat,
        catatan: editing.catatan,
        status: editing.status,
      });
    } else {
      setForm({
        ...getDefaultForm(),
        status: isAdmin ? 'disetujui' : 'menunggu',
      });
    }
  }, [open, editing, isAdmin]);

  if (!open) return null;

  const update = <K extends keyof AchievementInput>(key: K, value: AchievementInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleTanggalChange = (val: string) => {
    const yearMatch = val.match(/^(\d{4})-/);
    setForm((prev) => ({
      ...prev,
      tanggal: val,
      tahun: yearMatch ? Number(yearMatch[1]) : prev.tahun,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateAchievementInput(form);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(form, editing?.id);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data prestasi.';
      setError(msg.includes('permission') ? 'Anda tidak memiliki izin untuk menyimpan perubahan ini.' : msg);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700';
  const labelClass = 'block text-xs font-semibold text-slate-700 mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievement-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div>
            <h2 id="achievement-modal-title" className="text-lg font-bold text-slate-900">
              {editing ? 'Edit Data Prestasi' : 'Tambah Data Prestasi Baru'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? 'Hanya prestasi berstatus Disetujui yang tampil di laporan resmi dan grafik.'
                : 'Data yang diajukan akan berstatus Menunggu hingga disetujui oleh administrator.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className={labelClass} htmlFor="namaSiswa">
                Nama Siswa *
              </label>
              <input
                id="namaSiswa"
                type="text"
                required
                maxLength={120}
                value={form.namaSiswa}
                onChange={(e) => update('namaSiswa', e.target.value)}
                placeholder="Nama lengkap siswa"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="nisn">
                NISN / NIS
              </label>
              <input
                id="nisn"
                type="text"
                maxLength={30}
                value={form.nisn}
                onChange={(e) => update('nisn', e.target.value)}
                placeholder="Opsional"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="jenjang">
                  Jenjang *
                </label>
                <select
                  id="jenjang"
                  value={form.jenjang}
                  onChange={(e) => update('jenjang', e.target.value as Jenjang)}
                  className={inputClass}
                >
                  {JENJANG_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="kelas">
                  Kelas *
                </label>
                <input
                  id="kelas"
                  type="text"
                  required
                  maxLength={30}
                  value={form.kelas}
                  onChange={(e) => update('kelas', e.target.value)}
                  placeholder="cth. 5A / 8B"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className={labelClass} htmlFor="namaLomba">
                Nama Lomba / Kegiatan *
              </label>
              <input
                id="namaLomba"
                type="text"
                required
                maxLength={180}
                value={form.namaLomba}
                onChange={(e) => update('namaLomba', e.target.value)}
                placeholder="cth. Musabaqah Hifdzil Quran Juz 30"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="kategori">
                Kategori *
              </label>
              <select
                id="kategori"
                value={form.kategori}
                onChange={(e) => update('kategori', e.target.value as KategoriPrestasi)}
                className={inputClass}
              >
                {KATEGORI_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor="tingkat">
                Tingkat Kejuaraan *
              </label>
              <select
                id="tingkat"
                value={form.tingkat}
                onChange={(e) => update('tingkat', e.target.value as TingkatKejuaraan)}
                className={inputClass}
              >
                {TINGKAT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor="peringkat">
                Peringkat / Capaian *
              </label>
              <input
                id="peringkat"
                type="text"
                required
                maxLength={60}
                value={form.peringkat}
                onChange={(e) => update('peringkat', e.target.value)}
                placeholder="cth. Juara 1 / Medali Emas"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="penyelenggara">
                Penyelenggara *
              </label>
              <input
                id="penyelenggara"
                type="text"
                required
                maxLength={160}
                value={form.penyelenggara}
                onChange={(e) => update('penyelenggara', e.target.value)}
                placeholder="cth. Dinas Pendidikan / Kemenag"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="tanggal">
                Tanggal Prestasi *
              </label>
              <input
                id="tanggal"
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => handleTanggalChange(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="tahun">
                Tahun *
              </label>
              <input
                id="tahun"
                type="number"
                required
                min={2000}
                max={2100}
                value={form.tahun}
                onChange={(e) => update('tahun', Number(e.target.value))}
                className={`${inputClass} tabular-nums font-mono`}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="pembimbing">
                Pembimbing / Guru Pendamping
              </label>
              <input
                id="pembimbing"
                type="text"
                maxLength={120}
                value={form.pembimbing}
                onChange={(e) => update('pembimbing', e.target.value)}
                placeholder="Opsional"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="nomorSertifikat">
                Nomor Sertifikat / Piagam
              </label>
              <input
                id="nomorSertifikat"
                type="text"
                maxLength={100}
                value={form.nomorSertifikat}
                onChange={(e) => update('nomorSertifikat', e.target.value)}
                placeholder="Opsional"
                className={`${inputClass} font-mono`}
              />
            </div>

            {isAdmin && (
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="status">
                  Status Persetujuan
                </label>
                <select
                  id="status"
                  value={form.status ?? 'menunggu'}
                  onChange={(e) => update('status', e.target.value as StatusPrestasi)}
                  className={inputClass}
                >
                  {(editing ? STATUS_OPTIONS : (['menunggu', 'disetujui'] as StatusPrestasi[])).map(
                    (st) => (
                      <option key={st} value={st}>
                        {STATUS_LABEL[st]}
                      </option>
                    )
                  )}
                </select>
              </div>
            )}

            <div className="md:col-span-2">
              <label className={labelClass} htmlFor="catatan">
                Catatan Tambahan
              </label>
              <textarea
                id="catatan"
                rows={2}
                maxLength={500}
                value={form.catatan}
                onChange={(e) => update('catatan', e.target.value)}
                placeholder="Opsional"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Prestasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
