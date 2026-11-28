# Konfigurasi Supabase

## 1. Isi environment lokal

Isi dua variabel di `.env`:

```dotenv
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-publishable-key-here
# Opsional: isi agar peta di halaman itinerary langsung memakai Google Maps JS + Directions API
VITE_GOOGLE_MAPS_API_KEY=your-google-maps-browser-api-key
```

- `VITE_SUPABASE_URL`: Project URL dari dashboard proyek Supabase.
- `VITE_SUPABASE_ANON_KEY`: publishable key (`sb_publishable_...`) atau anon key legacy dari proyek yang sama. Nama variabel dipertahankan agar sesuai dengan `src/lib/supabaseClient.js`.
- `VITE_GOOGLE_MAPS_API_KEY` *(opsional)*: Browser API key Google Cloud Platform dengan **Maps JavaScript API**, **Directions API**, dan **Geocoding API** aktif (batasi dengan HTTP referrer domain aplikasi). Bila dikosongkan, peta web tetap berjalan aktif menggunakan OpenStreetMap + OSRM serta tautan navigasi Google Maps.

File `.env` dan varian environment lain diabaikan Git; hanya `.env.example` yang boleh dilacak. Jangan mengirim key asli ke chat atau memasukkannya ke dokumentasi.

Semua variabel berawalan `VITE_` masuk ke aplikasi browser. Jangan masukkan secret key (`sb_secret_...`), `service_role`, password database, JWT secret, atau Google Client Secret. Publishable/anon key memang untuk client publik, tetapi keamanan data tetap bergantung pada RLS dan kebijakan akses database.

Setelah mengubah `.env`, hentikan dan jalankan ulang server:

```sh
npm run dev -- --port 5180
```

Untuk deployment, isi kedua variabel melalui pengaturan environment penyedia hosting, lalu build/deploy ulang. Vite membaca nilainya saat build.

## 2. Atur URL auth

Di Supabase Dashboard, buka **Authentication > URL Configuration**.

Aplikasi memakai rute callback khusus `/auth/callback` (flow PKCE) serta menyimpan tujuan `returnTo` secara lokal sebelum redirect ke Google, sehingga Anda cukup mendaftarkan callback bersih per origin.

Untuk development dengan port `5180`:

- **Site URL**: `http://localhost:5180`
- **Redirect URLs**:
  - `http://localhost:5180/auth/callback`
  - `http://localhost:5180/`
  - `http://localhost:5180/rencana`
  - `http://localhost:5180/rencana?**`
  - `http://localhost:5180/onboarding`
  - `http://localhost:5180/onboarding?**`
  - `http://localhost:5180/perjalanan`
  - `http://localhost:5180/rekomendasi`
  - `http://localhost:5180/itinerary/*`

Jika memakai port lain, ganti URL sesuai alamat di browser. Gunakan origin yang konsisten, karena `localhost` dan `127.0.0.1` adalah origin berbeda.

Saat deploy produksi (domain `nusatrip.my.id`), atur **Site URL** ke `https://www.nusatrip.my.id` (atau `https://nusatrip.my.id` jika apex dijadikan domain utama) dan pastikan daftar **Redirect URLs** mencakup:

- `https://www.nusatrip.my.id/auth/callback`
- `https://www.nusatrip.my.id/`
- `https://www.nusatrip.my.id/rencana`
- `https://www.nusatrip.my.id/rencana?**`
- `https://www.nusatrip.my.id/onboarding`
- `https://www.nusatrip.my.id/onboarding?**`
- `https://www.nusatrip.my.id/perjalanan`
- `https://www.nusatrip.my.id/rekomendasi`
- `https://www.nusatrip.my.id/itinerary/*`
- `https://www.nusatrip.my.id/admin`
- `https://nusatrip.my.id/auth/callback`
- `https://nusatrip.my.id/`
- `https://nusatrip.my.id/**`

Jangan menambahkan wildcard domain yang tidak dikelola sendiri (seperti `https://*.vercel.app`).

## 3. Aktifkan provider

### Email dan password

Aktifkan Email di pengaturan provider Authentication. Jika **Confirm email** aktif, pengguna perlu memverifikasi email sebelum login. Pengiriman email dan batas pengiriman mengikuti konfigurasi Supabase; atur SMTP untuk penggunaan produksi.

### Google

1. Buka [Google Cloud Console — Credentials](https://console.cloud.google.com/apis/credentials), atur **OAuth consent screen** (External, dan tambahkan `nusatrip.my.id` pada **Authorized domains**), lalu buat **OAuth client ID** tipe **Web application**.
2. Pada bagian **Authorized redirect URIs** di Google Cloud Console, masukkan callback resmi Supabase project Anda:
   `https://<project-ref>.supabase.co/auth/v1/callback` (contoh: `https://lsqhajbzcfmkpuwvpcqr.supabase.co/auth/v1/callback`).
3. Pada bagian **Authorized JavaScript origins** (opsional jika diminta), isi `http://localhost:5180`, `https://nusatrip.my.id`, dan `https://www.nusatrip.my.id`.
4. Salin **Client ID** dan **Client Secret** dari Google Cloud ke **Supabase Dashboard > Authentication > Sign In / Providers > Google**, lalu aktifkan toggle **Enable Sign in with Google** dan simpan (jangan simpan Client Secret di `.env` frontend atau Git).
5. Pastikan `https://www.nusatrip.my.id/auth/callback`, `https://nusatrip.my.id/auth/callback`, dan `http://localhost:5180/auth/callback` sudah terdaftar di Supabase **Authentication > URL Configuration**.
6. Jika memakai `VITE_GOOGLE_MAPS_API_KEY` dengan pembatasan HTTP referrer di Google Cloud Console, tambahkan `https://nusatrip.my.id/*` dan `https://www.nusatrip.my.id/*`.

Callback Google menuju Supabase berbeda dari `/auth/callback` aplikasi NusaTrip.

## 4. Database

Repository sudah memiliki migrasi awal:

`supabase/migrations/20261114000000_create_nusatrip_schema.sql`

Migrasi ini mendefinisikan tabel profil, perjalanan, preferensi, itinerary, serta kebijakan RLS. Menyiapkan `.env` tidak otomatis menjalankan migrasi. Sebelum menerapkannya, tinjau skema dan kebijakannya serta uji akses dengan dua akun berbeda. Jangan menonaktifkan RLS agar query frontend berhasil.

## Status saat ini

- Supabase client dan auth service sudah membaca kedua variabel environment tersebut.
- Placeholder tidak dianggap sebagai konfigurasi Supabase aktif.
- Proyek NusaTrip sudah dihubungkan dan keempat migrasi remote diterapkan (termasuk `20261126000000_admin_and_analytics.sql` untuk tabel log penggunaan AI dan konten About Me). Edge Function `ai` dan `admin` sudah dideploy.
- AI dan Admin Panel membutuhkan sesi Supabase asli. Penyimpanan perjalanan menunggu keberhasilan Supabase sebelum menampilkan hasil tersimpan.

## 5. Mengakses Panel Admin (`/admin`)

Panel Admin memantau pemakaian AI, grafik perkembangan user, dan menyediakan editor langsung untuk `/tentang-kami`. Untuk memberi akses admin pada akun Supabase Anda:

1. **Via Supabase Secret (`ADMIN_EMAILS`)**:
   ```powershell
   npx supabase secrets set ADMIN_EMAILS="email-anda@gmail.com"
   ```
2. **Atau via SQL Editor Supabase**:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'email-anda@gmail.com';
   ```
- Rincian konfigurasi, batas fitur, dan bukti pengujian tersedia di [docs/AI_SETUP.md](docs/AI_SETUP.md). Frontend hosting perlu dibuild/deploy terpisah agar memakai perubahan terbaru.
