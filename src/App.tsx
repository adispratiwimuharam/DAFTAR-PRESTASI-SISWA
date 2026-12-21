import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BarChart3,
  Building2,
  Database,
  LogOut,
  Menu,
  Plus,
  Table2,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  clampStr,
  DEFAULT_SCHOOL_SETTINGS,
  INITIAL_REPORT_FILTERS,
  type Achievement,
  type AchievementInput,
  type ReportFilters,
  type SchoolSettings,
  type StatusPrestasi,
  type UserProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SchoolLogo } from './components/KopSekolah';
import { ReportView } from './components/ReportView';
import { SpreadsheetView } from './components/SpreadsheetView';
import { DataManagerView } from './components/DataManagerView';
import { SettingsView } from './components/SettingsView';
import { AchievementModal } from './components/AchievementModal';

type NavView = 'laporan' | 'spreadsheet' | 'data' | 'pengaturan';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

function mapDocToAchievement(id: string, data: Record<string, unknown>): Achievement {
  return {
    id,
    namaSiswa: String(data.namaSiswa ?? ''),
    nisn: String(data.nisn ?? ''),
    jenjang: data.jenjang === 'SMPIT' ? 'SMPIT' : 'SDIT',
    kelas: String(data.kelas ?? ''),
    tahun: Number(data.tahun ?? new Date().getFullYear()),
    tanggal: String(data.tanggal ?? ''),
    namaLomba: String(data.namaLomba ?? ''),
    kategori: (data.kategori as Achievement['kategori']) ?? 'Lainnya',
    tingkat: (data.tingkat as Achievement['tingkat']) ?? 'Sekolah',
    peringkat: String(data.peringkat ?? ''),
    penyelenggara: String(data.penyelenggara ?? ''),
    pembimbing: String(data.pembimbing ?? ''),
    nomorSertifikat: String(data.nomorSertifikat ?? ''),
    catatan: String(data.catatan ?? ''),
    status:
      data.status === 'disetujui' || data.status === 'ditolak' ? data.status : 'menunggu',
    submittedBy: String(data.submittedBy ?? ''),
    submittedByName: String(data.submittedByName ?? ''),
    approvedBy: String(data.approvedBy ?? ''),
    approvedByName: String(data.approvedByName ?? ''),
    createdAt: data.createdAt as Achievement['createdAt'],
    updatedAt: data.updatedAt as Achievement['updatedAt'],
  };
}

function GoogleIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-full h-full block"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<NavView>('laporan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(DEFAULT_SCHOOL_SETTINGS);
  const [filters, setFilters] = useState<ReportFilters>(INITIAL_REPORT_FILTERS);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Achievement | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Initial Firestore connectivity validation
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setProfile(null);
        setIsAdmin(false);
        setAchievements([]);
        setAuthReady(true);
        return;
      }

      setUser(currentUser);
      setAuthError(null);

      try {
        const isBootAdmin =
          currentUser.emailVerified && currentUser.email === BOOTSTRAP_ADMIN_EMAIL;

        // Check if user is in /admins collection
        let inAdminCollection = false;
        if (!isBootAdmin && currentUser.emailVerified) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            inAdminCollection = adminSnap.exists();
          } catch {
            inAdminCollection = false;
          }
        }
        const computedIsAdmin = isBootAdmin || inAdminCollection;
        setIsAdmin(computedIsAdmin);

        // Ensure /users/{uid} profile exists
        const userRef = doc(db, 'users', currentUser.uid);
        const existingSnap = await getDoc(userRef);
        const displayName = clampStr(
          currentUser.displayName || currentUser.email?.split('@')[0] || 'Pengguna',
          120
        );
        const email = clampStr(currentUser.email || '', 160);

        if (!existingSnap.exists()) {
          if (currentUser.emailVerified && email) {
            const newProfile: UserProfile = {
              uid: currentUser.uid,
              email,
              displayName,
              role: computedIsAdmin ? 'admin' : 'guru',
            };
            await setDoc(userRef, {
              ...newProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setProfile(newProfile);
          }
        } else {
          const data = existingSnap.data();
          setProfile({
            uid: currentUser.uid,
            email: String(data.email ?? email),
            displayName: String(data.displayName ?? displayName),
            role: computedIsAdmin || data.role === 'admin' ? 'admin' : 'guru',
          });
        }
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setAuthError(
            'Kuota harian database Firestore telah tercapai. Silakan coba lagi besok.'
          );
        } else {
          console.error('Profile initialization error:', err);
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  // Load Kop Sekolah settings once authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    const loadSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'kop_sekolah'));
        if (active && snap.exists()) {
          const d = snap.data();
          setSchoolSettings({
            namaYayasan: String(d.namaYayasan ?? DEFAULT_SCHOOL_SETTINGS.namaYayasan),
            namaSekolah: String(d.namaSekolah ?? DEFAULT_SCHOOL_SETTINGS.namaSekolah),
            alamat: String(d.alamat ?? DEFAULT_SCHOOL_SETTINGS.alamat),
            telepon: String(d.telepon ?? '-'),
            email: String(d.email ?? '-'),
            website: String(d.website ?? '-'),
            kota: String(d.kota ?? 'Indonesia'),
            namaKepalaSekolah: String(d.namaKepalaSekolah ?? ''),
            nipKepalaSekolah: String(d.nipKepalaSekolah ?? ''),
            namaPenanggungJawab: String(d.namaPenanggungJawab ?? ''),
            nipPenanggungJawab: String(d.nipPenanggungJawab ?? ''),
            tahunAjaranAktif: String(d.tahunAjaranAktif ?? '2026/2027'),
          });
        }
      } catch (err) {
        console.error('Failed to load school settings:', err);
      }
    };
    void loadSettings();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  // Live achievements subscription (strictly rule-compliant queries)
  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingData(true);

    const path = 'achievements';
    const unsubs: Unsubscribe[] = [];

    if (isAdmin) {
      const q = query(collection(db, path), limit(500));
      unsubs.push(
        onSnapshot(
          q,
          (snapshot) => {
            const list = snapshot.docs.map((d) =>
              mapDocToAchievement(d.id, d.data() as Record<string, unknown>)
            );
            setAchievements(list);
            setLoadingData(false);
          },
          (error) => {
            setLoadingData(false);
            handleFirestoreError(error, OperationType.LIST, path);
          }
        )
      );
    } else {
      let approvedDocs: Achievement[] = [];
      let ownDocs: Achievement[] = [];
      const mergeAndSet = () => {
        const map = new Map<string, Achievement>();
        approvedDocs.forEach((a) => map.set(a.id, a));
        ownDocs.forEach((a) => map.set(a.id, a));
        setAchievements(Array.from(map.values()));
        setLoadingData(false);
      };

      const approvedQ = query(
        collection(db, path),
        where('status', '==', 'disetujui'),
        limit(500)
      );
      unsubs.push(
        onSnapshot(
          approvedQ,
          (snapshot) => {
            approvedDocs = snapshot.docs.map((d) =>
              mapDocToAchievement(d.id, d.data() as Record<string, unknown>)
            );
            mergeAndSet();
          },
          (error) => {
            setLoadingData(false);
            handleFirestoreError(error, OperationType.LIST, path);
          }
        )
      );

      const ownQ = query(
        collection(db, path),
        where('submittedBy', '==', user.uid),
        limit(100)
      );
      unsubs.push(
        onSnapshot(
          ownQ,
          (snapshot) => {
            ownDocs = snapshot.docs.map((d) =>
              mapDocToAchievement(d.id, d.data() as Record<string, unknown>)
            );
            mergeAndSet();
          },
          (error) => {
            setLoadingData(false);
            handleFirestoreError(error, OperationType.LIST, path);
          }
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAdmin]);

  const handleLogin = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Proses masuk dibatalkan atau pop-up diblokir. Silakan coba lagi.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setActiveView('laporan');
  };

  const handleSaveAchievement = async (input: AchievementInput, editingId?: string) => {
    if (!user) return;
    const actorName = clampStr(
      profile?.displayName || user.displayName || user.email || 'Admin',
      120
    );

    const payloadBase = {
      namaSiswa: clampStr(input.namaSiswa, 120),
      nisn: clampStr(input.nisn, 30),
      jenjang: input.jenjang,
      kelas: clampStr(input.kelas, 30),
      tahun: Number(input.tahun),
      tanggal: clampStr(input.tanggal, 10),
      namaLomba: clampStr(input.namaLomba, 180),
      kategori: input.kategori,
      tingkat: input.tingkat,
      peringkat: clampStr(input.peringkat, 60),
      penyelenggara: clampStr(input.penyelenggara, 160),
      pembimbing: clampStr(input.pembimbing, 120),
      nomorSertifikat: clampStr(input.nomorSertifikat, 100),
      catatan: clampStr(input.catatan, 500),
    };

    try {
      if (editingId) {
        const ref = doc(db, 'achievements', editingId);
        if (isAdmin) {
          const nextStatus: StatusPrestasi = input.status ?? 'menunggu';
          const isApproved = nextStatus === 'disetujui';
          await updateDoc(ref, {
            ...payloadBase,
            status: nextStatus,
            approvedBy: isApproved ? user.uid : '',
            approvedByName: isApproved ? actorName : '',
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            ...payloadBase,
            updatedAt: serverTimestamp(),
          });
        }
        notify('Perubahan data prestasi berhasil disimpan.');
      } else {
        const newRef = doc(collection(db, 'achievements'));
        const nextStatus: StatusPrestasi =
          isAdmin && input.status === 'disetujui' ? 'disetujui' : 'menunggu';
        await setDoc(newRef, {
          ...payloadBase,
          status: nextStatus,
          submittedBy: user.uid,
          submittedByName: actorName,
          approvedBy: nextStatus === 'disetujui' ? user.uid : '',
          approvedByName: nextStatus === 'disetujui' ? actorName : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(
          nextStatus === 'disetujui'
            ? 'Prestasi berhasil ditambahkan dan masuk ke laporan resmi.'
            : 'Prestasi berhasil diajukan dan menunggu persetujuan admin.'
        );
      }
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `achievements/${editingId}` : 'achievements'
      );
    }
  };

  const handleApproveAchievement = async (item: Achievement, status: StatusPrestasi) => {
    if (!user || !isAdmin) return;
    const actorName = clampStr(
      profile?.displayName || user.displayName || user.email || 'Admin',
      120
    );
    try {
      await updateDoc(doc(db, 'achievements', item.id), {
        status,
        approvedBy: status === 'disetujui' ? user.uid : '',
        approvedByName: status === 'disetujui' ? actorName : '',
        updatedAt: serverTimestamp(),
      });
      notify(
        status === 'disetujui'
          ? `Prestasi "${item.namaSiswa}" disetujui dan masuk ke laporan resmi.`
          : `Prestasi "${item.namaSiswa}" ditolak.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `achievements/${item.id}`);
    }
  };

  const handleDeleteAchievement = async (item: Achievement) => {
    try {
      await deleteDoc(doc(db, 'achievements', item.id));
      notify('Data prestasi berhasil dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `achievements/${item.id}`);
    }
  };

  const handleBulkImport = async (rows: AchievementInput[]) => {
    if (!user) return;
    const actorName = clampStr(
      profile?.displayName || user.displayName || user.email || 'Pengguna',
      120
    );
    const defaultStatus: StatusPrestasi = isAdmin ? 'disetujui' : 'menunggu';
    const chunkSize = 200;

    try {
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const r of chunk) {
          const ref = doc(collection(db, 'achievements'));
          batch.set(ref, {
            namaSiswa: clampStr(r.namaSiswa, 120),
            nisn: clampStr(r.nisn, 30),
            jenjang: r.jenjang,
            kelas: clampStr(r.kelas, 30),
            tahun: Number(r.tahun),
            tanggal: clampStr(r.tanggal, 10),
            namaLomba: clampStr(r.namaLomba, 180),
            kategori: r.kategori,
            tingkat: r.tingkat,
            peringkat: clampStr(r.peringkat, 60),
            penyelenggara: clampStr(r.penyelenggara, 160),
            pembimbing: clampStr(r.pembimbing, 120),
            nomorSertifikat: clampStr(r.nomorSertifikat, 100),
            catatan: clampStr(r.catatan, 500),
            status: defaultStatus,
            submittedBy: user.uid,
            submittedByName: actorName,
            approvedBy: defaultStatus === 'disetujui' ? user.uid : '',
            approvedByName: defaultStatus === 'disetujui' ? actorName : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      notify(
        `${rows.length} data prestasi berhasil diimpor (${
          defaultStatus === 'disetujui' ? 'langsung disetujui' : 'menunggu persetujuan admin'
        }).`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'achievements');
    }
  };

  const handleSaveSchoolSettings = async (settings: SchoolSettings) => {
    if (!isAdmin) return;
    try {
      const cleanSettings: SchoolSettings = {
        namaYayasan: clampStr(settings.namaYayasan, 140),
        namaSekolah: clampStr(settings.namaSekolah, 140),
        alamat: clampStr(settings.alamat, 240),
        telepon: clampStr(settings.telepon, 60),
        email: clampStr(settings.email, 120),
        website: clampStr(settings.website, 120),
        kota: clampStr(settings.kota, 80),
        namaKepalaSekolah: clampStr(settings.namaKepalaSekolah, 120),
        nipKepalaSekolah: clampStr(settings.nipKepalaSekolah, 60),
        namaPenanggungJawab: clampStr(settings.namaPenanggungJawab, 120),
        nipPenanggungJawab: clampStr(settings.nipPenanggungJawab, 60),
        tahunAjaranAktif: clampStr(settings.tahunAjaranAktif, 30),
      };
      await setDoc(doc(db, 'settings', 'kop_sekolah'), {
        ...cleanSettings,
        updatedAt: serverTimestamp(),
      });
      setSchoolSettings(cleanSettings);
      notify('Pengaturan kop sekolah resmi berhasil disimpan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/kop_sekolah');
    }
  };

  // Loading auth state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <SchoolLogo className="w-16 h-16" />
          <p className="text-sm font-medium text-slate-600">Memuat Sistem Prestasi Cahaya Qurani...</p>
        </div>
      </div>
    );
  }

  // Signed-out Gate Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-white border border-slate-200 rounded-2xl p-8 md:p-10 text-center">
          <div className="flex justify-center mb-5">
            <SchoolLogo className="w-24 h-24" />
          </div>
          <p className="text-xs font-semibold tracking-wider text-emerald-800 uppercase">
            Yayasan Pendidikan Islam Cahaya Qurani
          </p>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 mt-2">
            Sistem Prestasi & Laporan Resmi
          </h1>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed max-w-md mx-auto">
            Kelola data prestasi SDIT & SMPIT Cahaya Qurani secara terpusat. Unduh laporan resmi
            berformat Excel (.xlsx), PDF berkop sekolah, cetak laporan, dan pantau grafik statistik
            langsung dari database.
          </p>

          <div className="mt-7 pt-6 border-t border-slate-100 flex flex-col items-center gap-4">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleLogin}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <GoogleIcon />
                </div>
                <span>{signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              </div>
            </button>
            {authError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {authError}
              </p>
            )}
            <p className="text-xs text-slate-500">
              Akses terproteksi · Hanya prestasi yang disetujui masuk ke laporan resmi
            </p>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: NavView; label: string; icon: React.ReactNode }[] = [
    { id: 'laporan', label: 'Laporan & Grafik', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'spreadsheet', label: 'Spreadsheet', icon: <Table2 className="w-4 h-4" /> },
    { id: 'data', label: 'Kelola Data', icon: <Database className="w-4 h-4" /> },
    { id: 'pengaturan', label: 'Kop Sekolah', icon: <Building2 className="w-4 h-4" /> },
  ];

  const viewTitle: Record<NavView, string> = {
    laporan: 'Laporan & Grafik',
    spreadsheet: 'Spreadsheet',
    data: 'Kelola Data & Persetujuan',
    pengaturan: 'Pengaturan Kop Sekolah',
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen no-print">
        <div className="px-5 py-5 border-b border-slate-200 flex items-center gap-3">
          <SchoolLogo className="w-10 h-10" />
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-slate-900 truncate">
              Cahaya Qurani
            </p>
            <p className="text-[11px] font-medium text-slate-500 truncate">
              Sistem Prestasi SDIT · SMPIT
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 text-emerald-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {profile?.displayName || user.displayName || 'Pengguna'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {isAdmin ? 'Administrator' : 'Guru / Pengusul'} · {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <SchoolLogo className="w-9 h-9" />
                <span className="text-sm font-extrabold text-slate-900">Cahaya Qurani</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                    activeView === item.id
                      ? 'bg-emerald-50 text-emerald-900 font-semibold'
                      : 'text-slate-600'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 lg:px-8 h-14 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Sistem Prestasi
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">{viewTitle[activeView]}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Prestasi
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-6 animate-pulse no-print">
              <div className="h-8 w-64 bg-slate-200 rounded" />
              <div className="h-28 bg-white border border-slate-200 rounded-xl" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-24 bg-white border border-slate-200 rounded-xl" />
                <div className="h-24 bg-white border border-slate-200 rounded-xl" />
                <div className="h-24 bg-white border border-slate-200 rounded-xl" />
                <div className="h-24 bg-white border border-slate-200 rounded-xl" />
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl" />
            </div>
          ) : activeView === 'laporan' ? (
            <ReportView
              achievements={achievements}
              school={schoolSettings}
              filters={filters}
              onFiltersChange={setFilters}
              onOpenSpreadsheet={() => setActiveView('spreadsheet')}
              onGoToDataManager={() => setActiveView('data')}
              onAddNew={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              onNotify={notify}
            />
          ) : activeView === 'spreadsheet' ? (
            <SpreadsheetView
              achievements={achievements}
              school={schoolSettings}
              filters={filters}
              onBackToReport={() => setActiveView('laporan')}
              onNotify={notify}
            />
          ) : activeView === 'data' ? (
            <DataManagerView
              achievements={achievements}
              currentUserId={user.uid}
              isAdmin={isAdmin}
              onAddNew={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              onEdit={(item) => {
                setEditingItem(item);
                setModalOpen(true);
              }}
              onApprove={handleApproveAchievement}
              onDelete={handleDeleteAchievement}
              onBulkImport={handleBulkImport}
              onNotify={notify}
            />
          ) : (
            <SettingsView
              school={schoolSettings}
              isAdmin={isAdmin}
              onSave={handleSaveSchoolSettings}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Achievement Modal */}
      <AchievementModal
        open={modalOpen}
        isAdmin={isAdmin}
        editing={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveAchievement}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium max-w-sm no-print ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-white border-emerald-200 text-slate-900'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          )}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
