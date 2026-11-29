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
  balangan: { name: 'Pantai Balangan, Bali', lat: -8.7919, lng: 115.1235, landmass: 'bali' },
  lembang: { name: 'Lembang, Bandung', lat: -6.8118, lng: 107.6177, landmass: 'jawa', province: 'Jawa Barat' },
  ciwidey: { name: 'Ciwidey, Bandung', lat: -7.1476, lng: 107.4193, landmass: 'jawa', province: 'Jawa Barat' },
  puncak: { name: 'Puncak, Bogor', lat: -6.7024, lng: 106.9936, landmass: 'jawa', province: 'Jawa Barat' },
  garut: { name: 'Garut', lat: -7.2279, lng: 107.9087, landmass: 'jawa', province: 'Jawa Barat' },
  cirebon: { name: 'Cirebon', lat: -6.732, lng: 108.5523, landmass: 'jawa', province: 'Jawa Barat' },
  purwokerto: { name: 'Purwokerto', lat: -7.4243, lng: 109.2396, landmass: 'jawa', province: 'Jawa Tengah' },
  dieng: { name: 'Dataran Tinggi Dieng', lat: -7.2044, lng: 109.9089, landmass: 'jawa', province: 'Jawa Tengah' },
  karimunjawa: { name: 'Karimunjawa', lat: -5.8475, lng: 110.4339, landmass: 'karimunjawa_island', province: 'Jawa Tengah' },
  pacitan: { name: 'Pacitan', lat: -8.2067, lng: 111.0919, landmass: 'jawa', province: 'Jawa Timur' },
  batu: { name: 'Kota Batu', lat: -7.8671, lng: 112.5239, landmass: 'jawa', province: 'Jawa Timur' },
  bukittinggi: { name: 'Bukittinggi', lat: -0.3056, lng: 100.3692, landmass: 'sumatera', province: 'Sumatera Barat' },
  sabang: { name: 'Sabang, Weh', lat: 5.8935, lng: 95.3204, landmass: 'sabang_island', province: 'Aceh' },
  lampung: { name: 'Bandar Lampung', lat: -5.4292, lng: 105.261, landmass: 'sumatera', province: 'Lampung' },
  bintan: { name: 'Pulau Bintan', lat: 1.0736, lng: 104.4779, landmass: 'bintan_island', province: 'Kepulauan Riau' },
  derawan: { name: 'Kepulauan Derawan', lat: 2.2845, lng: 118.243, landmass: 'derawan_island', province: 'Kalimantan Timur' },
  toraja: { name: 'Tana Toraja', lat: -3.0457, lng: 119.8655, landmass: 'sulawesi', province: 'Sulawesi Selatan' },
  bunaken: { name: 'Bunaken, Manado', lat: 1.615, lng: 124.7568, landmass: 'bunaken_island', province: 'Sulawesi Utara' },
  ambon: { name: 'Ambon', lat: -3.6954, lng: 128.1814, landmass: 'ambon_island', province: 'Maluku' },
  banda_neira: { name: 'Banda Neira', lat: -4.5245, lng: 129.8998, landmass: 'banda_island', province: 'Maluku' },
  ternate: { name: 'Ternate', lat: 0.7893, lng: 127.387, landmass: 'ternate_island', province: 'Maluku Utara' },
  morotai: { name: 'Pulau Morotai', lat: 2.2756, lng: 128.4317, landmass: 'morotai_island', province: 'Maluku Utara' },
  wae_rebo: { name: 'Wae Rebo, Flores', lat: -8.7695, lng: 120.2837, landmass: 'flores', province: 'Nusa Tenggara Timur' },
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
  'Sumatera Barat': 'sumatera',
  Lampung: 'sumatera',
  'Kalimantan Timur': 'kalimantan',
  'Sulawesi Selatan': 'sulawesi',
  'Sulawesi Utara': 'sulawesi',
  'DKI Jakarta': 'jawa',
  Banten: 'jawa',
}

export function resolveOriginLocation(originName) {
  if (!originName || typeof originName !== 'string') return null
  const normalized = originName
    .trim()
    .toLowerCase()
    .replace(/^(?:sekitar(?:an)?|area|daerah|wilayah|keliling|kota|kabupaten)\s+/i, '')
    .trim()
  if (!normalized) return null

  const entries = Object.entries(ORIGIN_CITY_LOCATIONS)
  for (const [key, entry] of entries) {
    if (normalized === key.replace(/_/g, ' ')) {
      return { ...entry, label: originName.trim() }
    }
  }
  for (const [key, entry] of entries) {
    const token = key.replace(/_/g, ' ')
    if (normalized.includes(token)) {
      return { ...entry, label: originName.trim() }
    }
  }
  return null
}

export function getLandmassForDestination(destination) {
  if (!destination) return 'other'
  if (destination.landmass) return destination.landmass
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
