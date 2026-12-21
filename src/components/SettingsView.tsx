import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { validateSchoolSettings, type SchoolSettings } from '../types';
import { KopSekolah } from './KopSekolah';

interface SettingsViewProps {
  school: SchoolSettings;
  isAdmin: boolean;
  onSave: (settings: SchoolSettings) => Promise<void>;
}

export function SettingsView({ school, isAdmin, onSave }: SettingsViewProps) {
  const [form, setForm] = useState<SchoolSettings>(school);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(school);
  }, [school]);

  const update = <K extends keyof SchoolSettings>(key: K, value: SchoolSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const validationErr = validateSchoolSettings(form);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 disabled:bg-slate-50 disabled:text-slate-500';
  const labelClass = 'block text-xs font-semibold text-slate-700 mb-1';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Identitas Resmi Cetak Laporan, PDF, dan Excel
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
          Pengaturan Kop Sekolah
        </h1>
      </div>

      {/* Live Preview Kop Sekolah */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="text-xs font-medium text-slate-500 mb-4">Pratinjau Kop Sekolah Resmi</p>
        <KopSekolah school={form} />
      </section>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {!isAdmin && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
            Hanya administrator yang dapat memperbarui pengaturan kop sekolah.
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="namaYayasan">
              Nama Yayasan *
            </label>
            <input
              id="namaYayasan"
              type="text"
              required
              disabled={!isAdmin}
              maxLength={140}
              value={form.namaYayasan}
              onChange={(e) => update('namaYayasan', e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="namaSekolah">
              Nama Sekolah *
            </label>
            <input
              id="namaSekolah"
              type="text"
              required
              disabled={!isAdmin}
              maxLength={140}
              value={form.namaSekolah}
              onChange={(e) => update('namaSekolah', e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="alamat">
              Alamat Lengkap Sekolah *
            </label>
            <input
              id="alamat"
              type="text"
              required
              disabled={!isAdmin}
              maxLength={240}
              value={form.alamat}
              onChange={(e) => update('alamat', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="kota">
              Kota / Kabupaten *
            </label>
            <input
              id="kota"
              type="text"
              required
              disabled={!isAdmin}
              maxLength={80}
              value={form.kota}
              onChange={(e) => update('kota', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="tahunAjaranAktif">
              Tahun Ajaran Aktif
            </label>
            <input
              id="tahunAjaranAktif"
              type="text"
              disabled={!isAdmin}
              maxLength={30}
              value={form.tahunAjaranAktif}
              onChange={(e) => update('tahunAjaranAktif', e.target.value)}
              placeholder="cth. 2026/2027"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="telepon">
              Telepon
            </label>
            <input
              id="telepon"
              type="text"
              disabled={!isAdmin}
              maxLength={60}
              value={form.telepon}
              onChange={(e) => update('telepon', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="email">
              Email Resmi
            </label>
            <input
              id="email"
              type="text"
              disabled={!isAdmin}
              maxLength={120}
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="website">
              Website
            </label>
            <input
              id="website"
              type="text"
              disabled={!isAdmin}
              maxLength={120}
              value={form.website}
              onChange={(e) => update('website', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="namaKepalaSekolah">
              Nama Kepala Sekolah
            </label>
            <input
              id="namaKepalaSekolah"
              type="text"
              disabled={!isAdmin}
              maxLength={120}
              value={form.namaKepalaSekolah}
              onChange={(e) => update('namaKepalaSekolah', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="nipKepalaSekolah">
              NIP / NIY Kepala Sekolah
            </label>
            <input
              id="nipKepalaSekolah"
              type="text"
              disabled={!isAdmin}
              maxLength={60}
              value={form.nipKepalaSekolah}
              onChange={(e) => update('nipKepalaSekolah', e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="namaPenanggungJawab">
              Nama Penanggung Jawab Prestasi
            </label>
            <input
              id="namaPenanggungJawab"
              type="text"
              disabled={!isAdmin}
              maxLength={120}
              value={form.namaPenanggungJawab}
              onChange={(e) => update('namaPenanggungJawab', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="nipPenanggungJawab">
              NIP / NIY Penanggung Jawab
            </label>
            <input
              id="nipPenanggungJawab"
              type="text"
              disabled={!isAdmin}
              maxLength={60}
              value={form.nipPenanggungJawab}
              onChange={(e) => update('nipPenanggungJawab', e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-end pt-4 border-t border-slate-200">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan Kop'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
