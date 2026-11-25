/**
 * Referensi koordinat kota asal populer di Indonesia beserta pengelompokan daratan
 * untuk menentukan apakah segmen rute dapat dihitung lewat jalan darat atau membutuhkan penyeberangan/penerbangan.
 */
export const ORIGIN_CITY_LOCATIONS = {
  jakarta: { name: 'Jakarta', lat: -6.2088, lng: 106.8456, landmass: 'jawa' },
  dki: { name: 'Jakarta', lat: -6.2088, lng: 106.8456, landmass: 'jawa' },
  bogor: { name: 'Bogor', lat: -6.5971, lng: 106.806, landmass: 'jawa' },
  depok: { name: 'Depok', lat: -6.4025, lng: 106.7942, landmass: 'jawa' },
  tangerang: { name: 'Tangerang', lat: -6.1783, lng: 106.6319, landmass: 'jawa' },
  bekasi: { name: 'Bekasi', lat: -6.2383, lng: 106.9756, landmass: 'jawa' },
  bandung: { name: 'Bandung', lat: -6.9175, lng: 107.6191, landmass: 'jawa' },
  semarang: { name: 'Semarang', lat: -6.9667, lng: 110.4167, landmass: 'jawa' },
  yogyakarta: { name: 'Yogyakarta', lat: -7.7956, lng: 110.3695, landmass: 'jawa' },
  jogja: { name: 'Yogyakarta', lat: -7.7956, lng: 110.3695, landmass: 'jawa' },
  solo: { name: 'Solo', lat: -7.5755, lng: 110.8243, landmass: 'jawa' },
  surakarta: { name: 'Surakarta', lat: -7.5755, lng: 110.8243, landmass: 'jawa' },
  malang: { name: 'Malang', lat: -7.9666, lng: 112.6326, landmass: 'jawa' },
  surabaya: { name: 'Surabaya', lat: -7.2575, lng: 112.7521, landmass: 'jawa' },
  banyuwangi: { name: 'Banyuwangi', lat: -8.2192, lng: 114.3691, landmass: 'jawa' },
  denpasar: { name: 'Denpasar', lat: -8.6705, lng: 115.2126, landmass: 'bali' },
  bali: { name: 'Denpasar, Bali', lat: -8.6705, lng: 115.2126, landmass: 'bali' },
  mataram: { name: 'Mataram, Lombok', lat: -8.5833, lng: 116.1167, landmass: 'lombok' },
  lombok: { name: 'Mataram, Lombok', lat: -8.5833, lng: 116.1167, landmass: 'lombok' },
  medan: { name: 'Medan', lat: 3.5952, lng: 98.6722, landmass: 'sumatera' },
  padang: { name: 'Padang', lat: -0.9471, lng: 100.4172, landmass: 'sumatera' },
  palembang: { name: 'Palembang', lat: -2.9761, lng: 104.7754, landmass: 'sumatera' },
  banda_aceh: { name: 'Banda Aceh', lat: 5.5483, lng: 95.3238, landmass: 'sumatera' },
  batam: { name: 'Batam', lat: 1.0456, lng: 104.0305, landmass: 'batam' },
  balikpapan: { name: 'Balikpapan', lat: -1.2379, lng: 116.8529, landmass: 'kalimantan' },
  samarinda: { name: 'Samarinda', lat: -0.5022, lng: 117.1536, landmass: 'kalimantan' },
  pontianak: { name: 'Pontianak', lat: -0.0263, lng: 109.3425, landmass: 'kalimantan' },
  makassar: { name: 'Makassar', lat: -5.1477, lng: 119.4327, landmass: 'sulawesi' },
  manado: { name: 'Manado', lat: 1.4748, lng: 124.8421, landmass: 'sulawesi' },
  kendari: { name: 'Kendari', lat: -3.9985, lng: 122.5129, landmass: 'sulawesi' },
  kupang: { name: 'Kupang', lat: -10.1772, lng: 123.607, landmass: 'timor' },
  labuan_bajo: { name: 'Labuan Bajo', lat: -8.4964, lng: 119.8877, landmass: 'flores' },
  sorong: { name: 'Sorong', lat: -0.8762, lng: 131.2558, landmass: 'papua' },
  jayapura: { name: 'Jayapura', lat: -2.5916, lng: 140.669, landmass: 'papua' },
}

export const PROVINCE_LANDMASS = {
  Bali: 'bali',
  'Jawa Tengah': 'jawa',
  'Jawa Timur': 'jawa',
  'Jawa Barat': 'jawa',
  'DI Yogyakarta': 'jawa',
  'Nusa Tenggara Barat': 'lombok',
  'Nusa Tenggara Timur': 'flores',
  'Papua Barat Daya': 'papua_island',
  'Sumatera Utara': 'sumatera',
  'Kepulauan Bangka Belitung': 'bangka',
  'Sulawesi Tenggara': 'wakatobi_island',
}

export function resolveOriginLocation(originName) {
  if (!originName || typeof originName !== 'string') return null
  const normalized = originName.trim().toLowerCase()
  if (!normalized) return null

  for (const [key, entry] of Object.entries(ORIGIN_CITY_LOCATIONS)) {
    const token = key.replace(/_/g, ' ')
    if (normalized === token || normalized.includes(token)) {
      return { ...entry, label: originName.trim() }
    }
  }
  return null
}

export function getLandmassForDestination(destination) {
  if (!destination) return 'other'
  if (destination.id === 'nusa-penida') return 'nusa_penida_island'
  if (destination.id === 'gili-trawangan') return 'gili_island'
  if (destination.id === 'sumba') return 'sumba_island'
  if (destination.id === 'wayag') return 'raja_ampat_island'
  return PROVINCE_LANDMASS[destination.province] || 'other'
}

export function haversineKm(a, b) {
  if (!a || !b) return 0
  const toRad = (deg) => (deg * Math.PI) / 180
  const earthKm = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng
  return 2 * earthKm * Math.asin(Math.min(1, Math.sqrt(h)))
}
