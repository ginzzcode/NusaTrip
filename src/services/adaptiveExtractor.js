import { travellerOrigins } from '../data/destinations.js'

/**
 * Pemetaan kata kunci destinasi ke ID destinasi internal NusaTrip.
 */
const DESTINATION_KEYWORDS = [
  { keys: ['kintamani', 'gunung batur', 'batur'], id: 'kintamani-batur', label: 'Kintamani dan Gunung Batur' },
  { keys: ['nusa penida', 'penida', 'kelingking', 'diamond beach'], id: 'nusa-penida', label: 'Nusa Penida' },
  { keys: ['tanah lot', 'tabanan', 'jatiluwih'], id: 'tanah-lot', label: 'Tanah Lot dan Pesisir Tabanan' },
  { keys: ['bali', 'denpasar', 'ubud', 'tegallalang', 'kuta', 'seminyak', 'canggu'], id: 'ubud-sawah', label: 'Ubud dan Bali' },
  { keys: ['labuan bajo', 'komodo', 'flores', 'manggarai'], id: 'labuan-bajo', label: 'Labuan Bajo dan Pulau Komodo' },
  { keys: ['padar', 'bukit padar'], id: 'padar', label: 'Bukit Padar' },
  { keys: ['raja ampat', 'wayag', 'misool', 'piaynemo', 'papua barat'], id: 'wayag', label: 'Wayag dan Raja Ampat' },
  { keys: ['bromo', 'gunung bromo', 'tengger', 'probolinggo'], id: 'bromo', label: 'Bromo dan Tengger' },
  { keys: ['kawah ijen', 'ijen', 'banyuwangi'], id: 'ijen', label: 'Kawah Ijen' },
  { keys: ['borobudur', 'magelang'], id: 'borobudur', label: 'Borobudur dan Magelang' },
  { keys: ['yogyakarta', 'jogja', 'malioboro', 'prambanan', 'sleman'], id: 'prambanan', label: 'Prambanan dan Yogyakarta' },
  { keys: ['danau toba', 'toba', 'samosir'], id: 'danau-toba', label: 'Danau Toba dan Samosir' },
  { keys: ['belitung', 'tanjung tinggi'], id: 'belitung', label: 'Belitung dan Tanjung Tinggi' },
  { keys: ['rinjani', 'sembalun', 'lombok'], id: 'rinjani', label: 'Sembalun dan Gunung Rinjani' },
  { keys: ['gili trawangan', 'gili'], id: 'gili-trawangan', label: 'Gili Trawangan' },
  { keys: ['sumba'], id: 'sumba', label: 'Sumba Barat Daya' },
  { keys: ['wakatobi'], id: 'wakatobi', label: 'Taman Nasional Wakatobi' },
]

const KNOWN_CITIES = [
  ...travellerOrigins,
  'Bogor',
  'Depok',
  'Tangerang',
  'Bekasi',
  'Solo',
  'Surakarta',
  'Malang',
  'Batu',
  'Lembang',
  'Ciwidey',
  'Garut',
  'Cirebon',
  'Purwokerto',
  'Dieng',
  'Karimunjawa',
  'Pacitan',
  'Banyuwangi',
  'Lombok',
  'Mataram',
  'Padang',
  'Bukittinggi',
  'Banda Aceh',
  'Sabang',
  'Lampung',
  'Batam',
  'Bintan',
  'Pontianak',
  'Samarinda',
  'Derawan',
  'Manado',
  'Bunaken',
  'Kendari',
  'Toraja',
  'Kupang',
  'Ambon',
  'Banda Neira',
  'Ternate',
  'Morotai',
  'Sorong',
  'Jayapura',
]

const CUSTOM_DESTINATION_KEYWORDS = [
  { keys: ['bandung', 'lembang', 'ciwidey'], label: 'Bandung' },
  { keys: ['bogor', 'puncak', 'sentul'], label: 'Bogor & Puncak' },
  { keys: ['dieng', 'wonosobo'], label: 'Dieng' },
  { keys: ['karimunjawa', 'karimun jawa'], label: 'Karimunjawa' },
  { keys: ['semarang'], label: 'Semarang' },
  { keys: ['solo', 'surakarta'], label: 'Solo' },
  { keys: ['malang', 'kota batu'], label: 'Malang' },
  { keys: ['surabaya'], label: 'Surabaya' },
  { keys: ['pacitan'], label: 'Pacitan' },
  { keys: ['garut'], label: 'Garut' },
  { keys: ['cirebon'], label: 'Cirebon' },
  { keys: ['purwokerto', 'baturraden'], label: 'Purwokerto' },
  { keys: ['medan', 'berastagi'], label: 'Medan' },
  { keys: ['padang', 'bukittinggi'], label: 'Padang & Bukittinggi' },
  { keys: ['palembang'], label: 'Palembang' },
  { keys: ['sabang', 'banda aceh', 'aceh'], label: 'Banda Aceh & Sabang' },
  { keys: ['lampung', 'pahawang'], label: 'Lampung' },
  { keys: ['batam', 'bintan'], label: 'Batam & Bintan' },
  { keys: ['pontianak', 'singkawang'], label: 'Pontianak' },
  { keys: ['balikpapan', 'ikn'], label: 'Balikpapan' },
  { keys: ['derawan', 'maratua', 'berau'], label: 'Kepulauan Derawan' },
  { keys: ['makassar', 'maros', 'rammang'], label: 'Makassar' },
  { keys: ['toraja', 'tana toraja'], label: 'Tana Toraja' },
  { keys: ['manado', 'bunaken', 'likupang'], label: 'Manado & Bunaken' },
  { keys: ['ambon', 'banda neira', 'maluku'], label: 'Ambon & Banda Neira' },
  { keys: ['ternate', 'morotai'], label: 'Ternate & Morotai' },
  { keys: ['kupang'], label: 'Kupang' },
  { keys: ['wae rebo'], label: 'Wae Rebo' },
]

const NON_PLACE_STOPWORDS = new Set([
  'mana', 'sana', 'sini', 'situ', 'luar', 'kota', 'pulau', 'pantai', 'gunung', 'alam', 'tempat',
  'wisata', 'liburan', 'rencana', 'traveling', 'travelling', 'budget', 'anggaran', 'dana', 'biaya',
  'hemat', 'santai', 'keluarga', 'pasangan', 'teman', 'sendiri', 'rombongan', 'hari', 'minggu',
  'orang', 'rp', 'idr', 'hotel', 'villa', 'vila', 'destinasi', 'suatu', 'indonesia',
])

function toTitleCase(value) {
  return String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function matchKnownCity(candidate) {
  const clean = String(candidate || '').trim().toLowerCase()
  if (!clean) return ''
  for (const city of KNOWN_CITIES) {
    if (clean === city.toLowerCase() || clean.includes(city.toLowerCase())) {
      return city
    }
  }
  return ''
}

function containsWholePhrase(haystack, phrase) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, 'iu').test(haystack)
}

/**
 * Rule-based NLP Extractor transparan untuk Adaptive Onboarding & Prompt-First Planning.
 * Menghasilkan status Known, Inferred, atau Unknown untuk setiap parameter preferensi.
 */
export function extractPreferences(promptText = '') {
  const result = {
    destination: { status: 'unknown', value: null, destinationId: null, destinationText: null, label: null },
    origin: { status: 'unknown', value: null },
    duration: { status: 'unknown', value: null },
    budget: { status: 'unknown', value: null, basis: 'unknown' },
    travelGroup: { status: 'unknown', value: null },
    travellers: { status: 'unknown', value: null },
    interests: { status: 'unknown', value: [] },
    travelStyle: { status: 'unknown', value: null },
    transport: { status: 'unknown', value: null },
    accommodation: { status: 'unknown', value: null },
    rawPrompt: promptText,
  }

  if (!promptText || typeof promptText !== 'string') return result

  const text = promptText.toLowerCase().trim()

  // 1. DESTINASI (hindari salah baca kota setelah kata "dari <kota>" sebagai destinasi)
  const textWithoutOrigin = text.replace(
    /(?:dari|berangkat dari|start from|start dari|asal dari|asal|mulai dari)\s+[a-z\s.]+?(?=\s+(?:ke|menuju|di|selama|untuk|bersama|bareng|dengan|budget|anggaran|dana|biaya|naik|suka|\d)|[,.;!?]|$)/gi,
    ' ',
  )
  for (const item of DESTINATION_KEYWORDS) {
    if (item.keys.some((k) => containsWholePhrase(textWithoutOrigin, k))) {
      result.destination = {
        status: 'known',
        value: item.id,
        destinationId: item.id,
        destinationText: item.label,
        label: item.label,
      }
      break
    }
  }
  if (result.destination.status === 'unknown') {
    for (const item of CUSTOM_DESTINATION_KEYWORDS) {
      if (item.keys.some((k) => containsWholePhrase(textWithoutOrigin, k))) {
        result.destination = {
          status: 'known',
          value: 'custom',
          destinationId: '',
          destinationText: item.label,
          label: item.label,
        }
        break
      }
    }
  }
  if (result.destination.status === 'unknown') {
    const destPhraseMatch = textWithoutOrigin.match(
      /(?:ke|menuju|tujuan|wisata\s+(?:ke|di)|liburan\s+(?:ke|di)|trip\s+(?:ke|di)|jalan-jalan\s+(?:ke|di)|explore)\s+(?:kota\s+)?([a-z][a-z\s]{2,32}?)(?=\s+(?:selama|untuk|bersama|bareng|dengan|budget|anggaran|dana|biaya|modal|naik|suka|yang|\d)|[,.;!?]|$)/i,
    )
    if (destPhraseMatch) {
      const candidateRaw = destPhraseMatch[1].trim()
      const firstWord = candidateRaw.split(/\s+/)[0]
      if (candidateRaw && !NON_PLACE_STOPWORDS.has(candidateRaw) && !NON_PLACE_STOPWORDS.has(firstWord)) {
        const cleanDest = matchKnownCity(candidateRaw) || toTitleCase(candidateRaw)
        result.destination = {
          status: 'known',
          value: 'custom',
          destinationId: '',
          destinationText: cleanDest,
          label: cleanDest,
        }
      }
    }
  }

  // 2. KOTA KEBERANGKATAN (ORIGIN) — hanya dianggap known bila user eksplisit menulis kota asal
  const originFromMatch = text.match(
    /(?:berangkat\s+dari|start\s+from|start\s+dari|asal\s+dari|mulai\s+dari|dari|asal)\s+([a-zA-Z\s.]{2,36}?)(?=\s+(?:ke|menuju|di|selama|untuk|bersama|bareng|dengan|budget|anggaran|dana|biaya|modal|naik|suka|\d)|[,.;!?]|$)/i,
  )
  if (originFromMatch) {
    const candidate = originFromMatch[1].trim()
    const matched = matchKnownCity(candidate)
    if (matched) {
      result.origin = { status: 'known', value: matched }
    } else if (candidate && !NON_PLACE_STOPWORDS.has(candidate.toLowerCase()) && !candidate.includes('mana')) {
      result.origin = { status: 'known', value: toTitleCase(candidate) }
    }
  } else {
    const routeArrowMatch = text.match(
      /\b([a-z]{3,20})\s*(?:->|→|ke|menuju)\s*([a-z\s]{3,24})/i,
    )
    if (routeArrowMatch) {
      const candidateOrigin = matchKnownCity(routeArrowMatch[1].trim())
      if (candidateOrigin) {
        result.origin = { status: 'known', value: candidateOrigin }
      }
    }
  }

  // 3. DURASI (DAYS)
  const dayMatch = text.match(/(\d+)\s*(?:hari|day|hr)/i)
  if (dayMatch) {
    const days = parseInt(dayMatch[1], 10)
    if (!isNaN(days) && days > 0) {
      result.duration = { status: 'known', value: Math.min(21, Math.max(1, days)) }
    }
  } else if (text.includes('seminggu') || text.includes('1 minggu')) {
    result.duration = { status: 'known', value: 7 }
  } else if (text.includes('one day trip') || text.includes('sehari') || text.includes('1 hari')) {
    result.duration = { status: 'known', value: 1 }
  } else if (text.includes('akhir pekan') || text.includes('weekend')) {
    result.duration = { status: 'known', value: 3 }
  }

  // 4. REKAN PERJALANAN (TRAVEL COMPANIONS) & JUMLAH ORANG (TRAVELLERS)
  if (text.includes('sendiri') || text.includes('solo') || text.includes('sendirian')) {
    result.travelGroup = { status: 'known', value: 'sendiri' }
    result.travellers = { status: 'known', value: 1 }
  } else if (
    text.includes('pasangan') ||
    text.includes('berdua') ||
    text.includes('suami') ||
    text.includes('istri') ||
    text.includes('pacar') ||
    text.includes('honeymoon') ||
    text.includes('bulan madu')
  ) {
    result.travelGroup = { status: 'known', value: 'pasangan' }
    result.travellers = { status: 'known', value: 2 }
  } else if (text.includes('keluarga') || text.includes('family') || text.includes('anak')) {
    result.travelGroup = { status: 'known', value: 'keluarga' }
    const paxMatch = text.match(/(\d+)\s*(?:orang|anggota|pax)/i)
    if (paxMatch) {
      result.travellers = { status: 'known', value: parseInt(paxMatch[1], 10) }
    } else {
      result.travellers = { status: 'unknown', value: null }
    }
  } else if (text.includes('teman') || text.includes('kawan') || text.includes('sahabat') || text.includes('bareng')) {
    result.travelGroup = { status: 'known', value: 'teman' }
    const paxMatch = text.match(/(\d+)\s*(?:orang|teman|pax)/i)
    if (paxMatch) {
      result.travellers = { status: 'known', value: parseInt(paxMatch[1], 10) }
    } else {
      result.travellers = { status: 'unknown', value: null }
    }
  } else if (text.includes('rombongan') || text.includes('kantor') || text.includes('grup')) {
    result.travelGroup = { status: 'known', value: 'rombongan' }
    const paxMatch = text.match(/(\d+)\s*(?:orang|pax)/i)
    if (paxMatch) {
      result.travellers = { status: 'known', value: parseInt(paxMatch[1], 10) }
    } else {
      result.travellers = { status: 'unknown', value: null }
    }
  } else {
    const paxMatch = text.match(/(\d+)\s*(?:orang|pax)/i)
    if (paxMatch) {
      const p = parseInt(paxMatch[1], 10)
      result.travellers = { status: 'known', value: p }
      if (p === 1) result.travelGroup = { status: 'known', value: 'sendiri' }
      else if (p === 2) result.travelGroup = { status: 'known', value: 'pasangan' }
    }
  }

  // 5. ANGGARAN (BUDGET) — parse juta/ribu/bertitik maupun angka polos setelah rp/budget/anggaran
  const budgetJutaMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:jt|juta|million)/i)
  const budgetRibuMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:rb|ribu)/i)
  const budgetGroupedMatch = text.match(/(?:rp\.?|idr|budget|anggaran|dana|biaya|modal|sekitar|maksimal|max)?\s*[:=]?\s*(\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+)/i)
  const budgetPlainMatch = text.match(/(?:rp\.?|idr|budget|anggaran|dana|biaya|modal|sekitar|maksimal|max)\s*[:=]?\s*(\d{5,12})/i)

  let extractedBudget = null
  if (budgetJutaMatch) {
    const val = parseFloat(budgetJutaMatch[1].replace(',', '.'))
    if (!isNaN(val)) extractedBudget = Math.round(val * 1000000)
  } else if (budgetRibuMatch) {
    const val = parseFloat(budgetRibuMatch[1].replace(',', '.'))
    if (!isNaN(val)) extractedBudget = Math.round(val * 1000)
  } else if (budgetGroupedMatch) {
    const val = parseInt(budgetGroupedMatch[1].replace(/[.,]/g, ''), 10)
    if (!isNaN(val) && val >= 10000) extractedBudget = val
  } else if (budgetPlainMatch) {
    const val = parseInt(budgetPlainMatch[1], 10)
    if (!isNaN(val) && val >= 10000) extractedBudget = val
  }

  if (extractedBudget) {
    const hasPerPerson = /(?:per\s*orang|\/orang|per\s*pax|\/pax|tiap\s*orang|masing-masing)/i.test(text)
    const hasPerDay = /(?:per\s*hari|\/hari|tiap\s*hari)/i.test(text)
    const hasTotal = /(?:total|semuanya|keseluruhan|seluruh\s*perjalanan)/i.test(text)

    let basis = 'unknown'
    if (hasPerPerson && hasPerDay) {
      basis = 'per_person_per_day'
    } else if (hasPerPerson) {
      basis = 'per_person'
    } else if (hasPerDay) {
      basis = 'per_day'
    } else if (hasTotal || result.travellers?.value === 1 || extractedBudget >= 2000000) {
      basis = 'total'
    }

    result.budget = {
      status: 'known',
      value: extractedBudget,
      basis,
    }
  }

  // 6. MINAT WISATA (INTERESTS - selaras penuh dengan ID katalog NusaTrip)
  const interestList = []
  if (text.includes('pantai') || text.includes('beach') || text.includes('pasir') || text.includes('sunset')) {
    interestList.push('pantai')
  }
  if (text.includes('bahari') || text.includes('snorkeling') || text.includes('diving') || text.includes('menyelam') || text.includes('laut') || text.includes('kapal') || text.includes('karang')) {
    interestList.push('bahari')
  }
  if (text.includes('alam') || text.includes('satwa') || text.includes('hutan') || text.includes('danau') || text.includes('sawah') || text.includes('healing')) {
    interestList.push('alam')
  }
  if (text.includes('gunung') || text.includes('mendaki') || text.includes('kawah') || text.includes('trekking') || text.includes('pendakian')) {
    interestList.push('gunung')
  }
  if (text.includes('budaya') || text.includes('candi') || text.includes('sejarah') || text.includes('tradisi') || text.includes('pura') || text.includes('adat')) {
    interestList.push('budaya')
  }
  if (text.includes('kuliner') || text.includes('makan') || text.includes('kopi') || text.includes('jajanan') || text.includes('warung')) {
    interestList.push('kuliner')
  }

  if (interestList.length > 0) {
    result.interests = { status: 'known', value: Array.from(new Set(interestList)) }
  }

  // 7. GAYA PERJALANAN (TRAVEL STYLE)
  if (text.includes('santai') || text.includes('slow travel') || text.includes('healing') || text.includes('rileks')) {
    result.travelStyle = { status: 'known', value: 'santai' }
  } else if (text.includes('padat') || text.includes('banyak tempat') || text.includes('jelajah semua')) {
    result.travelStyle = { status: 'known', value: 'padat' }
  } else if (text.includes('seimbang') || text.includes('fleksibel')) {
    result.travelStyle = { status: 'known', value: 'seimbang' }
  }

  // 8. TRANSPORTASI (selaras dengan transportModes catalog: pesawat, kereta, kapal, sewa)
  if (text.includes('kereta') || text.includes('kai')) {
    result.transport = { status: 'known', value: 'kereta' }
  } else if (text.includes('kapal') || text.includes('feri') || text.includes('pinisi') || text.includes('perahu')) {
    result.transport = { status: 'known', value: 'kapal' }
  } else if (text.includes('mobil') || text.includes('rental') || text.includes('sewa') || text.includes('roadtrip') || text.includes('motor')) {
    result.transport = { status: 'known', value: 'sewa' }
  } else if (text.includes('pesawat') || text.includes('terbang')) {
    result.transport = { status: 'known', value: 'pesawat' }
  }

  // 9. PENGINAPAN (ACCOMMODATION)
  if (result.duration.value === 1) {
    result.accommodation = { status: 'known', value: 'tidak' }
  } else if (text.includes('hotel') || text.includes('resort') || text.includes('villa') || text.includes('vila') || text.includes('penginapan') || text.includes('homestay')) {
    result.accommodation = { status: 'known', value: 'ya' }
  }

  return result
}

/**
 * Question Bank definition untuk fallback & pemeriksaan aturan pertanyaan aktif.
 */
export const QUESTION_DEFINITIONS = [
  {
    id: 'destination',
    code: 'A',
    title: 'Sudah punya tujuan perjalanan?',
    subtitle: 'Pilih destinasi yang ingin kamu kunjungi atau biarkan kami mencarikan rekomendasi terbaik.',
    isApplicable: (prefs) => prefs.destination?.status !== 'known',
    isRequired: true,
  },
  {
    id: 'origin',
    code: 'B',
    title: 'Kamu akan berangkat dari mana?',
    subtitle: 'Kami gunakan kota keberangkatan untuk menghitung estimasi rute dan biaya perjalanan.',
    isApplicable: (prefs) => prefs.origin?.status !== 'known',
    isRequired: true,
  },
  {
    id: 'duration',
    code: 'C',
    title: 'Berapa lama kamu ingin bepergian?',
    subtitle: 'Pilih perkiraan lama perjalanan agar linimasa harian dapat disusun optimal.',
    isApplicable: (prefs) => prefs.duration?.status !== 'known',
    isRequired: true,
  },
  {
    id: 'budget',
    code: 'D',
    title: 'Berapa anggaran perjalananmu?',
    subtitle: 'Pilih estimasi anggaran agar NusaTrip AI bisa merekomendasikan destinasi yang ramah kantong.',
    isApplicable: (prefs) => prefs.budget?.status !== 'known' || prefs.budget?.basis === 'unknown',
    isRequired: true,
  },
  {
    id: 'companions',
    code: 'E',
    title: 'Kamu akan pergi bersama siapa?',
    subtitle: 'Informasi rekan dan jumlah peserta membantu kami memilih jenis penginapan dan kendaraan.',
    isApplicable: (prefs) => prefs.travelGroup?.status !== 'known' || prefs.travellers?.status !== 'known',
    isRequired: true,
  },
  {
    id: 'interests',
    code: 'F',
    title: 'Apa yang paling ingin kamu nikmati?',
    subtitle: 'Pilih satu atau beberapa minat yang paling kamu sukai selama berlibur.',
    isApplicable: (prefs) => prefs.interests?.status !== 'known' || !prefs.interests?.value?.length,
    isRequired: true,
  },
  {
    id: 'style',
    code: 'G',
    title: 'Seperti apa gaya perjalananmu?',
    subtitle: 'Apakah kamu menyukai liburan yang santai, seimbang, atau menjelajahi sebanyak mungkin tempat?',
    isApplicable: (prefs) => prefs.travelStyle?.status !== 'known',
    isRequired: false,
  },
  {
    id: 'transport',
    code: 'H',
    title: 'Akan menggunakan transportasi apa?',
    subtitle: 'Moda transportasi yang kamu pilih menentukan rute dan fleksibilitas itinerary.',
    isApplicable: (prefs) => prefs.transport?.status !== 'known',
    isRequired: false,
  },
  {
    id: 'accommodation',
    code: 'I',
    title: 'Apakah kamu membutuhkan penginapan?',
    subtitle: 'Pilih apakah kamu memerlukan rekomendasi hotel, villa, atau pulang pada hari yang sama.',
    isApplicable: (prefs) => {
      if (prefs.duration?.value === 1) return false
      return prefs.accommodation?.status !== 'known'
    },
    isRequired: false,
  },
]

/**
 * Mengembalikan daftar pertanyaan aktif yang belum terjawab
 */
export function getActiveQuestions(prefs) {
  return QUESTION_DEFINITIONS.filter((q) => q.isApplicable(prefs))
}
