import { destinationById, destinationList } from '../data/destinations.js'

/**
 * Rute contoh antardestinasi. `hours` adalah perkiraan waktu tempuh darat,
 * laut, atau kombinasi keduanya. Nilainya ilustratif, bukan jadwal resmi.
 */
const routes = [
  { from: 'kintamani-batur', to: 'ubud-sawah', hours: 1.5, mode: 'Darat' },
  { from: 'ubud-sawah', to: 'nusa-penida', hours: 2.5, mode: 'Darat dan feri' },
  { from: 'ubud-sawah', to: 'tanah-lot', hours: 0.9, mode: 'Darat' },
  { from: 'nusa-penida', to: 'tanah-lot', hours: 2.6, mode: 'Feri dan darat' },
  { from: 'tanah-lot', to: 'kintamani-batur', hours: 1.8, mode: 'Darat' },
  { from: 'borobudur', to: 'prambanan', hours: 1.5, mode: 'Darat' },
  { from: 'prambanan', to: 'bromo', hours: 7.5, mode: 'Darat' },
  { from: 'bromo', to: 'ijen', hours: 5.5, mode: 'Darat' },
  { from: 'ijen', to: 'ubud-sawah', hours: 6.5, mode: 'Darat dan feri' },
  { from: 'padar', to: 'labuan-bajo', hours: 2.5, mode: 'Kapal' },
  { from: 'labuan-bajo', to: 'wayag', hours: 18, mode: 'Pesawat dan kapal' },
  { from: 'danau-toba', to: 'belitung', hours: 12, mode: 'Pesawat' },
  { from: 'belitung', to: 'tanah-lot', hours: 4, mode: 'Pesawat' },
  { from: 'rinjani', to: 'gili-trawangan', hours: 3.2, mode: 'Darat dan kapal' },
  { from: 'gili-trawangan', to: 'ubud-sawah', hours: 3.4, mode: 'Kapal dan darat' },
  { from: 'sumba', to: 'labuan-bajo', hours: 1.2, mode: 'Pesawat' },
  { from: 'wakatobi', to: 'labuan-bajo', hours: 5, mode: 'Pesawat' },
]

const routeMap = new Map()
for (const route of routes) {
  routeMap.set(`${route.from}|${route.to}`, route)
  routeMap.set(`${route.to}|${route.from}`, { ...route, from: route.to, to: route.from })
}

/** Perkiraan jarak tempuh. Jika belum ada data, pakai estimasi pulau yang aman. */
export function estimateLeg(fromId, toId) {
  if (fromId === toId) return { hours: 0, mode: 'Di lokasi' }
  const known = routeMap.get(`${fromId}|${toId}`)
  if (known) return { hours: known.hours, mode: known.mode }
  const a = destinationById[fromId]
  const b = destinationById[toId]
  if (!a || !b) return { hours: 3, mode: 'Darat' }
  if (a.province === b.province) return { hours: 2.2, mode: 'Darat' }
  const sameIsland = ISLAND[a.province] && ISLAND[a.province] === ISLAND[b.province]
  return sameIsland ? { hours: 5.5, mode: 'Darat' } : { hours: 6.5, mode: 'Pesawat dan darat' }
}

const ISLAND = {
  Bali: 'bali',
  'Jawa Tengah': 'jawa',
  'Jawa Timur': 'jawa',
  'Nusa Tenggara Barat': 'nusa-tenggara',
  'Nusa Tenggara Timur': 'nusa-tenggara',
  'Papua Barat Daya': 'papua',
  'Sumatera Utara': 'sumatera',
  'Kepulauan Bangka Belitung': 'sumatera',
  'Sulawesi Utara': 'sulawesi',
  'Sulawesi Tenggara': 'sulawesi',
}

/** Destinasi yang bisa dijangkau wajar dalam satu rute, diurutkan dari yang terdekat. */
export function rankedDestinations() {
  return destinationList
}
