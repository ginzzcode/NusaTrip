import { destinationById, interestOptions, transportModes, travellerOrigins } from '../data/destinations.js'
import { formatRupiah } from '../lib/format.js'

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
  { keys: ['raja ampat', 'wayag', 'misool', 'piaynemo', 'papua barat daya'], id: 'wayag', label: 'Wayag dan Raja Ampat' },
  { keys: ['bromo', 'gunung bromo', 'tengger', 'probolinggo'], id: 'bromo', label: 'Bromo dan Tengger' },
  { keys: ['kawah ijen', 'ijen', 'banyuwangi'], id: 'ijen', label: 'Kawah Ijen' },
  { keys: ['borobudur', 'magelang'], id: 'borobudur', label: 'Borobudur dan Magelang' },
  { keys: ['yogyakarta', 'jogja', 'yogya', 'malioboro', 'prambanan', 'sleman'], id: 'prambanan', label: 'Prambanan dan Yogyakarta' },
  { keys: ['danau toba', 'toba', 'samosir'], id: 'danau-toba', label: 'Danau Toba dan Samosir' },
  { keys: ['belitung', 'tanjung tinggi'], id: 'belitung', label: 'Belitung dan Tanjung Tinggi' },
  { keys: ['rinjani', 'sembalun', 'lombok'], id: 'rinjani', label: 'Sembalun dan Gunung Rinjani' },
  { keys: ['gili trawangan', 'gili'], id: 'gili-trawangan', label: 'Gili Trawangan' },
  { keys: ['sumba'], id: 'sumba', label: 'Sumba Barat Daya' },
  { keys: ['wakatobi'], id: 'wakatobi', label: 'Taman Nasional Wakatobi' },
  { keys: ['sabang', 'pulau weh', 'pulau rubiah', 'aceh'], id: 'sabang-aceh', label: 'Sabang dan Pulau Weh' },
  { keys: ['bukittinggi', 'jam gadang', 'ngarai sianok', 'harau', 'padang', 'sumatera barat'], id: 'bukittinggi', label: 'Bukittinggi dan Ngarai Sianok' },
  { keys: ['siak', 'sri indrapura', 'istana syarqiyyah', 'pekanbaru', 'riau'], id: 'siak-sri-indrapura', label: 'Siak Sri Indrapura' },
  { keys: ['danau kerinci', 'bukit kayangan', 'gunung kerinci', 'jambi'], id: 'danau-kerinci', label: 'Danau Kerinci dan Bukit Kayangan' },
  { keys: ['palembang', 'sungai musi', 'jembatan ampera', 'sumatera selatan'], id: 'palembang-musi', label: 'Palembang dan Sungai Musi' },
  { keys: ['pantai panjang', 'bengkulu'], id: 'pantai-panjang-bengkulu', label: 'Pantai Panjang Bengkulu' },
  { keys: ['way kambas', 'gajah sumatera', 'lampung'], id: 'way-kambas', label: 'Way Kambas dan Gajah Sumatera' },
  { keys: ['bintan', 'penyengat', 'tanjung pinang', 'kepulauan riau', 'batam'], id: 'bintan-penyengat', label: 'Bintan dan Pulau Penyengat' },
  { keys: ['kota tua', 'fatahillah', 'jakarta', 'sunda kelapa'], id: 'kota-tua-jakarta', label: 'Kota Tua Jakarta' },
  { keys: ['kawah putih', 'ciwidey', 'bandung', 'jawa barat'], id: 'kawah-putih', label: 'Kawah Putih Ciwidey' },
  { keys: ['ujung kulon', 'panaitan', 'pulau peucang', 'banten'], id: 'ujung-kulon', label: 'Ujung Kulon dan Panaitan' },
  { keys: ['pontianak', 'tugu khatulistiwa', 'kalimantan barat'], id: 'pontianak-khatulistiwa', label: 'Pontianak dan Tugu Khatulistiwa' },
  { keys: ['tanjung puting', 'orangutan', 'klotok', 'kalimantan tengah'], id: 'tanjung-puting', label: 'Tanjung Puting dan Orangutan' },
  { keys: ['banjarmasin', 'pasar terapung', 'jukung', 'kalimantan selatan'], id: 'banjarmasin-pasar-terapung', label: 'Banjarmasin dan Pasar Terapung' },
  { keys: ['derawan', 'maratua', 'berau', 'kalimantan timur'], id: 'derawan', label: 'Derawan dan Maratua' },
  { keys: ['kayan mentarang', 'malinau', 'kalimantan utara'], id: 'kayan-mentarang', label: 'Kayan Mentarang' },
  { keys: ['bunaken', 'manado', 'sulawesi utara'], id: 'bunaken', label: 'Bunaken dan Manado' },
  { keys: ['danau poso', 'poso', 'sulawesi tengah'], id: 'danau-poso', label: 'Danau Poso' },
  { keys: ['toraja', 'rantepao', 'tongkonan', 'sulawesi selatan'], id: 'toraja', label: 'Toraja dan Rantepao' },
  { keys: ['danau limboto', 'gorontalo'], id: 'danau-limboto', label: 'Danau Limboto' },
  { keys: ['mamuju', 'rumah adat mandar', 'sulawesi barat'], id: 'mamuju-mandar', label: 'Mamuju dan Rumah Adat Mandar' },
  { keys: ['banda neira', 'bandaneira', 'pulau banda', 'maluku'], id: 'banda-neira', label: 'Banda Neira' },
  { keys: ['ternate', 'gamlamo', 'maluku utara'], id: 'ternate', label: 'Ternate dan Gamlamo' },
  { keys: ['manokwari', 'teluk cenderawasih', 'papua barat'], id: 'manokwari', label: 'Manokwari dan Teluk Cenderawasih' },
  { keys: ['jayapura', 'danau sentani', 'sentani', 'papua'], id: 'danau-sentani', label: 'Jayapura dan Danau Sentani' },
  { keys: ['wasur', 'merauke', 'papua selatan'], id: 'wasur-merauke', label: 'Merauke dan Wasur' },
  { keys: ['wamena', 'lembah baliem', 'jayawijaya', 'papua pegunungan'], id: 'wamena-baliem', label: 'Wamena dan Lembah Baliem' },
  { keys: ['puncak jaya', 'carstensz', 'papua tengah'], id: 'puncak-jaya', label: 'Puncak Jaya dan Carstensz' },
]

const CITY_ALIASES = {
  jkt: 'Jakarta',
  bdg: 'Bandung',
  sby: 'Surabaya',
  smg: 'Semarang',
  jogja: 'Yogyakarta',
  yogya: 'Yogyakarta',
  dps: 'Denpasar',
  solo: 'Surakarta',
}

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

const INDONESIAN_NUMBERS = {
  satu: 1,
  seorang: 1,
  dua: 2,
  berdua: 2,
  tiga: 3,
  bertiga: 3,
  empat: 4,
  berempat: 4,
  lima: 5,
  berlima: 5,
  enam: 6,
  berenam: 6,
  tujuh: 7,
  bertujuh: 7,
  delapan: 8,
  berdelapan: 8,
  sembilan: 9,
  sepuluh: 10,
}

const NON_PLACE_STOPWORDS = new Set([
  'mana', 'sana', 'sini', 'situ', 'luar', 'kota', 'pulau', 'pantai', 'gunung', 'alam', 'tempat',
  'wisata', 'liburan', 'rencana', 'traveling', 'travelling', 'budget', 'anggaran', 'dana', 'biaya',
  'hemat', 'santai', 'keluarga', 'pasangan', 'teman', 'temen', 'sendiri', 'rombongan', 'hari', 'minggu',
  'orang', 'rp', 'idr', 'hotel', 'villa', 'vila', 'destinasi', 'suatu', 'indonesia', 'total', 'semua',
  'bebas', 'terserah', 'bingung', 'belum', 'tau', 'tahu', 'aja', 'dong', 'nih', 'ya', 'yah', 'oke', 'siap',
  'pesawat', 'kereta', 'kapal', 'sewa', 'mobil', 'motor', 'kuliner', 'budaya', 'bahari',
  'juta', 'jt', 'jutaan', 'miliar', 'milyar', 'ribu', 'rb', 'ribuan', 'cukup', 'kurang', 'lebih', 'pas',
  'ga', 'gak', 'ngga', 'nggak', 'enggak', 'tdk', 'tidak', 'bukan', 'bisa', 'boleh', 'mungkin', 'kira',
  'kalau', 'kalo', 'misal', 'misalnya', 'berapa', 'gimana', 'bagaimana', 'kenapa', 'kapan', 'siapa',
  'apa', 'apakah', 'kah', 'uang', 'duit', 'modal', 'ongkos', 'harga', 'tarif', 'tiket', 'mahal', 'murah',
  'per', 'tiap', 'setiap', 'buat', 'untuk', 'sama', 'bareng', 'dengan', 'tanpa', 'awal', 'akhir',
  'mulai', 'sampai', 'hingga', 'pagi', 'siang', 'sore', 'malam', 'subuh', 'kemarin', 'besok', 'lusa',
  'nanti', 'sekarang', 'tadi', 'tanggal', 'bulan', 'tahun', 'rumah', 'kantor', 'kos', 'kampus',
  'pilihin', 'pilih', 'rekomendasi', 'carikan', 'cari', 'saran', 'usulan', 'berdua', 'bertiga', 'berempat',
  'berlima', 'seorang', 'satu', 'dua', 'tiga', 'empat', 'lima', 'aku', 'saya', 'kami', 'kita', 'kamu',
  'kalian', 'mereka', 'dia', 'nya', 'yg', 'yang', 'itu', 'ini', 'ingin', 'mau', 'pengen', 'hendak',
  'butuh', 'perlu', 'suka', 'senang', 'jalan', 'pergi', 'berangkat', 'pulang', 'balik', 'sih', 'deh',
  'tuh', 'yuk', 'kuy', 'dari', 'ke', 'menuju', 'asal', 'harian', 'totalan', 'keseluruhan', 'standar',
])

const PLACE_PREFIX_NOISE_REGEX =
  /^(?:dari|berangkat|asal|mulai|kota|kabupaten|kab\.?|provinsi|daerah|wilayah|area|sekitar(?:an)?)\s+/i

const HALLUCINATED_PLACE_WORD_REGEX =
  /\b(?:juta|jt|jutaan|miliar|milyar|ribu|rb|ribuan|rp|idr|cukup|kurang|budget|anggaran|modal|duit|uang|ongkos|harga|tarif|mahal|murah|berapa|gimana|bagaimana|kenapa|kapan|siapa|apakah|ga|gak|ngga|nggak|enggak|tdk|tidak|bukan|belum|tau|tahu|pilihin|terserah|bebas|bingung|mana|situ|sini|sana|rumah|kantor|pagi|siang|sore|malam|kemarin|besok|lusa)\b/i

export function isPlausiblePlaceValue(rawValue) {
  const str = String(rawValue || '').trim()
  if (!str || str.length < 2) return false
  if (matchKnownCity(str)) return true
  if (/[\d?!]/.test(str)) return false
  if (HALLUCINATED_PLACE_WORD_REGEX.test(str)) return false
  const cleaned = str
    .replace(PLACE_PREFIX_NOISE_REGEX, '')
    .replace(/[&,/().-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  if (!cleaned || cleaned.length < 2) return false
  const words = cleaned.split(' ').filter(Boolean)
  if (words.length === 0 || words.length > 5) return false
  const meaningful = words.filter((w) => !['kota', 'kab', 'kabupaten', 'pulau', 'kepulauan', 'selatan', 'utara', 'barat', 'timur', 'tengah', 'raya', 'dki', 'di'].includes(w))
  if (meaningful.length === 0) return false
  if (meaningful.every((w) => NON_PLACE_STOPWORDS.has(w))) return false
  if (meaningful.some((w) => /^(?:juta|jt|ribu|rb|cukup|ga|gak|ngga|nggak|enggak|budget|berapa|gimana|uang|duit|modal|hari|orang|pax|mau|pengen|ingin)$/.test(w))) {
    return false
  }
  return true
}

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
  if (CITY_ALIASES[clean]) return CITY_ALIASES[clean]
  for (const city of KNOWN_CITIES) {
    if (clean === city.toLowerCase() || containsWholePhrase(clean, city.toLowerCase())) {
      return city
    }
  }
  return ''
}

function containsWholePhrase(haystack, phrase) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, 'iu').test(haystack)
}

function parseIndonesianNumberToken(token) {
  if (!token) return null
  const lower = String(token).trim().toLowerCase()
  if (/^\d+$/.test(lower)) return parseInt(lower, 10)
  return INDONESIAN_NUMBERS[lower] ?? null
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
  const originStopLookahead =
    '(?=\\s+(?:ke|menuju|di|ingin|mau|pengen|hendak|jalan|wisata|liburan|trip|explore|keliling|sekitar|selama|untuk|bersama|bareng|dengan|budget|anggaran|dana|biaya|modal|naik|pakai|pake|menggunakan|suka|aja|sih|ya|juta|jt|jutaan|ribu|rb|cukup|kurang|gimana|berapa|ga|gak|nggak|kalo|kalau|\\d)|[,.;!?]|$)'
  const textWithoutOrigin = text.replace(
    new RegExp(`(?:berangkat\\s+dari|start\\s+from|start\\s+dari|asal\\s+dari|mulai\\s+dari|dari|asal)\\s+[a-z\\s.]+?${originStopLookahead}`, 'gi'),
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
      /(?:ke|menuju|tujuan|(?:wisata|liburan|trip|explore|jalan[- ]?jalan|berlibur|keliling)\s+(?:ke|di|sekitar(?:an)?|area|daerah|wilayah|keliling)?)\s+(?:(?:sekitar(?:an)?|area|daerah|wilayah|kabupaten|kota)\s+)?([a-z][a-z\s]{2,32}?)(?=\s+(?:selama|untuk|bersama|bareng|dengan|budget|anggaran|dana|biaya|modal|naik|pakai|pake|menggunakan|suka|yang|juta|jt|cukup|ga|gak|nggak|\d)|[,.;!?]|$)/i,
    )
    if (destPhraseMatch) {
      const candidateRaw = destPhraseMatch[1].trim()
      const cleanDest = cleanShortPlaceCandidate(candidateRaw)
      if (cleanDest) {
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

  // 2. KOTA KEBERANGKATAN (ORIGIN) — hanya dianggap known bila user eksplisit menulis kota asal yang valid
  const originFromMatch = text.match(
    new RegExp(`(?:berangkat\\s+dari|start\\s+from|start\\s+dari|asal\\s+dari|mulai\\s+dari|dari|asal)\\s+([a-zA-Z\\s.]{2,36}?)${originStopLookahead}`, 'i'),
  )
  if (originFromMatch) {
    const candidate = originFromMatch[1].trim()
    const matched = matchKnownCity(candidate) || cleanShortPlaceCandidate(candidate)
    if (matched) {
      result.origin = { status: 'known', value: matched }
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
  const dayDigitMatch = text.match(/(\d+)\s*(?:hari|day|hr|h\d+m)/i)
  const dayWordMatch = text.match(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*(?:hari|day)\b/i)
  if (dayDigitMatch) {
    const days = parseInt(dayDigitMatch[1], 10)
    if (!isNaN(days) && days >= 1 && days <= 30) {
      result.duration = { status: 'known', value: days }
    }
  } else if (dayWordMatch) {
    const days = parseIndonesianNumberToken(dayWordMatch[1])
    if (days && days >= 1 && days <= 30) {
      result.duration = { status: 'known', value: days }
    }
  } else if (text.includes('seminggu') || text.includes('1 minggu') || text.includes('semingguan')) {
    result.duration = { status: 'known', value: 7 }
  } else if (text.includes('one day trip') || text.includes('sehari') || text.includes('1 hari')) {
    result.duration = { status: 'known', value: 1 }
  } else if (text.includes('akhir pekan') || text.includes('weekend')) {
    result.duration = { status: 'known', value: 3 }
  }

  // 4. REKAN PERJALANAN (TRAVEL COMPANIONS) & JUMLAH ORANG (TRAVELLERS)
  const wordPaxMatch = text.match(/\b(berdua|bertiga|berempat|berlima|berenam|bertujuh|berdelapan)\b/i)
  const wordCountPaxMatch = text.match(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*(?:orang|anggota|peserta|pax|org)\b/i)
  const digitPaxMatch = text.match(/(\d+)\s*(?:orang|anggota|peserta|teman|temen|pax|org)/i)
  const parsedPax = digitPaxMatch
    ? parseInt(digitPaxMatch[1], 10)
    : wordCountPaxMatch
      ? parseIndonesianNumberToken(wordCountPaxMatch[1])
      : wordPaxMatch
        ? parseIndonesianNumberToken(wordPaxMatch[1])
        : null

  if (text.includes('sendiri') || text.includes('solo') || text.includes('sendirian')) {
    result.travelGroup = { status: 'known', value: 'sendiri' }
    result.travellers = { status: 'known', value: 1 }
  } else if (
    text.includes('pasangan') ||
    text.includes('suami') ||
    text.includes('istri') ||
    text.includes('pacar') ||
    text.includes('honeymoon') ||
    text.includes('bulan madu') ||
    (text.includes('berdua') && !text.includes('teman') && !text.includes('temen') && !text.includes('keluarga'))
  ) {
    result.travelGroup = { status: 'known', value: 'pasangan' }
    result.travellers = { status: 'known', value: 2 }
  } else if (text.includes('keluarga') || text.includes('family') || text.includes('anak') || text.includes('ortu')) {
    result.travelGroup = { status: 'known', value: 'keluarga' }
    if (parsedPax && parsedPax >= 1 && parsedPax <= 100) {
      result.travellers = { status: 'known', value: parsedPax }
    }
  } else if (text.includes('teman') || text.includes('temen') || text.includes('kawan') || text.includes('sahabat') || text.includes('bareng')) {
    result.travelGroup = { status: 'known', value: 'teman' }
    if (parsedPax && parsedPax >= 1 && parsedPax <= 100) {
      result.travellers = { status: 'known', value: parsedPax }
    }
  } else if (text.includes('rombongan') || text.includes('kantor') || text.includes('grup')) {
    result.travelGroup = { status: 'known', value: 'rombongan' }
    if (parsedPax && parsedPax >= 1 && parsedPax <= 100) {
      result.travellers = { status: 'known', value: parsedPax }
    }
  } else if (parsedPax && parsedPax >= 1 && parsedPax <= 100) {
    result.travellers = { status: 'known', value: parsedPax }
    if (parsedPax === 1) result.travelGroup = { status: 'known', value: 'sendiri' }
    else if (parsedPax === 2) result.travelGroup = { status: 'known', value: 'pasangan' }
  }

  // 5. ANGGARAN (BUDGET) — parse juta/ribu/bertitik maupun angka polos setelah rp/budget/anggaran
  const budgetJutaMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:jt|juta|jutaan|million)/i)
  const budgetRibuMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:rb|ribu|ribuan|k\b)/i)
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
    const hasPerPerson = /(?:per\s*orang|perorang|\/orang|per\s*pax|\/pax|tiap\s*orang|masing-masing|per\s*kepala)/i.test(text)
    const hasPerDay = /(?:per\s*hari|\/hari|tiap\s*hari)/i.test(text)
    const hasTotal = /(?:total|semuanya|keseluruhan|seluruh\s*perjalanan|gabungan|buat\s*semua|untuk\s*semua|(?:buat|untuk)\s*(?:berdua|bertiga|berempat|berlima|sekeluarga|\d+\s*orang))/i.test(text)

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
  if (text.includes('alam') || text.includes('satwa') || text.includes('hutan') || text.includes('danau') || text.includes('sawah') || text.includes('healing') || text.includes('curug') || text.includes('air terjun')) {
    interestList.push('alam')
  }
  if (text.includes('gunung') || text.includes('mendaki') || text.includes('kawah') || text.includes('trekking') || text.includes('hiking') || text.includes('pendakian')) {
    interestList.push('gunung')
  }
  if (text.includes('budaya') || text.includes('candi') || text.includes('sejarah') || text.includes('tradisi') || text.includes('pura') || text.includes('adat') || text.includes('museum') || text.includes('heritage')) {
    interestList.push('budaya')
  }
  if (text.includes('kuliner') || text.includes('makan') || text.includes('kopi') || text.includes('kafe') || text.includes('cafe') || text.includes('jajanan') || text.includes('warung') || text.includes('jajan')) {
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

  // 8. TRANSPORTASI (selaras dengan transportModes catalog: pesawat, kereta, kapal, sewa, pribadi)
  if (
    text.includes('kendaraan pribadi') ||
    text.includes('mobil pribadi') ||
    text.includes('motor pribadi') ||
    text.includes('kendaraan sendiri') ||
    text.includes('mobil sendiri') ||
    text.includes('motor sendiri') ||
    /\b(?:bawa|pakai|pake|menggunakan)\s+(?:kendaraan|mobil|motor)\s+(?:pribadi|sendiri)\b/.test(text) ||
    /\bbawa\s+(?:mobil|motor)\b/.test(text)
  ) {
    result.transport = { status: 'known', value: 'pribadi' }
  } else if (text.includes('kereta') || text.includes('kai') || text.includes('whoosh')) {
    result.transport = { status: 'known', value: 'kereta' }
  } else if (text.includes('kapal') || text.includes('feri') || text.includes('ferry') || text.includes('pinisi') || text.includes('perahu') || text.includes('pelni')) {
    result.transport = { status: 'known', value: 'kapal' }
  } else if (text.includes('mobil') || text.includes('rental') || text.includes('sewa') || text.includes('roadtrip') || text.includes('road trip') || text.includes('motor') || containsWholePhrase(text, 'bus') || containsWholePhrase(text, 'travel')) {
    result.transport = { status: 'known', value: 'sewa' }
  } else if (text.includes('pesawat') || text.includes('terbang') || text.includes('flight')) {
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

const VALID_TRANSPORT_SET = new Set(['pesawat', 'kereta', 'kapal', 'sewa', 'pribadi'])

export function evaluateFormCriteria(prefs = {}) {
  const destReady = prefs.destination?.status === 'known'
  const destLabel = destReady
    ? destinationById[prefs.destination?.destinationId || prefs.destination?.value]?.name
      || prefs.destination?.destinationText
      || prefs.destination?.label
      || 'Rekomendasi AI'
    : 'Belum ditentukan'

  const originReady = prefs.origin?.status === 'known' && Boolean(prefs.origin?.value?.trim())
  const durationReady = prefs.duration?.status === 'known' && Number(prefs.duration?.value) >= 1 && Number(prefs.duration?.value) <= 30
  const budgetAmount = Number(prefs.budget?.value)
  const budgetReady = prefs.budget?.status === 'known' && Number.isFinite(budgetAmount) && budgetAmount > 0 && prefs.budget?.basis && prefs.budget.basis !== 'unknown'
  const travellersCount = Number(prefs.travellers?.value)
  const companionsReady = prefs.travellers?.status === 'known' && Number.isFinite(travellersCount) && travellersCount >= 1
  const interestsReady = prefs.interests?.status === 'known' && Array.isArray(prefs.interests?.value) && prefs.interests.value.length > 0
  const transportReady = prefs.transport?.status === 'known' && VALID_TRANSPORT_SET.has(prefs.transport?.value)

  const criteria = [
    { id: 'destination', label: 'Tujuan', done: destReady, valueText: destLabel },
    { id: 'origin', label: 'Kota Asal', done: originReady, valueText: originReady ? prefs.origin.value.trim() : 'Belum ada' },
    { id: 'duration', label: 'Durasi', done: durationReady, valueText: durationReady ? `${prefs.duration.value} hari` : 'Belum ada' },
    {
      id: 'budget',
      label: 'Anggaran',
      done: budgetReady,
      valueText: Number.isFinite(budgetAmount) && budgetAmount > 0
        ? `${formatRupiah(budgetAmount)}${prefs.budget?.basis === 'per_person' ? ' / org' : prefs.budget?.basis === 'unknown' ? ' (belum jelas total/per org)' : ' (total)'}`
        : 'Belum ada',
    },
    {
      id: 'companions',
      label: 'Peserta',
      done: companionsReady,
      valueText: companionsReady
        ? `${travellersCount} org${prefs.travelGroup?.value ? ` (${prefs.travelGroup.value})` : ''}`
        : prefs.travelGroup?.status === 'known'
          ? `${prefs.travelGroup.value} (? orang)`
          : 'Belum ada',
    },
    {
      id: 'interests',
      label: 'Minat',
      done: interestsReady,
      valueText: interestsReady
        ? prefs.interests.value.map((id) => interestOptions.find((o) => o.id === id)?.label || id).join(', ')
        : 'Belum ada',
    },
    {
      id: 'transport',
      label: 'Transportasi',
      done: transportReady,
      valueText: transportReady
        ? transportModes.find((m) => m.id === prefs.transport.value)?.label || prefs.transport.value
        : 'Belum ada',
    },
  ]

  const missingFields = criteria.filter((c) => !c.done).map((c) => c.id)
  return {
    isComplete: missingFields.length === 0,
    completedCount: criteria.length - missingFields.length,
    totalRequired: criteria.length,
    missingFields,
    criteria,
  }
}

function cleanShortPlaceCandidate(rawText) {
  const raw = String(rawText || '').trim()
  if (!raw || /[\d?!]/.test(raw) || HALLUCINATED_PLACE_WORD_REGEX.test(raw)) return ''
  const cleaned = raw
    .toLowerCase()
    .replace(/\b(dari|berangkat|asal|kota|di|ke|menuju|aja|saja|sih|dong|ya|yah|nih|kok|deh|saya|aku|kami|kita|mau|rencananya|rencana)\b/gi, ' ')
    .replace(/[^a-z\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned || cleaned.length < 2) return ''
  const matched = matchKnownCity(cleaned)
  if (matched) return matched
  const words = cleaned.split(' ').filter(Boolean)
  if (words.length === 0 || words.length > 3) return ''
  if (words.some((w) => NON_PLACE_STOPWORDS.has(w))) return ''
  if (words.some((w) => w.length < 2)) return ''
  return toTitleCase(cleaned)
}

/**
 * Ekstraksi jawaban chat multi-turn dengan konteks pertanyaan terakhir AI (`askedFields`)
 * serta deteksi kriteria form yang belum valid.
 */
export function extractConversationalReply(replyText = '', currentPrefs = {}, askedFields = []) {
  const trimmed = String(replyText || '').trim()
  const lower = trimmed.toLowerCase()
  const base = extractPreferences(trimmed)
  const patch = {}
  const updatedFields = []
  const validationIssues = []
  const asked = new Set(askedFields || [])

  // Copy direct explicit extractions first
  if (base.destination.status === 'known') {
    patch.destination = base.destination
    updatedFields.push('destination')
  }
  if (base.origin.status === 'known') {
    patch.origin = base.origin
    updatedFields.push('origin')
  }
  if (base.duration.status === 'known') {
    patch.duration = base.duration
    updatedFields.push('duration')
  }
  if (base.travelGroup.status === 'known') {
    patch.travelGroup = base.travelGroup
    updatedFields.push('companions')
  }
  if (base.travellers.status === 'known') {
    patch.travellers = base.travellers
    if (!updatedFields.includes('companions')) updatedFields.push('companions')
  }
  if (base.interests.status === 'known' && base.interests.value?.length) {
    patch.interests = base.interests
    updatedFields.push('interests')
  }
  if (base.travelStyle.status === 'known') {
    patch.travelStyle = base.travelStyle
  }
  if (base.transport.status === 'known') {
    patch.transport = base.transport
    updatedFields.push('transport')
  }
  if (base.accommodation.status === 'known') {
    patch.accommodation = base.accommodation
  }

  // Handle budget amount and basis updates cleanly across turns
  const hasPerPersonPhrase = /(?:per\s*orang|perorang|\/orang|per\s*pax|\/pax|tiap\s*orang|masing-masing|per\s*kepala)/i.test(lower)
  const hasPerDayPhrase = /(?:per\s*hari|\/hari|tiap\s*hari)/i.test(lower)
  const hasTotalPhrase = /(?:total|semuanya|semua|keseluruhan|gabungan|buat\s*semua|untuk\s*semua)/i.test(lower)

  if (base.budget.status === 'known' && base.budget.value > 0) {
    let resolvedBasis = base.budget.basis
    const effectivePax = patch.travellers?.value || currentPrefs.travellers?.value
    if (resolvedBasis === 'unknown' && effectivePax === 1) resolvedBasis = 'total'
    patch.budget = { status: 'known', value: base.budget.value, basis: resolvedBasis }
    updatedFields.push('budget')
  } else if ((asked.has('budget') || currentPrefs.budget?.status === 'known') && (hasPerPersonPhrase || hasPerDayPhrase || hasTotalPhrase)) {
    const existingVal = currentPrefs.budget?.value
    if (existingVal > 0) {
      const nextBasis = hasPerPersonPhrase && hasPerDayPhrase
        ? 'per_person_per_day'
        : hasPerPersonPhrase
          ? 'per_person'
          : hasPerDayPhrase
            ? 'per_day'
            : 'total'
      patch.budget = { status: 'known', value: existingVal, basis: nextBasis }
      updatedFields.push('budget')
    }
  }

  // Contextual short-answer parsing & explicit open-destination phrasing
  if (!patch.destination && /(?:destinasi(?:nya)?\s*(?:pilihin|terserah|bebas|rekomendasi|carikan)|pilihin\s*(?:destinasi|tujuan|ai)|carikan\s*rekomendasi)/i.test(lower)) {
    patch.destination = {
      status: 'known',
      value: null,
      destinationId: null,
      destinationText: '',
      label: 'Rekomendasi AI',
    }
    updatedFields.push('destination')
  }

  const isQuestionOrBudgetReply =
    /\?|\d|\b(?:juta|jt|jutaan|ribu|rb|ribuan|rp|idr|cukup|kurang|budget|anggaran|modal|duit|uang|ga|gak|ngga|nggak|enggak|berapa|gimana|bagaimana|kapan|mungkin|hari|orang|pax)\b/i.test(lower)
  const hasOtherExplicitField = Boolean(
    patch.budget ||
    patch.duration ||
    patch.transport ||
    patch.travelGroup ||
    patch.travellers ||
    patch.interests?.length ||
    validationIssues.length,
  )

  if (asked.has('destination') && !patch.destination) {
    if (/(?:pilihin|rekomendasi|carikan|terserah|bebas|belum\s*(?:tau|tahu|ada|menentukan)|kamu\s*aja|apa\s*aja|open)/i.test(lower)) {
      patch.destination = {
        status: 'known',
        value: null,
        destinationId: null,
        destinationText: '',
        label: 'Rekomendasi AI',
      }
      updatedFields.push('destination')
    } else {
      const destCity = matchKnownCity(lower) || (!isQuestionOrBudgetReply && !hasOtherExplicitField ? cleanShortPlaceCandidate(trimmed) : '')
      if (destCity && !asked.has('origin')) {
        patch.destination = {
          status: 'known',
          value: 'custom',
          destinationId: '',
          destinationText: destCity,
          label: destCity,
        }
        updatedFields.push('destination')
      }
    }
  }

  if (asked.has('origin') && !patch.origin) {
    const matchedCity = matchKnownCity(lower) || (!isQuestionOrBudgetReply && !hasOtherExplicitField ? cleanShortPlaceCandidate(trimmed) : '')
    // Avoid hijacking a destination-only answer when user answered destination in the same sentence without "dari"
    if (matchedCity && (!patch.destination || patch.destination.label?.toLowerCase() !== matchedCity.toLowerCase())) {
      patch.origin = { status: 'known', value: matchedCity }
      updatedFields.push('origin')
    }
  }

  if (asked.has('duration') && !patch.duration) {
    const rawNumMatch = lower.match(/\b(\d+)\b/)
    const wordNumMatch = lower.match(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\b/)
    const rawNum = rawNumMatch ? parseInt(rawNumMatch[1], 10) : wordNumMatch ? parseIndonesianNumberToken(wordNumMatch[1]) : null
    if (rawNum !== null && !/juta|jt|ribu|rb|orang|pax/.test(lower)) {
      if (rawNum >= 1 && rawNum <= 30) {
        patch.duration = { status: 'known', value: rawNum }
        updatedFields.push('duration')
      } else {
        validationIssues.push({
          field: 'duration',
          message: `Durasi ${rawNum} hari belum bisa disusun nih — NusaTrip saat ini mendukung 1 sampai 30 hari. Mau berapa hari jadinya?`,
        })
      }
    }
  }

  // Check explicit out-of-range duration even outside asked.has('duration')
  const explicitDaysMatch = lower.match(/(\d+)\s*(?:hari|day|hr)\b/i)
  if (explicitDaysMatch && !patch.duration) {
    const rawDays = parseInt(explicitDaysMatch[1], 10)
    if (rawDays < 1 || rawDays > 30) {
      validationIssues.push({
        field: 'duration',
        message: `Wah, ${rawDays} hari di luar batas form (1–30 hari) nih! Kira-kira mau diset berapa hari ya?`,
      })
    }
  }
  if (/(\d+)\s*bulan/i.test(lower) && !patch.duration) {
    validationIssues.push({
      field: 'duration',
      message: 'Saat ini durasi rencana perjalanan maksimal 30 hari dulu ya. Mau diset berapa hari nih?',
    })
  }

  if (asked.has('companions') && !patch.travellers) {
    const bareNum = lower.match(/^\s*(\d+)\s*$/)
    const wordNum = lower.match(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|berdua|bertiga|berempat|berlima|berenam|bertujuh|berdelapan)\b/)
    const count = bareNum ? parseInt(bareNum[1], 10) : wordNum ? parseIndonesianNumberToken(wordNum[1]) : null
    if (count && count >= 1 && count <= 100) {
      patch.travellers = { status: 'known', value: count }
      if (!patch.travelGroup && currentPrefs.travelGroup?.status !== 'known') {
        patch.travelGroup = {
          status: 'known',
          value: count === 1 ? 'sendiri' : count === 2 ? 'pasangan' : 'teman',
        }
      }
      if (!updatedFields.includes('companions')) updatedFields.push('companions')
    } else if (patch.travelGroup && currentPrefs.travellers?.status !== 'known') {
      validationIssues.push({
        field: 'companions',
        message: `Oke siap bareng ${patch.travelGroup.value}! Totalnya berapa orang yang berangkat nih?`,
      })
    }
  }

  if (asked.has('interests') && !patch.interests) {
    if (/(?:apa\s*aja|bebas|terserah|semua|campur)/i.test(lower)) {
      patch.interests = { status: 'known', value: ['alam', 'kuliner', 'budaya'] }
      updatedFields.push('interests')
    }
  }

  if (asked.has('budget') && !patch.budget) {
    const smallBareNumber = lower.match(/^\s*(\d{1,4})\s*$/)
    if (smallBareNumber) {
      validationIssues.push({
        field: 'budget',
        message: `Angka ${smallBareNumber[1]} itu maksudnya Rp ${smallBareNumber[1]} juta atau berapa ya? Tulis lengkap misalnya "3 juta total" ya!`,
      })
    } else if (/(?:murah|hemat|irit|terjangkau|bebas|terserah|fleksibel|unlimited)/i.test(lower) && currentPrefs.budget?.status !== 'known') {
      validationIssues.push({
        field: 'budget',
        message: 'Bisa banget kita atur biar hemat! Cuma form butuh satu angka patokan dulu — kira-kira maksimal berapa nih (misal Rp 2 juta total atau Rp 1 juta per orang)?',
      })
    }
  }

  // Check if budget amount is known now (either newly or previously) but basis is still unknown
  const nextBudget = patch.budget || currentPrefs.budget
  const nextPax = patch.travellers?.value || currentPrefs.travellers?.value
  if (nextBudget?.status === 'known' && nextBudget.basis === 'unknown') {
    if (nextPax === 1) {
      patch.budget = { ...nextBudget, basis: 'total' }
    } else {
      validationIssues.push({
        field: 'budget',
        message: `Budget ${formatRupiah(nextBudget.value)} itu buat total semua orang atau per orang nih?`,
      })
    }
  }

  if (asked.has('transport') && !patch.transport) {
    if (/\bpribadi\b/i.test(lower)) {
      patch.transport = { status: 'known', value: 'pribadi' }
      updatedFields.push('transport')
    } else if (/(?:jalan\s*kaki|sepeda|ojek|bajaj|becak)/i.test(lower)) {
      validationIssues.push({
        field: 'transport',
        message: 'Moda utama yang tersedia di sistem adalah Pesawat, Kereta & darat, Sewa kendaraan, Kendaraan pribadi, atau Kapal. Mau pakai yang mana nih?',
      })
    }
  }

  return {
    patch,
    updatedFields: Array.from(new Set(updatedFields)),
    validationIssues,
  }
}

function buildQuickRepliesForFields(missingFields, prefs, destObj) {
  const primary = missingFields[0]
  if (!primary) return []

  if (primary === 'destination') {
    return [
      { value: 'open', label: 'Pilihin AI aja', replyText: 'Belum menentukan, pilihin AI aja yang paling cocok' },
      { value: 'ubud-sawah', label: 'Bali (Ubud)', replyText: 'Ke Ubud Bali' },
      { value: 'prambanan', label: 'Yogyakarta', replyText: 'Ke Yogyakarta' },
      { value: 'labuan-bajo', label: 'Labuan Bajo', replyText: 'Ke Labuan Bajo' },
      { value: 'Bandung', label: 'Bandung', replyText: 'Ke Bandung' },
    ]
  }
  if (primary === 'origin') {
    return ['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta', 'Semarang', 'Medan'].map((city) => ({
      value: city,
      label: city,
      replyText: `Berangkat dari ${city}`,
    }))
  }
  if (primary === 'duration') {
    return [
      { value: '1', label: '1 Hari (PP)', replyText: '1 hari aja' },
      { value: '3', label: '3 Hari', replyText: '3 hari' },
      { value: '4', label: '4 Hari', replyText: '4 hari' },
      { value: '7', label: '1 Minggu', replyText: '7 hari' },
    ]
  }
  if (primary === 'budget') {
    if (prefs.budget?.status === 'known' && prefs.budget?.basis === 'unknown') {
      return [
        { value: 'total', label: 'Total semua', replyText: 'Total untuk semua orang' },
        { value: 'per_person', label: 'Per orang', replyText: 'Per orang ya' },
      ]
    }
    return [
      { value: '2000000', label: 'Rp 2 Juta total', replyText: 'Budget sekitar Rp 2 juta total' },
      { value: '5000000', label: 'Rp 5 Juta total', replyText: 'Budget sekitar Rp 5 juta total' },
      { value: '10000000', label: 'Rp 10 Juta total', replyText: 'Budget sekitar Rp 10 juta total' },
    ]
  }
  if (primary === 'companions') {
    if (prefs.travelGroup?.status === 'known' && prefs.travellers?.status !== 'known') {
      return [
        { value: '2', label: '2 Orang', replyText: 'Berdua (2 orang)' },
        { value: '3', label: '3 Orang', replyText: '3 orang' },
        { value: '4', label: '4 Orang', replyText: '4 orang' },
        { value: '6', label: '6 Orang', replyText: '6 orang' },
      ]
    }
    return [
      { value: 'sendiri', label: 'Sendiri (1 org)', replyText: 'Sendiri aja 1 orang' },
      { value: 'pasangan', label: 'Berdua pasangan', replyText: 'Berdua sama pasangan' },
      { value: 'teman', label: 'Bareng 3 teman', replyText: 'Bareng teman 3 orang' },
      { value: 'keluarga', label: 'Keluarga 4 orang', replyText: 'Sama keluarga 4 orang' },
    ]
  }
  if (primary === 'interests') {
    return [
      { value: 'pantai,kuliner', label: 'Pantai & Kuliner', replyText: 'Suka pantai dan kuliner' },
      { value: 'alam,gunung', label: 'Alam & Gunung', replyText: 'Suka alam dan gunung' },
      { value: 'budaya,kuliner', label: 'Budaya & Kuliner', replyText: 'Suka budaya dan kuliner' },
      { value: 'bahari,pantai', label: 'Bahari & Snorkeling', replyText: 'Suka bahari dan pantai' },
    ]
  }
  if (primary === 'transport') {
    const destProvince = destObj?.province || ''
    const javaSet = new Set(['DKI Jakarta', 'Jawa Barat', 'Jawa Tengah', 'Jawa Timur'])
    const list = transportModes.filter((m) => !(m.id === 'kereta' && destProvince && !javaSet.has(destProvince)))
    return list.map((mode) => ({
      value: mode.id,
      label: mode.label,
      replyText: mode.id === 'pribadi' ? 'Pakai kendaraan pribadi' : `Naik ${mode.label.toLowerCase()}`,
    }))
  }
  return []
}

function casualQuestionForField(field, prefs) {
  const destName = prefs.destination?.label || destinationById[prefs.destination?.value]?.name || ''
  if (field === 'destination') {
    return 'kamu udah ada tujuan destinasi belum (atau mau aku pilihin yang paling cocok)?'
  }
  if (field === 'origin') {
    return `rencananya mau berangkat dari kota mana nih${destName && destName !== 'Rekomendasi AI' ? ` menuju ${destName}` : ''}?`
  }
  if (field === 'duration') {
    return 'mau jalan berapa hari ya?'
  }
  if (field === 'budget') {
    if (prefs.budget?.status === 'known' && prefs.budget?.basis === 'unknown') {
      return `budget ${formatRupiah(prefs.budget.value)} itu buat total semua atau per orang ya?`
    }
    return 'kira-kira patokan budgetnya berapa (dan itu total atau per orang)?'
  }
  if (field === 'companions') {
    if (prefs.travelGroup?.status === 'known' && prefs.travellers?.status !== 'known') {
      return `total yang ikut bareng ${prefs.travelGroup.value} ada berapa orang nih?`
    }
    return 'mau pergi sendiri, berdua pasangan, bareng teman, atau sama keluarga (berapa orang)?'
  }
  if (field === 'interests') {
    return 'paling pengen nikmatin suasana apa aja nih (misal pantai, gunung, alam, bahari, budaya, atau kuliner)?'
  }
  if (field === 'transport') {
    return 'rencananya mau pakai transportasi apa (pesawat, kereta, kapal, sewa kendaraan, atau kendaraan pribadi)?'
  }
  return ''
}

const FIELD_ACK_LABELS = {
  destination: (p) => `tujuan ${p.destination?.label || 'rekomendasi AI'}`,
  origin: (p) => `berangkat dari ${p.origin?.value}`,
  duration: (p) => `durasi ${p.duration?.value} hari`,
  budget: (p) => `budget ${formatRupiah(p.budget?.value)}${p.budget?.basis === 'per_person' ? '/orang' : p.budget?.basis === 'total' ? ' total' : ''}`,
  companions: (p) => {
    const pax = p.travellers?.value
    const grp = p.travelGroup?.value
    if (pax && grp) return `${pax} orang (${grp})`
    if (pax) return `${pax} orang`
    if (grp) return grp === 'sendiri' ? 'pergi sendiri' : `bareng ${grp}`
    return ''
  },
  interests: (p) => `minat ${p.interests?.value?.join(', ')}`,
  transport: (p) =>
    p.transport?.value === 'pribadi'
      ? 'pakai kendaraan pribadi'
      : `naik ${transportModes.find((m) => m.id === p.transport?.value)?.label?.toLowerCase() || p.transport?.value}`,
}

function aiReasksCompletedField(message = '', criteria = []) {
  const lower = String(message || '').toLowerCase()
  if (!lower.includes('?')) return false
  const doneSet = new Set(criteria.filter((c) => c.done).map((c) => c.id))
  if (doneSet.has('destination') && /(?:tujuan|destinasi).{0,25}(?:mana|belum|apa)|mau\s+(?:liburan|jalan|pergi)\s+ke\s+mana/.test(lower)) return true
  if (doneSet.has('origin') && /(?:berangkat|asal).{0,20}mana/.test(lower)) return true
  if (doneSet.has('duration') && /(?:berapa\s+hari|berapa\s+lama|durasi.{0,15}(?:berapa|mana))/.test(lower)) return true
  if (doneSet.has('budget') && /(?:budget|anggaran|dana|biaya).{0,25}(?:berapa|belum|total\s+atau\s+per)/.test(lower)) return true
  if (doneSet.has('companions') && /(?:pergi|berangkat).{0,15}(?:sama|bareng)\s+siapa|ada\s+berapa\s+orang/.test(lower)) return true
  if (doneSet.has('interests') && /(?:minat|suasana).{0,25}(?:apa|mana)/.test(lower)) return true
  if (doneSet.has('transport') && /(?:pakai|naik|moda).{0,20}(?:transport|apa)/.test(lower)) return true
  return false
}

export function buildConversationalAssistantTurn({
  prefs,
  updatedFields = [],
  validationIssues = [],
  aiResult = null,
  isInitial = false,
}) {
  const criteriaStatus = evaluateFormCriteria(prefs)
  const destObj = destinationById[prefs.destination?.destinationId || prefs.destination?.value]
  const missing = criteriaStatus.missingFields
  const askedFields = missing.slice(0, 2)

  // Check if remote AI already produced a friendly assistantMessage covering any validation issues
  const aiAddressesIssues = !validationIssues.length
    || Boolean(aiResult?.validationNotes?.length)
    || (aiResult?.assistantMessage && validationIssues.every((issue) => {
      const msg = aiResult.assistantMessage.toLowerCase()
      if (issue.field === 'duration') return /hari|durasi|30/.test(msg)
      if (issue.field === 'budget') return /budget|anggaran|nominal|angka|total|per orang/.test(msg)
      if (issue.field === 'companions') return /berapa orang|jumlah|peserta/.test(msg)
      if (issue.field === 'transport') return /transport|pesawat|kereta|kapal|sewa|pribadi/.test(msg)
      return true
    }))

  const aiRepeatedSolvedQuestion = Boolean(
    aiResult?.assistantMessage && (
      (criteriaStatus.isComplete && /\?\s*$/.test(aiResult.assistantMessage.trim())) ||
      aiReasksCompletedField(aiResult.assistantMessage, criteriaStatus.criteria)
    ),
  )

  if (aiResult?.assistantMessage && aiAddressesIssues && !aiRepeatedSolvedQuestion) {
    const quickReplies = criteriaStatus.isComplete
      ? []
      : aiResult.quickReplies?.length
        ? aiResult.quickReplies.map((opt) => ({ ...opt, replyText: opt.label }))
        : buildQuickRepliesForFields(missing, prefs, destObj)
    return {
      text: aiResult.assistantMessage,
      askedFields,
      quickReplies,
      validationNotes: aiResult.validationNotes || validationIssues.map((v) => v.message),
      criteriaStatus,
    }
  }

  const parts = []

  if (isInitial) {
    const detected = criteriaStatus.criteria.filter((c) => c.done).map((c) => `${c.label}: ${c.valueText}`)
    if (detected.length > 0) {
      parts.push(`Oke siap! Aku udah tangkap beberapa detail dari ceritamu (${detected.join(', ')}).`)
    } else {
      parts.push('Halo! Ceritamu udah aku baca nih.')
    }
  } else if (updatedFields.length > 0) {
    const acks = updatedFields
      .map((f) => FIELD_ACK_LABELS[f]?.(prefs))
      .filter(Boolean)
    if (acks.length > 0) {
      parts.push(`Sip, udah kecatat ${acks.join(', ')}!`)
    }
  } else if (!validationIssues.length && !criteriaStatus.isComplete) {
    parts.push('Oke santai, aku catat dulu ya.')
  }

  if (validationIssues.length > 0) {
    parts.push(validationIssues[0].message)
    const remainingOther = missing.filter((f) => f !== validationIssues[0].field)
    if (remainingOther.length > 0) {
      parts.push(`Sekalian kasih tau juga ya: ${casualQuestionForField(remainingOther[0], prefs)}`)
    }
  } else if (criteriaStatus.isComplete) {
    parts.push('Mantap! Semua data yang dibutuhkan udah lengkap nih. Cek ringkasan di sebelah kanan ya — kalau udah cocok, klik "Susun timeline lengkap" di bawah, atau chat aja kalau ada yang mau diganti!')
  } else {
    const toAsk = missing.slice(0, 2)
    const qTexts = toAsk.map((f) => casualQuestionForField(f, prefs)).filter(Boolean)
    if (qTexts.length === 1) {
      parts.push(`Biar pas nyusun rencananya, ${qTexts[0]}`)
    } else if (qTexts.length === 2) {
      parts.push(`Tinggal lengkapi lagi nih: pertama, ${qTexts[0]} Terus ${qTexts[1]}`)
    }
  }

  return {
    text: parts.join(' '),
    askedFields,
    quickReplies: criteriaStatus.isComplete ? [] : buildQuickRepliesForFields(missing, prefs, destObj),
    validationNotes: validationIssues.map((v) => v.message),
    criteriaStatus,
  }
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
    subtitle: 'Pilih estimasi anggaran agar NusaTrip bisa merekomendasikan destinasi yang ramah kantong.',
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
    isRequired: true,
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
