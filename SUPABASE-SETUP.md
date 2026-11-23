# Konfigurasi Supabase

## 1. Isi environment lokal

Isi dua variabel di `.env`:

```dotenv
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-publishable-key-here
```

- `VITE_SUPABASE_URL`: Project URL dari dashboard proyek Supabase.
- `VITE_SUPABASE_ANON_KEY`: publishable key (`sb_publishable_...`) atau anon key legacy dari proyek yang sama. Nama variabel dipertahankan agar sesuai dengan `src/lib/supabaseClient.js`.

File `.env` dan varian environment lain diabaikan Git; hanya `.env.example` yang boleh dilacak. Jangan mengirim key asli ke chat atau memasukkannya ke dokumentasi.

Semua variabel berawalan `VITE_` masuk ke aplikasi browser. Jangan masukkan secret key (`sb_secret_...`), `service_role`, password database, JWT secret, atau Google Client Secret. Publishable/anon key memang untuk client publik, tetapi keamanan data tetap bergantung pada RLS dan kebijakan akses database.

Setelah mengubah `.env`, hentikan dan jalankan ulang server:

```sh
npm run dev -- --port 5180
```

Untuk deployment, isi kedua variabel melalui pengaturan environment penyedia hosting, lalu build/deploy ulang. Vite membaca nilainya saat build.

## 2. Atur URL auth

Di Supabase Dashboard, buka **Authentication > URL Configuration**.

Untuk development dengan port 5180:

- **Site URL**: `http://localhost:5180`
- **Redirect URLs**:
  - `http://localhost:5180/`
  - `http://localhost:5180/rencana`
  - `http://localhost:5180/rencana?**`
  - `http://localhost:5180/onboarding`
  - `http://localhost:5180/onboarding?**`
  - `http://localhost:5180/perjalanan`
  - `http://localhost:5180/rekomendasi`
  - `http://localhost:5180/itinerary/*`

Pola query diperlukan karena login Google meneruskan tujuan login beserta parameter prompt/destinasi. Sesuaikan allowlist dengan tujuan auth yang benar-benar dipakai aplikasi. Jika memakai port lain, ganti URL sesuai alamat di browser. Gunakan origin yang konsisten, karena `localhost` dan `127.0.0.1` adalah origin berbeda.

Saat deploy, ubah Site URL ke domain HTTPS produksi dan tambahkan URL redirect produksi yang diperlukan. Jangan menambahkan wildcard domain yang tidak dikelola sendiri.

## 3. Aktifkan provider

### Email dan password

Aktifkan Email di pengaturan provider Authentication. Jika **Confirm email** aktif, pengguna perlu memverifikasi email sebelum login. Pengiriman email dan batas pengiriman mengikuti konfigurasi Supabase; atur SMTP untuk penggunaan produksi.

### Google (opsional)

1. Buat OAuth client tipe Web application di Google Cloud Console.
2. Gunakan callback dari halaman provider Google di Supabase, biasanya `https://your-project-id.supabase.co/auth/v1/callback`, sebagai **Authorized redirect URI** di Google Cloud.
3. Isi Google Client ID dan Google Client Secret di pengaturan provider Google **di dashboard Supabase**, bukan di `.env` frontend.
4. Aktifkan provider tersebut. URL kembali ke aplikasi harus masuk daftar Redirect URLs pada langkah 2.

Callback Google menuju Supabase berbeda dari URL redirect kembali ke NusaTrip.

## 4. Database

Repository sudah memiliki migrasi awal:

`supabase/migrations/20261114000000_create_nusatrip_schema.sql`

Migrasi ini mendefinisikan tabel profil, perjalanan, preferensi, itinerary, serta kebijakan RLS. Menyiapkan `.env` tidak otomatis menjalankan migrasi. Sebelum menerapkannya, tinjau skema dan kebijakannya serta uji akses dengan dua akun berbeda. Jangan menonaktifkan RLS agar query frontend berhasil.

## Status saat ini

- Supabase client dan auth service sudah membaca kedua variabel environment tersebut.
- Placeholder tidak dianggap sebagai konfigurasi Supabase aktif.
- Proyek NusaTrip sudah dihubungkan dan ketiga migrasi remote diterapkan pada 18 November 2026, termasuk kuota AI dan metadata perjalanan. Edge Function `ai` sudah dideploy dan diuji dengan provider asli.
- AI membutuhkan sesi Supabase asli. Sesi demo/pengujian browser tidak diterima backend AI. Penyimpanan perjalanan menunggu keberhasilan Supabase sebelum menampilkan hasil tersimpan.
- Rincian konfigurasi, batas fitur, dan bukti pengujian tersedia di [docs/AI_SETUP.md](docs/AI_SETUP.md). Frontend hosting perlu dibuild/deploy terpisah agar memakai perubahan terbaru.
