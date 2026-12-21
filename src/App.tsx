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
  Users,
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
  type UserRole,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SchoolLogo } from './components/KopSekolah';
import { AuthScreen, EmailVerificationScreen } from './components/AuthScreen';
import { ReportView } from './components/ReportView';
import { SpreadsheetView } from './components/SpreadsheetView';
import { DataManagerView } from './components/DataManagerView';
import { SettingsView } from './components/SettingsView';
import { UsersView } from './components/UsersView';
import { AchievementModal } from './components/AchievementModal';

type NavView = 'laporan' | 'spreadsheet' | 'data' | 'pengguna' | 'pengaturan';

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

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [activeView, setActiveView] = useState<NavView>('laporan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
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

  useEffect(() => {
    void testConnection();
  }, []);

  const hydrateUserProfile = useCallback(
    async (currentUser: User) => {
      if (!currentUser.emailVerified) {
        setEmailVerified(false);
        setProfile(null);
        setIsAdmin(false);
        return;
      }

      setEmailVerified(true);

      try {
        const isBootAdmin = currentUser.email === BOOTSTRAP_ADMIN_EMAIL;

        let inAdminCollection = false;
        if (!isBootAdmin) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            inAdminCollection = adminSnap.exists();
          } catch {
            inAdminCollection = false;
          }
        }
        const computedIsAdmin = isBootAdmin || inAdminCollection;
        setIsAdmin(computedIsAdmin);

        const userRef = doc(db, 'users', currentUser.uid);
        const existingSnap = await getDoc(userRef);
        const displayName = clampStr(
          currentUser.displayName || currentUser.email?.split('@')[0] || 'Pengguna',
          120
        );
        const email = clampStr(currentUser.email || '', 160);

        if (!existingSnap.exists()) {
          if (email) {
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
          notify('Kuota harian database Firestore telah tercapai. Coba lagi besok.', 'error');
        } else {
          console.error('Profile initialization error:', err);
        }
      }
    },
    [notify]
  );

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setEmailVerified(false);
        setProfile(null);
        setIsAdmin(false);
        setAchievements([]);
        setRegisteredUsers([]);
        setAuthReady(true);
        return;
      }

      setUser(currentUser);
      await hydrateUserProfile(currentUser);
      setAuthReady(true);
    });

    return unsubscribe;
  }, [hydrateUserProfile]);

  // Load Kop Sekolah settings once authenticated & verified
  useEffect(() => {
    if (!authReady || !user || !emailVerified) return;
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
  }, [authReady, user, emailVerified]);

  // Live achievements subscription (strictly rule-compliant queries)
  useEffect(() => {
    if (!authReady || !user || !emailVerified) return;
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
  }, [authReady, user, emailVerified, isAdmin]);

  // Live users list for Admin role management
  useEffect(() => {
    if (!authReady || !user || !emailVerified || !isAdmin) {
      setRegisteredUsers([]);
      return;
    }

    const q = query(collection(db, 'users'), limit(200));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: UserProfile[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid ?? d.id),
            email: String(data.email ?? ''),
            displayName: String(data.displayName ?? ''),
            role: data.role === 'admin' ? 'admin' : 'guru',
          };
        });
        list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
        setRegisteredUsers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    );

    return unsubscribe;
  }, [authReady, user, emailVerified, isAdmin]);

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

  const handleChangeUserRole = async (target: UserProfile, nextRole: UserRole) => {
    if (!user || !isAdmin) return;
    try {
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', target.uid);
      batch.update(userRef, {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      const adminRef = doc(db, 'admins', target.uid);
      if (nextRole === 'admin') {
        batch.set(adminRef, {
          uid: target.uid,
          email: target.email,
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.delete(adminRef);
      }
      await batch.commit();
      notify(
        `Role "${target.displayName}" diperbarui menjadi ${
          nextRole === 'admin' ? 'Administrator' : 'Guru / Pengusul'
        }.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${target.uid}`);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <SchoolLogo className="w-16 h-16" />
          <p className="text-sm font-medium text-slate-600">
            Memuat Sistem Prestasi Cahaya Qurani...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!emailVerified) {
    return (
      <EmailVerificationScreen
        user={user}
        onVerified={async () => {
          await hydrateUserProfile(user);
        }}
        onSignOut={handleLogout}
      />
    );
  }

  const navItems: { id: NavView; label: string; icon: React.ReactNode }[] = [
    { id: 'laporan', label: 'Laporan & Grafik', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'spreadsheet', label: 'Spreadsheet', icon: <Table2 className="w-4 h-4" /> },
    { id: 'data', label: 'Kelola Data', icon: <Database className="w-4 h-4" /> },
    ...(isAdmin
      ? [{ id: 'pengguna' as NavView, label: 'Akun & Role', icon: <Users className="w-4 h-4" /> }]
      : []),
    { id: 'pengaturan', label: 'Kop Sekolah', icon: <Building2 className="w-4 h-4" /> },
  ];

  const viewTitle: Record<NavView, string> = {
    laporan: 'Laporan & Grafik',
    spreadsheet: 'Spreadsheet',
    data: 'Kelola Data & Persetujuan',
    pengguna: 'Kelola Akun & Role',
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
          ) : activeView === 'pengguna' ? (
            <UsersView
              users={registeredUsers}
              currentUserId={user.uid}
              isAdmin={isAdmin}
              onChangeRole={handleChangeUserRole}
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
