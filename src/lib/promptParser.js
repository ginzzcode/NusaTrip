import { travellerOrigins } from '../data/destinations'

/**
 * Menganalisis kalimat bahasa sehari-hari dari prompt preview dan mengekstrak
 * parameter perjalanan yang cocok dengan Trip Builder.
 *
 * Contoh prompt:
 * "Aku ingin liburan 3 hari dengan budget Rp2 juta di Bali bersama 2 orang untuk pantai dan kuliner berangkat dari Jakarta"
 */
export function parsePromptToPrefs(promptText = '', currentPrefs = {}) {
  if (!promptText || typeof promptText !== 'string') return currentPrefs

  const text = promptText.toLowerCase().trim()
  const patch = {}

  // 1. Durasi hari (contoh: "3 hari", "5 hari", "seminggu", "4 days")
  const dayMatch = text.match(/(\d+)\s*(?:hari|day|hr)/i)
  if (dayMatch) {
    const d = parseInt(dayMatch[1], 10)
    if (!isNaN(d)) patch.days = Math.min(21, Math.max(2, d))
  } else if (text.includes('seminggu') || text.includes('1 minggu')) {
    patch.days = 7
  } else if (text.includes('akhir pekan') || text.includes('weekend')) {
    patch.days = 3
  }

  // 2. Anggaran (contoh: "Rp 2 juta", "2.5 juta", "2jt", "budget 3jt", "800 rb", "Rp2.000.000")
  const budgetJutaMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:jt|juta|million)/i)
  const budgetRibuMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:rb|ribu)/i)
  const budgetDirectMatch = text.match(/rp\.?\s*(\d{1,3}(?:\.\d{3})+)/i)

  if (budgetJutaMatch) {
    const val = parseFloat(budgetJutaMatch[1].replace(',', '.'))
    if (!isNaN(val)) patch.budget = Math.max(800000, Math.round(val * 1000000))
  } else if (budgetRibuMatch) {
    const val = parseFloat(budgetRibuMatch[1].replace(',', '.'))
    if (!isNaN(val)) patch.budget = Math.max(800000, Math.round(val * 1000))
  } else if (budgetDirectMatch) {
    const val = parseInt(budgetDirectMatch[1].replace(/\./g, ''), 10)
    if (!isNaN(val)) patch.budget = Math.max(800000, val)
  }

  // 3. Peserta (contoh: "2 orang", "4 orang", "sendiri", "solo")
  const paxMatch = text.match(/(\d+)\s*(?:orang|peserta|pax|teman|keluarga)/i)
  if (paxMatch) {
    const p = parseInt(paxMatch[1], 10)
    if (!isNaN(p)) patch.travellers = Math.min(12, Math.max(1, p))
  } else if (text.includes('sendiri') || text.includes('solo') || text.includes('sendirian')) {
    patch.travellers = 1
  }

  // 4. Kota Keberangkatan (origin)
  for (const origin of travellerOrigins) {
    if (text.includes(origin.toLowerCase())) {
      patch.origin = origin
      break
    }
  }

  // 5. Destinasi (destinationId)
  const destKeywords = [
    { keys: ['labuan bajo', 'komodo', 'flores'], id: 'labuan-bajo' },
    { keys: ['raja ampat', 'wayag', 'papua'], id: 'wayag' },
    { keys: ['bromo', 'tengger', 'malang'], id: 'bromo' },
    { keys: ['ijen', 'banyuwangi'], id: 'ijen' },
    { keys: ['ubud', 'tegallalang', 'bali'], id: 'ubud-sawah' },
    { keys: ['batur', 'kintamani'], id: 'kintamani-batur' },
    { keys: ['nusa penida', 'penida', 'kelingking'], id: 'nusa-penida' },
    { keys: ['tanah lot', 'tabanan'], id: 'tanah-lot' },
    { keys: ['borobudur', 'magelang'], id: 'borobudur' },
    { keys: ['prambanan', 'jogja', 'yogyakarta', 'sleman', 'malioboro'], id: 'prambanan' },
    { keys: ['danau toba', 'toba', 'samosir'], id: 'danau-toba' },
    { keys: ['belitung', 'tanjung tinggi'], id: 'belitung' },
    { keys: ['rinjani', 'sembalun', 'lombok'], id: 'rinjani' },
    { keys: ['gili trawangan', 'gili'], id: 'gili-trawangan' },
    { keys: ['sumba'], id: 'sumba' },
    { keys: ['wakatobi'], id: 'wakatobi' },
    { keys: ['padar'], id: 'padar' },
  ]

  for (const item of destKeywords) {
    if (item.keys.some((k) => text.includes(k))) {
      patch.destinationId = item.id
      break
    }
  }

  // 6. Minat (interests)
  const interestMatches = []
  if (text.includes('pantai') || text.includes('beach') || text.includes('pasir')) interestMatches.push('pantai')
  if (text.includes('gunung') || text.includes('mendaki') || text.includes('kawah') || text.includes('trekking')) interestMatches.push('gunung')
  if (text.includes('budaya') || text.includes('candi') || text.includes('sejarah') || text.includes('tradisi') || text.includes('pura')) interestMatches.push('budaya')
  if (text.includes('bahari') || text.includes('menyelam') || text.includes('diving') || text.includes('snorkeling') || text.includes('laut') || text.includes('kapal')) interestMatches.push('bahari')
  if (text.includes('kuliner') || text.includes('makan') || text.includes('warung') || text.includes('kopi')) interestMatches.push('kuliner')
  if (text.includes('alam') || text.includes('satwa') || text.includes('hutan') || text.includes('danau')) interestMatches.push('alam')

  if (interestMatches.length > 0) {
    // Gabungkan dengan minat yang sudah ada tanpa duplikasi
    const existing = currentPrefs.interests ?? []
    patch.interests = Array.from(new Set([...existing, ...interestMatches]))
  }

  // 7. Transportasi
  if (text.includes('kereta')) patch.transport = 'kereta'
  else if (text.includes('kapal') || text.includes('feri') || text.includes('pinisi')) patch.transport = 'kapal'
  else if (
    text.includes('kendaraan pribadi') ||
    text.includes('mobil pribadi') ||
    text.includes('motor pribadi') ||
    text.includes('mobil sendiri') ||
    text.includes('motor sendiri')
  ) {
    patch.transport = 'pribadi'
  } else if (text.includes('mobil') || text.includes('sewa') || text.includes('roadtrip')) patch.transport = 'sewa'
  else if (text.includes('pesawat') || text.includes('terbang')) patch.transport = 'pesawat'

  return { ...currentPrefs, ...patch, promptText }
}
