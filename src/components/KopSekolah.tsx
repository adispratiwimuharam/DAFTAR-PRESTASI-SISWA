import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { LOGO_URL, type SchoolSettings } from '../types';

interface KopSekolahProps {
  school: SchoolSettings;
  compact?: boolean;
}

export function SchoolLogo({ className = 'w-16 h-16' }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-full border-2 border-emerald-800 bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0`}
        aria-label="Logo Cahaya Qurani"
      >
        <BookOpen className="w-1/2 h-1/2" />
      </div>
    );
  }

  return (
    <img
      src={LOGO_URL}
      alt="Logo Resmi Cahaya Qurani SDIT & SMPIT"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0`}
    />
  );
}

export function KopSekolah({ school, compact = false }: KopSekolahProps) {
  const contacts = [
    school.telepon && school.telepon !== '-' ? `Telp: ${school.telepon}` : '',
    school.email && school.email !== '-' ? `Email: ${school.email}` : '',
    school.website && school.website !== '-' ? `Web: ${school.website}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');

  return (
    <div className="w-full">
      <div className={`flex items-center gap-5 ${compact ? 'pb-3' : 'pb-4'}`}>
        <SchoolLogo className={compact ? 'w-14 h-14' : 'w-20 h-20'} />
        <div className="flex-1 text-center pr-6">
          <p
            className={`font-semibold tracking-wide text-emerald-800 ${
              compact ? 'text-xs' : 'text-sm'
            }`}
          >
            {school.namaYayasan.toUpperCase()}
          </p>
          <h2
            className={`font-extrabold tracking-tight text-slate-900 mt-0.5 ${
              compact ? 'text-lg' : 'text-2xl'
            }`}
          >
            {school.namaSekolah.toUpperCase()}
          </h2>
          <p className={`text-slate-600 mt-1 ${compact ? 'text-[11px]' : 'text-xs'}`}>
            {school.alamat}
          </p>
          {contacts && (
            <p className={`text-slate-500 mt-0.5 ${compact ? 'text-[11px]' : 'text-xs'}`}>
              {contacts}
            </p>
          )}
        </div>
      </div>
      <div className="border-t-[3px] border-emerald-800" />
      <div className="border-t border-emerald-800 mt-[3px]" />
    </div>
  );
}
