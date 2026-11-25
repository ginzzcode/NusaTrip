/**
 * Titik tukar untuk seluruh sumber data.
 *
 * Semua halaman hanya memakai antarmuka ini (lihat `src/services`). Saat backend
 * tersedia, cukup ganti implementasi mock di berkas service masing-masing dengan
 * panggilan Supabase atau API AI. Bentuk keluaran dijaga sama agar UI tidak berubah.
 */
export const DATA_SOURCE = 'live'

export const NOTICE = {
  budget: 'Rentang biaya merupakan estimasi perencanaan perjalanan, bukan tarif pemesanan resmi.',
  season: 'Musim kunjungan bersifat umum dan dapat berubah mengikuti kondisi cuaca terkini.',
  photo: 'Foto berasal dari Unsplash dan mewakili suasana destinasi.',
  ai: 'Rekomendasi dan jadwal aktivitas disusun oleh NusaTrip AI. Periksa kembali tarif tiket dan jam operasional sebelum memesan.',
}
