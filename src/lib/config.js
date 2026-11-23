/**
 * Titik tukar untuk seluruh sumber data.
 *
 * Semua halaman hanya memakai antarmuka ini (lihat `src/services`). Saat backend
 * tersedia, cukup ganti implementasi mock di berkas service masing-masing dengan
 * panggilan Supabase atau API AI. Bentuk keluaran dijaga sama agar UI tidak berubah.
 */
export const DATA_SOURCE = 'mock'

export const NOTICE = {
  budget: 'Rentang biaya adalah estimasi untuk prototipe, bukan tarif resmi.',
  season: 'Musim kunjungan bersifat umum dan tidak menjamin kondisi cuaca.',
  photo: 'Foto berasal dari Unsplash dan mewakili suasana, bukan dokumentasi resmi.',
  ai: 'Rekomendasi dan kegiatan disusun oleh AI. Tinjau hasilnya; biaya dan waktu tempuh memakai estimasi lokal yang belum diverifikasi.',
}
