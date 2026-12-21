import type { Timestamp } from 'firebase/firestore';

export type Jenjang = 'SDIT' | 'SMPIT';

export type KategoriPrestasi =
  | 'Tahfidz'
  | 'Akademik'
  | 'Olahraga'
  | 'Seni & Budaya'
  | 'Keagamaan'
  | 'Sains & Teknologi'
  | 'Lainnya';

export type TingkatKejuaraan =
  | 'Sekolah'
  | 'Kecamatan'
  | 'Kabupaten/Kota'
  | 'Provinsi'
  | 'Nasional'
  | 'Internasional';

export type StatusPrestasi = 'menunggu' | 'disetujui' | 'ditolak';

export type UserRole = 'admin' | 'guru';

export const JENJANG_OPTIONS: readonly Jenjang[] = ['SDIT', 'SMPIT'] as const;

export const KATEGORI_OPTIONS: readonly KategoriPrestasi[] = [
  'Tahfidz',
  'Akademik',
  'Olahraga',
  'Seni & Budaya',
  'Keagamaan',
  'Sains & Teknologi',
  'Lainnya',
] as const;

export const TINGKAT_OPTIONS: readonly TingkatKejuaraan[] = [
  'Sekolah',
  'Kecamatan',
  'Kabupaten/Kota',
  'Provinsi',
  'Nasional',
  'Internasional',
] as const;

export const STATUS_OPTIONS: readonly StatusPrestasi[] = [
  'menunggu',
  'disetujui',
  'ditolak',
] as const;

export const LOGO_URL = '/src/assets/images/logo_cahaya_qurani_1797838822706.jpg';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Achievement {
  id: string;
  namaSiswa: string;
  nisn: string;
  jenjang: Jenjang;
  kelas: string;
  tahun: number;
  tanggal: string; // YYYY-MM-DD
  namaLomba: string;
  kategori: KategoriPrestasi;
  tingkat: TingkatKejuaraan;
  peringkat: string;
  penyelenggara: string;
  pembimbing: string;
  nomorSertifikat: string;
  catatan: string;
  status: StatusPrestasi;
  submittedBy: string;
  submittedByName: string;
  approvedBy: string;
  approvedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AchievementInput {
  namaSiswa: string;
  nisn: string;
  jenjang: Jenjang;
  kelas: string;
  tahun: number;
  tanggal: string;
  namaLomba: string;
  kategori: KategoriPrestasi;
  tingkat: TingkatKejuaraan;
  peringkat: string;
  penyelenggara: string;
  pembimbing: string;
  nomorSertifikat: string;
  catatan: string;
  status?: StatusPrestasi;
}

export interface SchoolSettings {
  namaYayasan: string;
  namaSekolah: string;
  alamat: string;
  telepon: string;
  email: string;
  website: string;
  kota: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  namaPenanggungJawab: string;
  nipPenanggungJawab: string;
  tahunAjaranAktif: string;
  updatedAt?: Timestamp;
}

export const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
  namaYayasan: 'YAYASAN PENDIDIKAN ISLAM CAHAYA QURANI',
  namaSekolah: 'SDIT & SMPIT CAHAYA QURANI',
  alamat: 'Alamat sekolah belum diatur — perbarui melalui menu Pengaturan Kop Sekolah',
  telepon: '-',
  email: '-',
  website: '-',
  kota: 'Indonesia',
  namaKepalaSekolah: '',
  nipKepalaSekolah: '',
  namaPenanggungJawab: '',
  nipPenanggungJawab: '',
  tahunAjaranAktif: '2026/2027',
};

export interface ReportFilters {
  jenjang: 'SEMUA' | Jenjang;
  tahun: 'SEMUA' | string;
  kelas: 'SEMUA' | string;
  siswa: 'SEMUA' | string;
  kategori: 'SEMUA' | KategoriPrestasi;
  tingkat: 'SEMUA' | TingkatKejuaraan;
  search: string;
}

export const INITIAL_REPORT_FILTERS: ReportFilters = {
  jenjang: 'SEMUA',
  tahun: 'SEMUA',
  kelas: 'SEMUA',
  siswa: 'SEMUA',
  kategori: 'SEMUA',
  tingkat: 'SEMUA',
  search: '',
};

export const STATUS_LABEL: Record<StatusPrestasi, string> = {
  menunggu: 'Menunggu Persetujuan',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
};

// --- Blueprint-synced validation helpers ---
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function validateAchievementInput(input: AchievementInput): string | null {
  const namaSiswa = input.namaSiswa.trim();
  if (namaSiswa.length < 1 || namaSiswa.length > 120) {
    return 'Nama siswa wajib diisi (1–120 karakter).';
  }
  if (input.nisn.trim().length > 30) {
    return 'NISN maksimal 30 karakter.';
  }
  if (!JENJANG_OPTIONS.includes(input.jenjang)) {
    return 'Jenjang harus SDIT atau SMPIT.';
  }
  const kelas = input.kelas.trim();
  if (kelas.length < 1 || kelas.length > 30) {
    return 'Kelas wajib diisi (1–30 karakter).';
  }
  if (!Number.isFinite(input.tahun) || input.tahun < 2000 || input.tahun > 2100) {
    return 'Tahun harus berada di antara 2000 dan 2100.';
  }
  if (!DATE_REGEX.test(input.tanggal.trim())) {
    return 'Tanggal wajib berformat YYYY-MM-DD.';
  }
  const namaLomba = input.namaLomba.trim();
  if (namaLomba.length < 1 || namaLomba.length > 180) {
    return 'Nama lomba / kegiatan wajib diisi (1–180 karakter).';
  }
  if (!KATEGORI_OPTIONS.includes(input.kategori)) {
    return 'Kategori prestasi tidak valid.';
  }
  if (!TINGKAT_OPTIONS.includes(input.tingkat)) {
    return 'Tingkat kejuaraan tidak valid.';
  }
  const peringkat = input.peringkat.trim();
  if (peringkat.length < 1 || peringkat.length > 60) {
    return 'Peringkat / capaian wajib diisi (1–60 karakter).';
  }
  const penyelenggara = input.penyelenggara.trim();
  if (penyelenggara.length < 1 || penyelenggara.length > 160) {
    return 'Penyelenggara wajib diisi (1–160 karakter).';
  }
  if (input.pembimbing.trim().length > 120) {
    return 'Nama pembimbing maksimal 120 karakter.';
  }
  if (input.nomorSertifikat.trim().length > 100) {
    return 'Nomor sertifikat maksimal 100 karakter.';
  }
  if (input.catatan.trim().length > 500) {
    return 'Catatan maksimal 500 karakter.';
  }
  return null;
}

export function validateSchoolSettings(settings: SchoolSettings): string | null {
  if (settings.namaYayasan.trim().length < 1 || settings.namaYayasan.trim().length > 140) {
    return 'Nama yayasan wajib diisi (1–140 karakter).';
  }
  if (settings.namaSekolah.trim().length < 1 || settings.namaSekolah.trim().length > 140) {
    return 'Nama sekolah wajib diisi (1–140 karakter).';
  }
  if (settings.alamat.trim().length < 1 || settings.alamat.trim().length > 240) {
    return 'Alamat sekolah wajib diisi (1–240 karakter).';
  }
  if (settings.kota.trim().length < 1 || settings.kota.trim().length > 80) {
    return 'Kota/kabupaten wajib diisi (1–80 karakter).';
  }
  if (settings.telepon.trim().length > 60) return 'Telepon maksimal 60 karakter.';
  if (settings.email.trim().length > 120) return 'Email maksimal 120 karakter.';
  if (settings.website.trim().length > 120) return 'Website maksimal 120 karakter.';
  if (settings.namaKepalaSekolah.trim().length > 120) return 'Nama kepala sekolah maksimal 120 karakter.';
  if (settings.nipKepalaSekolah.trim().length > 60) return 'NIP kepala sekolah maksimal 60 karakter.';
  if (settings.namaPenanggungJawab.trim().length > 120) return 'Nama penanggung jawab maksimal 120 karakter.';
  if (settings.nipPenanggungJawab.trim().length > 60) return 'NIP penanggung jawab maksimal 60 karakter.';
  if (settings.tahunAjaranAktif.trim().length > 30) return 'Tahun ajaran maksimal 30 karakter.';
  return null;
}

export function formatTanggalID(isoDate: string): string {
  if (!DATE_REGEX.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  return `${d} ${months[(m - 1) % 12]} ${y}`;
}

export function formatTanggalHariIni(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return formatTanggalID(`${y}-${m}-${d}`);
}
