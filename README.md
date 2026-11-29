# NusaTrip AI

Aplikasi web untuk menyusun rencana perjalanan di Indonesia sesuai anggaran, waktu, dan minat pengguna. Pengguna dapat menjelajahi destinasi, membangun rencana, menyimpan itinerari, dan meminta usulan perubahan lewat asisten AI.

Dibangun dengan React 19 + Vite sebagai frontend statis, Supabase untuk autentikasi dan penyimpanan data, serta Supabase Edge Function sebagai satu-satunya gerbang ke penyedia model AI.

> Status: prototipe. Estimasi biaya, musim kunjungan, dan rekomendasi bersifat ilustratif, bukan tarif atau jadwal resmi.

## Fitur

- **Landing page** dengan input rencana perjalanan dan galeri destinasi.
- **Jelajah destinasi** dengan pencarian, filter, dan kartu responsif.
- **Onboarding adaptif** untuk menangkap preferensi perjalanan dari prompt bebas.
- **Trip builder** menghitung rute antardestinasi, durasi, dan estimasi biaya.
- **Itinerari** dengan timeline, peta skematik, penyuntingan, dan penyimpanan.
- **Asisten AI** untuk rekomendasi dan usulan perubahan rencana, divalidasi di server.
- **Katalog 38 provinsi** dengan 45 destinasi contoh. Foto berasal dari Unsplash dan Wikimedia Commons; destinasi tanpa foto memakai penanda "Gambar belum tersedia".
- **Panel admin** untuk ringkasan pengguna, editor profil Tentang Kami, dan pengelolaan katalog destinasi.
- **Asisten draf destinasi di admin** yang menerima daftar nama, menyusun deskripsi dan estimasi biaya, mencari foto Wikimedia Commons, lalu menyimpan hasilnya ke tabel `site_destinations`.
- **Autentikasi** lewat Supabase dengan halaman perjalanan yang dilindungi.
- **Halaman Tentang Kami** dengan profil tim yang dapat diubah dari panel admin.

## Menjalankan secara lokal

Prasyarat: Node.js 20 atau lebih baru dan npm.

```sh
npm install
cp .env.example .env   # lalu isi nilainya
npm run dev
```

Aplikasi berjalan di `http://localhost:5173`. Untuk mengikuti konfigurasi pengujian, gunakan port 5180:

```sh
npm run dev -- --port 5180
```

Tanpa konfigurasi Supabase, aplikasi tetap dapat dibuka dalam mode demo: data contoh dipakai dan sesi login demo tersedia untuk menelusuri alur terlindungi.

## Variabel environment

Semua variabel berawalan `VITE_` dikirim ke browser dan bersifat publik.

| Variabel | Keterangan |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL dari dashboard Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Publishable key (`sb_publishable_...`) atau anon key legacy. |
| `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` | Rahasia Edge Function, **tanpa** prefiks `VITE_`. |
| `AI_ENABLED`, `AI_TIMEOUT_MS`, `AI_MAX_RETRIES`, `AI_MAX_TOKENS`, `AI_DEFAULT_TEMPERATURE` | Batas dan sakelar untuk layanan AI. |
| `ADMIN_EMAILS` | Daftar email admin Edge Function, dipisah koma. Bersifat rahasia dan tanpa prefiks `VITE_`. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Variabel bawaan Supabase untuk Edge Function `admin`. `SUPABASE_SERVICE_ROLE_KEY` hanya boleh ada di environment server. |

Jangan pernah menaruh `service_role`, secret key, password database, JWT secret, atau kredensial OAuth di `.env` yang dipakai frontend. File `.env` sudah diabaikan Git; hanya `.env.example` yang dilacak. Rincian ada di [`SUPABASE-SETUP.md`](SUPABASE-SETUP.md) dan [`docs/AI_SETUP.md`](docs/AI_SETUP.md).

## Skrip

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Vite. |
| `npm run build` | Build produksi ke `dist/`. |
| `npm run preview` | Melayani hasil build secara lokal. |
| `npm run lint` | Menjalankan Oxlint. |
| `npm run test:ai` | Unit test logika AI dengan `node --test`. |
| `npm run test:ai:ui` | Uji UI asisten AI dengan Playwright di port 5181. |
| `npm run test:ai:integration` | Uji integrasi penyedia AI; memerlukan `.env` yang valid. |
| `npm run test:e2e` | Uji end-to-end desktop dan mobile di port 5180. |

## Struktur proyek

```text
src/
  components/      komponen UI, navigasi, destinasi, itinerari, dan panel admin
  features/        asisten AI dan konteks autentikasi
  hooks/           hook data dan preferensi
  layouts/         kerangka halaman
  lib/             konfigurasi, parser prompt, klien Supabase
  pages/           halaman per rute, termasuk AdminPage
  services/        lapisan data (mock, Supabase, AI, dan katalog kustom)
  data/            re-export katalog destinasi dari Edge Function
supabase/
  functions/ai/    Edge Function sebagai gerbang penyedia AI
  functions/admin/ Edge Function untuk dashboard, About, dan katalog destinasi
  functions/_shared/  katalog, skema Zod, prompt, klien provider, dan helper admin
  migrations/      skema database, kuota AI, dan tabel site_destinations
  tests/           uji keamanan SQL
tests/             uji Playwright dan unit test AI
docs/              panduan setup AI dan identitas visual
```

## Rute

| Rute | Akses |
| --- | --- |
| `/` | Publik |
| `/jelajah` | Publik |
| `/tentang-kami` | Publik |
| `/login` | Publik |
| `/onboarding`, `/rencana`, `/rekomendasi`, `/itinerary/:id`, `/perjalanan` | Perlu login |
| `/admin` | Perlu login dan peran admin |

## Keamanan data

Penulisan dan pembacaan tabel Supabase mengandalkan Row Level Security per pengguna. Tabel katalog hasil admin bersifat publik untuk dibaca, sedangkan tulisan hanya lewat Edge Function `admin` dengan service-role key di environment server. Edge Function AI memverifikasi token akses Supabase, membatasi muatan dengan skema Zod, dan memakai kuota per pengguna di PostgreSQL. Klien tidak pernah menerima service-role key atau kredensial penyedia AI.

## Deployment

Frontend berupa aset statis, sehingga dapat diunggah ke hosting apa pun (Vercel, Netlify, Cloudflare Pages, dan sejenisnya):

1. Setel `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di environment hosting.
2. Jalankan `npm run build` dan publikasikan direktori `dist/`.
3. Daftarkan URL produksi di **Authentication > URL Configuration** pada dashboard Supabase.
4. Terapkan semua migrasi di `supabase/migrations/`, termasuk `20261129000000_admin_destinations.sql`.
5. Deploy Edge Function `ai` beserta secret `AI_*` sesuai [`docs/AI_SETUP.md`](docs/AI_SETUP.md).
6. Deploy Edge Function `admin` beserta secret `ADMIN_EMAILS`, `AI_*`, dan `SUPABASE_SERVICE_ROLE_KEY`. Fungsi `ai` tidak perlu di-deploy ulang saat hanya mengubah `admin`.

Contoh deploy kedua function dari root proyek:

```sh
npx supabase functions deploy ai --project-ref <project-ref>
npx supabase functions deploy admin --project-ref <project-ref>
```

Setelah deploy, frontend akan membaca destinasi kustom dari tabel `site_destinations` dan menggabungkannya dengan katalog bawaan.

## Dokumentasi

- [`SUPABASE-SETUP.md`](SUPABASE-SETUP.md): konfigurasi Supabase, auth, dan RLS.
- [`docs/AI_SETUP.md`](docs/AI_SETUP.md): arsitektur AI, secret, dan deployment function.
- [`docs/VISUAL_IDENTITY.md`](docs/VISUAL_IDENTITY.md): panduan identitas visual dan tangkapan layar.
- [`TEAM-CONTENT.md`](TEAM-CONTENT.md): cara mengisi halaman Tentang Kami.
- [`UI-NOTES.md`](UI-NOTES.md): catatan keputusan desain antarmuka.
