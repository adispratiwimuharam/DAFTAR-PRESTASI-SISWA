# Security Specification — Sistem Prestasi Cahaya Qurani

## 1. Data Invariants
1. **Isolasi Profil Pengguna (`/users/{userId}`)**: Email dan profil pengguna hanya dapat dibaca oleh pemilik akun atau administrator terverifikasi. Pengguna biasa tidak dapat menetapkan atau meningkatkan field `role` menjadi `admin`.
2. **Validitas Data Prestasi (`/achievements/{achievementId}`)**: Setiap dokumen prestasi wajib memiliki seluruh field yang didefinisikan pada `firebase-blueprint.json` dengan batas panjang string ketat, format tanggal `YYYY-MM-DD`, jenjang terbatas pada `SDIT` atau `SMPIT`, dan kategori/tingkat sesuai daftar resmi.
3. **Alur Persetujuan Prestasi**: Pengguna non-admin hanya dapat membuat prestasi baru dengan `status: "menunggu"`, `approvedBy: ""`, dan `approvedByName: ""`. Hanya administrator terverifikasi yang dapat mengubah status menjadi `"disetujui"` atau `"ditolak"`.
4. **Kunci Status Final (Terminal Lock)**: Setelah sebuah prestasi berstatus `"disetujui"`, pengguna non-admin tidak dapat mengubah maupun menghapus dokumen tersebut.
5. **Laporan Resmi Berbasis Aturan Database**: Query `list` pada koleksi `/achievements` untuk non-admin dibatasi oleh aturan server ke `status == "disetujui"` atau dokumen milik sendiri (`submittedBy == request.auth.uid`).
6. **Integritas Identitas & Waktu**: `submittedBy` wajib sama dengan `request.auth.uid` saat pembuatan dan bersifat permanen (`immutable`). `createdAt` dan `updatedAt` wajib menggunakan `request.time`.
7. **Pengaturan Kop Sekolah (`/settings/kop_sekolah`)**: Hanya administrator terverifikasi yang dapat membuat atau mengubah kop sekolah resmi; pengguna masuk lainnya hanya diizinkan melakukan `get` langsung pada dokumen tersebut.

## 2. Dirty Dozen Attack Payloads (Wajib `PERMISSION_DENIED`)
1. **Identity Spoofing (Create Achievement)**: Pengguna A membuat prestasi dengan `submittedBy: "USER_B_UID"`.
2. **Self-Approval Escalation**: Guru membuat prestasi langsung dengan `status: "disetujui"` dan `approvedBy: "self"`.
3. **Shadow Field Injection**: Payload tambah prestasi menyisipkan field tak dikenal `isVerified: true` atau `scoreOverride: 999`.
4. **Role Self-Escalation (`/users`)**: Pengguna baru mendaftar dengan `role: "admin"` padahal email bukan admin bootstrap terverifikasi.
5. **Email Spoofing Admin**: Klaim `email: "adispratiwimuharam@gmail.com"` dengan `email_verified: false` mencoba menyetujui prestasi.
6. **Update-Gap Terminal Unlock**: Guru mencoba mengedit `namaLomba` atau `peringkat` pada prestasi miliknya yang sudah `status: "disetujui"`.
7. **Value Poisoning pada Update**: Admin atau guru mengirim `namaSiswa` sepanjang 500 karakter (melebihi batas 120) saat `update`.
8. **Invalid Jenjang Enum**: Payload mengirim `jenjang: "SMAIT"` yang tidak termasuk `["SDIT", "SMPIT"]`.
9. **Resource Poisoning Document ID**: Pembuatan dokumen dengan ID sepanjang 300 karakter atau mengandung spasi/simbol ilegal.
10. **PII Blanket List (`/users`)**: Pengguna non-admin menjalankan query `list` pada koleksi `/users`.
11. **Timestamp Forgery**: Payload mengirim `createdAt` atau `updatedAt` berupa waktu klien masa lalu bukan `request.time`.
12. **Unauthorized Kop Sekolah Mutation**: Guru biasa mencoba mengubah `/settings/kop_sekolah`.

## 3. Verifikasi & Red Team Checklist
- Semua aturan `allow update` diawali `isValid[Entity](incoming())`.
- Tidak ada `incoming()` atau `request.resource` di dalam `allow read` atau `allow delete`.
- Tidak ada `allow list` tanpa pembatasan berbasis `resource.data` atau `isAdmin()`.
- Setiap tipe `string` disertai pemeriksaan `.size()` eksplisit.
- Default-deny catch-all `match /{document=**} { allow read, write: if false; }` berada di paling atas.
