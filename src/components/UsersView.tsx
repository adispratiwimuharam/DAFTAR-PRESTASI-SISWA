import React, { useState } from 'react';
import { ShieldCheck, UserCheck, UserCog } from 'lucide-react';
import type { UserProfile, UserRole } from '../types';
import { BOOTSTRAP_ADMIN_EMAIL } from '../lib/firebase';

interface UsersViewProps {
  users: UserProfile[];
  currentUserId: string;
  isAdmin: boolean;
  onChangeRole: (target: UserProfile, nextRole: UserRole) => Promise<void>;
}

export function UsersView({
  users,
  currentUserId,
  isAdmin,
  onChangeRole,
}: UsersViewProps) {
  const [busyUid, setBusyUid] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-sm text-slate-600">
          Halaman Kelola Akun & Role hanya dapat diakses oleh Administrator.
        </p>
      </div>
    );
  }

  const handleToggle = async (u: UserProfile, nextRole: UserRole) => {
    setBusyUid(u.uid);
    try {
      await onChangeRole(u, nextRole);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Kontrol Akses Berbasis Role · Administrator & Guru
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
          Kelola Akun & Role Pengguna
        </h1>
      </div>

      {/* Role capability summary */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 text-emerald-800 mb-2">
            <ShieldCheck className="w-4 h-4" />
            <h2 className="text-sm font-bold text-slate-900">Administrator (admin)</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Dapat menyetujui atau menolak prestasi, mengedit dan menghapus seluruh data, mengelola
            identitas kop sekolah resmi, mengatur role pengguna lain, serta mengekspor seluruh
            laporan.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 text-slate-700 mb-2">
            <UserCheck className="w-4 h-4" />
            <h2 className="text-sm font-bold text-slate-900">Guru / Pengusul (guru)</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Dapat melihat laporan resmi, grafik, spreadsheet, melakukan export Excel/PDF/Cetak atas
            prestasi yang sudah disetujui, serta mengajukan data prestasi baru untuk diverifikasi
            admin.
          </p>
        </div>
      </section>

      {/* Registered users table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Daftar Akun Terdaftar ({users.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akun baru yang mendaftar melalui form login otomatis berstatus Guru. Ubah ke
              Administrator di bawah ini bila diperlukan.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Nama</th>
                <th className="py-3 px-3 font-semibold">Email</th>
                <th className="py-3 px-3 font-semibold">Role Saat Ini</th>
                <th className="py-3 px-4 font-semibold text-right">Ubah Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 px-4 text-center text-slate-500">
                    Belum ada pengguna terdaftar di database.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isBootstrap = u.email === BOOTSTRAP_ADMIN_EMAIL;
                  const isSelf = u.uid === currentUserId;
                  const isBusy = busyUid === u.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {u.displayName}
                        {isSelf && (
                          <span className="text-[11px] font-normal text-slate-500 ml-1.5">
                            (Anda)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">{u.email}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`font-semibold ${
                            u.role === 'admin' ? 'text-emerald-800' : 'text-slate-700'
                          }`}
                        >
                          {u.role === 'admin' ? 'Administrator' : 'Guru / Pengusul'}
                        </span>
                        {isBootstrap && (
                          <span className="text-[11px] text-slate-500 ml-1.5">· Utama</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isBootstrap ? (
                          <span className="text-[11px] text-slate-400">Admin utama terkunci</span>
                        ) : u.role === 'guru' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggle(u, 'admin')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <UserCog className="w-3.5 h-3.5" />
                            Jadikan Admin
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy || isSelf}
                            onClick={() => handleToggle(u, 'guru')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Ubah ke Guru
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
