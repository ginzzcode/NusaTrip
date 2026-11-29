/**
 * Titik tukar untuk seluruh sumber data.
 *
 * Semua halaman hanya memakai antarmuka ini (lihat `src/services`). Saat backend
 * tersedia, cukup ganti implementasi mock di berkas service masing-masing dengan
 * panggilan Supabase atau API AI. Bentuk keluaran dijaga sama agar UI tidak berubah.
 */
export const DATA_SOURCE = 'live'

export const APEX_DOMAIN = 'nusatrip.my.id'
export const PRIMARY_DOMAIN = 'www.nusatrip.my.id'
export const SUPPORTED_PRODUCTION_HOSTS = new Set([APEX_DOMAIN, PRIMARY_DOMAIN])

const envSiteUrl = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_SITE_URL : ''
export const SITE_URL = (envSiteUrl || '').trim().replace(/\/+$/, '') || `https://${PRIMARY_DOMAIN}`

/**
 * Mengembalikan URL kanonik untuk rute saat ini.
 * Jika berjalan di domain produksi yang didukung (`nusatrip.my.id` atau `www.nusatrip.my.id`),
 * gunakan origin aktif; selain itu (mis. mirror `.vercel.app` atau dev) arahkan ke `SITE_URL`.
 */
export function getCanonicalUrl(pathname = '/') {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`
  let origin = SITE_URL

  if (typeof window !== 'undefined' && window.location?.origin) {
    if (SUPPORTED_PRODUCTION_HOSTS.has(window.location.hostname)) {
      origin = window.location.origin
    }
  }

  return `${origin.replace(/\/+$/, '')}${cleanPath === '/' ? '/' : cleanPath}`
}

export const NOTICE = {
  budget: 'Rentang biaya merupakan estimasi perencanaan perjalanan, bukan tarif pemesanan resmi.',
  season: 'Musim kunjungan bersifat umum dan dapat berubah mengikuti kondisi cuaca terkini.',
  photo: 'Foto berasal dari Unsplash dan Wikimedia Commons serta mewakili suasana destinasi.',
  ai: 'Rekomendasi dan jadwal aktivitas disusun oleh NusaTrip. Periksa kembali tarif tiket dan jam operasional sebelum memesan.',
}
