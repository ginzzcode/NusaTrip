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
- **Autentikasi** lewat Supabase dengan halaman perjalanan yang dilindungi.
- **Halaman Tentang Kami** dengan data tim yang diisi dari `src/data/team.js`.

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
  components/      komponen UI, navigasi, destinasi, itinerari
  features/        asisten AI dan konteks autentikasi
  hooks/           hook data dan preferensi
  layouts/         kerangka halaman
  lib/             konfigurasi, parser prompt, klien Supabase
  pages/           halaman per rute
  services/        lapisan data (mock, Supabase, AI)
  data/            data tim dan re-export katalog destinasi
supabase/
  functions/ai/    Edge Function sebagai gerbang penyedia AI
  functions/_shared/  katalog, skema Zod, prompt, klien provider
  migrations/      skema database dan kuota AI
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

## Keamanan data

Penulisan dan pembacaan tabel Supabase mengandalkan Row Level Security per pengguna. Edge Function AI memverifikasi token akses Supabase, membatasi muatan dengan skema Zod, dan memakai kuota per pengguna di PostgreSQL. Tidak ada service-role key di sisi klien maupun di function.

## Deployment

Frontend berupa aset statis, sehingga dapat diunggah ke hosting apa pun (Vercel, Netlify, Cloudflare Pages, dan sejenisnya):

1. Setel `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di environment hosting.
2. Jalankan `npm run build` dan publikasikan direktori `dist/`.
3. Daftarkan URL produksi di **Authentication > URL Configuration** pada dashboard Supabase.
4. Deploy Edge Function `ai` beserta secret `AI_*` sesuai [`docs/AI_SETUP.md`](docs/AI_SETUP.md).

## Dokumentasi

- [`SUPABASE-SETUP.md`](SUPABASE-SETUP.md) — konfigurasi Supabase, auth, dan RLS.
- [`docs/AI_SETUP.md`](docs/AI_SETUP.md) — arsitektur AI, secret, dan deployment function.
- [`docs/VISUAL_IDENTITY.md`](docs/VISUAL_IDENTITY.md) — panduan identitas visual dan tangkapan layar.
- [`TEAM-CONTENT.md`](TEAM-CONTENT.md) — cara mengisi halaman Tentang Kami.
- [`UI-NOTES.md`](UI-NOTES.md) — catatan keputusan desain antarmuka.
