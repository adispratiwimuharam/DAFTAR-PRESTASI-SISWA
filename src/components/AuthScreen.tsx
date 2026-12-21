import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  MailCheck,
  RefreshCw,
  Send,
  LogOut,
  ArrowLeft,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  describeAuthError,
  registerWithEmail,
  requestPasswordReset,
  resendVerificationEmail,
  signInWithEmail,
  type AuthErrorDetail,
} from '../lib/firebase';
import { SchoolLogo } from './KopSekolah';

type AuthMode = 'login' | 'register' | 'reset';

export function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AuthErrorDetail | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'reset') {
      if (!email.trim()) {
        setError({ code: 'invalid-email', message: 'Masukkan alamat email akun Anda.' });
        return;
      }
      setSubmitting(true);
      try {
        await requestPasswordReset(email);
        setNotice(
          'Tautan reset password telah dikirim ke email Anda. Periksa kotak masuk atau folder spam.'
        );
      } catch (err) {
        setError(describeAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (!displayName.trim()) {
        setError({ code: 'invalid-name', message: 'Nama lengkap wajib diisi.' });
        return;
      }
      if (password.length < 6) {
        setError({ code: 'auth/weak-password', message: 'Password minimal 6 karakter.' });
        return;
      }
      if (password !== confirmPassword) {
        setError({
          code: 'password-mismatch',
          message: 'Konfirmasi password tidak sama.',
        });
        return;
      }
      setSubmitting(true);
      try {
        await registerWithEmail(displayName, email, password);
        setNotice(
          'Akun berhasil dibuat. Kami telah mengirim tautan verifikasi ke email Anda.'
        );
      } catch (err) {
        setError(describeAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login mode
    if (!email.trim() || !password) {
      setError({ code: 'missing-fields', message: 'Email dan password wajib diisi.' });
      return;
    }
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700';

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <SchoolLogo className="w-20 h-20 mb-4" />
          <p className="text-[11px] font-semibold tracking-wider text-emerald-800">
            Yayasan Pendidikan Islam Cahaya Qurani
          </p>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 mt-1">
            Sistem Prestasi & Laporan Resmi
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            SDIT & SMPIT Cahaya Qurani · Masuk dengan Email & Password
          </p>
        </div>

        {mode !== 'reset' ? (
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Akun
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke halaman Masuk
          </button>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1">
              <p className="font-medium leading-relaxed">{error.message}</p>
              {error.code && error.code !== 'unknown' && (
                <p className="font-mono text-[11px] text-red-700/80">Kode: {error.code}</p>
              )}
            </div>
          )}

          {notice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 leading-relaxed">
              {notice}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                id="auth-name"
                type="text"
                required
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nama guru atau administrator"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@cahayaqurani.sch.id"
              className={inputClass}
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-[11px] font-medium text-emerald-800 hover:underline cursor-pointer"
                  >
                    Lupa password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Konfirmasi Password
              </label>
              <input
                id="auth-confirm"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password"
                className={inputClass}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? 'Memproses...'
              : mode === 'login'
              ? 'Masuk'
              : mode === 'register'
              ? 'Buat Akun Baru'
              : 'Kirim Tautan Reset Password'}
          </button>
        </form>

        <p className="text-[11px] text-slate-500 text-center mt-5 leading-relaxed">
          {mode === 'register'
            ? 'Akun baru dimulai dengan role Guru. Administrator dapat mengubah role menjadi Admin melalui menu Akun & Role.'
            : 'Hanya akun yang telah terdaftar dan terverifikasi yang dapat mengakses database prestasi.'}
        </p>
      </div>
    </div>
  );
}

interface EmailVerificationScreenProps {
  user: User;
  onVerified: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function EmailVerificationScreen({
  user,
  onVerified,
  onSignOut,
}: EmailVerificationScreenProps) {
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResend = async () => {
    setSending(true);
    setError(null);
    setMessage(null);
    try {
      await resendVerificationEmail(user);
      setMessage('Email verifikasi berhasil dikirim ulang. Periksa kotak masuk atau folder spam.');
    } catch (err) {
      setError(describeAuthError(err).message);
    } finally {
      setSending(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    setError(null);
    setMessage(null);
    try {
      await user.reload();
      if (user.emailVerified) {
        await user.getIdToken(true);
        await onVerified();
      } else {
        setError('Email Anda belum terverifikasi. Silakan klik tautan verifikasi di email Anda terlebih dahulu.');
      }
    } catch (err) {
      setError(describeAuthError(err).message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto mb-4">
          <MailCheck className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Verifikasi Email Anda</h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Untuk menjaga keamanan database prestasi Cahaya Qurani, silakan verifikasi alamat email{' '}
          <strong className="font-mono text-xs text-slate-900">{user.email}</strong> terlebih
          dahulu sebelum melanjutkan.
        </p>

        {message && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
            {message}
          </div>
        )}
        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheck}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            {checking ? 'Memeriksa...' : 'Saya Sudah Verifikasi'}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={handleResend}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Mengirim...' : 'Kirim Ulang Email Verifikasi'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar & Ganti Akun
          </button>
        </div>
      </div>
    </div>
  );
}
