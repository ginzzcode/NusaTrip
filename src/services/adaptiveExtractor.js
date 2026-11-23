import { travellerOrigins } from '../data/destinations.js'

/**
 * Pemetaan kata kunci destinasi ke ID destinasi internal NusaTrip.
 */
const DESTINATION_KEYWORDS = [
  { keys: ['bali', 'denpasar', 'ubud', 'kuta', 'seminyak', 'canggu'], id: 'ubud-sawah', label: 'Bali (Ubud & Sekitarnya)' },
  { keys: ['labuan bajo', 'komodo', 'flores', 'mangarai'], id: 'labuan-bajo', label: 'Labuan Bajo & Pulau Komodo' },
  { keys: ['raja ampat', 'wayag', 'misool', 'papua barat'], id: 'wayag', label: 'Raja Ampat' },
  { keys: ['bromo', 'gunung bromo', 'tengger', 'malang'], id: 'bromo', label: 'Gunung Bromo' },
  { keys: ['yogyakarta', 'jogja', 'malioboro', 'prambanan', 'sleman'], id: 'prambanan', label: 'Yogyakarta' },
  { keys: ['danau toba', 'toba', 'samosir', 'medan toba'], id: 'danau-toba', label: 'Danau Toba' },
  { keys: ['kawah ijen', 'ijen', 'banyuwangi'], id: 'ijen', label: 'Kawah Ijen' },
  { keys: ['nusa penida', 'penida', 'kelingking'], id: 'nusa-penida', label: 'Nusa Penida' },
  { keys: ['borobudur', 'magelang'], id: 'borobudur', label: 'Borobudur' },
  { keys: ['belitung', 'tanjung tinggi'], id: 'belitung', label: 'Belitung' },
  { keys: ['rinjani', 'lombok', 'gili'], id: 'rinjani', label: 'Lombok & Rinjani' },
]

/**
 * Rule-based NLP Extractor transparan untuk Adaptive Onboarding MVP.
 * Menghasilkan status Known, Inferred, atau Unknown untuk setiap parameter preferensi.
 */
export function extractPreferences(promptText = '') {
  const result = {
    destination: { status: 'unknown', value: null, destinationId: null, label: null },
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

  // 1. DESTINASI
  for (const item of DESTINATION_KEYWORDS) {
    if (item.keys.some((k) => text.includes(k))) {
      result.destination = {
        status: 'known',
        value: item.id,
        destinationId: item.id,
        label: item.label,
      }
      break
    }
  }

  // 2. KOTA KEBERANGKATAN (ORIGIN)
  // Periksa apakah ada kata "dari <kota>" atau nama kota yang cocok
  const originFromMatch = text.match(/(?:dari|berangkat dari|start from)\s+([a-zA-Z\s]+)/i)
  if (originFromMatch) {
    const candidate = originFromMatch[1].trim()
    for (const city of travellerOrigins) {
      if (candidate.toLowerCase().includes(city.toLowerCase())) {
        result.origin = { status: 'known', value: city }
        break
      }
    }
  }
  if (result.origin.status === 'unknown') {
    for (const city of travellerOrigins) {
      // Pastikan bukan sebagai bagian dari destinasi
      if (text.includes(city.toLowerCase()) && !text.includes(`ke ${city.toLowerCase()}`)) {
        result.origin = { status: 'known', value: city }
        break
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

  // 4. ANGGARAN (BUDGET)
  const budgetJutaMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:jt|juta|million)/i)
  const budgetRibuMatch = text.match(/(?:rp\.?|idr)?\s*(\d+(?:[.,]\d+)?)\s*(?:rb|ribu)/i)
  const budgetDirectMatch = text.match(/rp\.?\s*(\d{1,3}(?:\.\d{3})+)/i)

  let extractedBudget = null
  if (budgetJutaMatch) {
    const val = parseFloat(budgetJutaMatch[1].replace(',', '.'))
    if (!isNaN(val)) extractedBudget = Math.round(val * 1000000)
  } else if (budgetRibuMatch) {
    const val = parseFloat(budgetRibuMatch[1].replace(',', '.'))
    if (!isNaN(val)) extractedBudget = Math.round(val * 1000)
  } else if (budgetDirectMatch) {
    const val = parseInt(budgetDirectMatch[1].replace(/\./g, ''), 10)
    if (!isNaN(val)) extractedBudget = val
  }

  if (extractedBudget) {
    // Tentukan apakah basis per orang atau total
    let basis = 'unknown'
    if (text.includes('per orang') || text.includes('/orang') || text.includes('pax')) {
      basis = 'per_person'
    } else if (text.includes('total') || text.includes('semua') || text.includes('rombongan')) {
      basis = 'total'
    } else {
      // Inferred default: total perjalanan jika anggaran di atas 1 juta
      basis = extractedBudget >= 2000000 ? 'total' : 'per_person'
    }

    result.budget = {
      status: 'known',
      value: extractedBudget,
      basis,
    }
  }

  // 5. REKAN PERJALANAN (TRAVEL COMPANIONS) & JUMLAH ORANG (TRAVELLERS)
  if (text.includes('sendiri') || text.includes('solo') || text.includes('sendirian')) {
    result.travelGroup = { status: 'known', value: 'sendiri' }
    result.travellers = { status: 'known', value: 1 }
  } else if (text.includes('pasangan') || text.includes('berdua') || text.includes('suami') || text.includes('istri') || text.includes('pacar') || text.includes('honeymoon')) {
    result.travelGroup = { status: 'known', value: 'pasangan' }
    result.travellers = { status: 'known', value: 2 }
  } else if (text.includes('keluarga') || text.includes('family') || text.includes('anak')) {
    result.travelGroup = { status: 'known', value: 'keluarga' }
    // Periksa apakah jumlah orang disebutkan secara eksplisit bersama keluarga
    const paxMatch = text.match(/(\d+)\s*(?:orang|anggota|pax)/i)
    if (paxMatch) {
      result.travellers = { status: 'known', value: parseInt(paxMatch[1], 10) }
    } else {
      // Belum diketahui jumlah pasti orangnya! Harus ditanyakan ke pengguna!
      result.travellers = { status: 'unknown', value: null }
    }
  } else if (text.includes('teman') || text.includes('kawan') || text.includes('sahabat')) {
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
    // Periksa apakah hanya ada angka pax seperti "3 orang" tanpa kategori rekan
    const paxMatch = text.match(/(\d+)\s*(?:orang|pax)/i)
    if (paxMatch) {
      const p = parseInt(paxMatch[1], 10)
      result.travellers = { status: 'known', value: p }
      if (p === 1) result.travelGroup = { status: 'known', value: 'sendiri' }
      else if (p === 2) result.travelGroup = { status: 'known', value: 'pasangan' }
    }
  }

  // 6. MINAT WISATA (INTERESTS)
  const interestList = []
  if (text.includes('pantai') || text.includes('beach') || text.includes('snorkeling') || text.includes('laut')) {
    interestList.push('pantai')
  }
  if (text.includes('alam') || text.includes('satwa') || text.includes('hutan') || text.includes('danau')) {
    interestList.push('alam')
  }
  if (text.includes('gunung') || text.includes('mendaki') || text.includes('kawah') || text.includes('trekking')) {
    interestList.push('gunung')
  }
  if (text.includes('budaya') || text.includes('candi') || text.includes('sejarah') || text.includes('tradisi') || text.includes('pura')) {
    interestList.push('budaya')
  }
  if (text.includes('kuliner') || text.includes('makan') || text.includes('kopi') || text.includes('jajanan')) {
    interestList.push('kuliner')
  }
  if (text.includes('petualangan') || text.includes('adventure') || text.includes('diving')) {
    interestList.push('petualangan')
  }
  if (text.includes('santai') || text.includes('relaksasi') || text.includes('spa') || text.includes('resort')) {
    interestList.push('relaksasi')
  }
  if (text.includes('wisata keluarga') || text.includes('taman bermain') || text.includes('edukasi')) {
    interestList.push('wisata_keluarga')
  }

  if (interestList.length > 0) {
    result.interests = { status: 'known', value: interestList }
  }

  // 7. GAYA PERJALANAN (TRAVEL STYLE)
  if (text.includes('santai') || text.includes('slow travel') || text.includes('healing')) {
    result.travelStyle = { status: 'known', value: 'santai' }
  } else if (text.includes('padat') || text.includes('banyak tempat') || text.includes('jelajah semua')) {
    result.travelStyle = { status: 'known', value: 'padat' }
  } else if (text.includes('seimbang') || text.includes('fleksibel')) {
    result.travelStyle = { status: 'known', value: 'seimbang' }
  }

  // 8. TRANSPORTASI
  if (text.includes('mobil') || text.includes('rental') || text.includes('sewa mobil')) {
    result.transport = { status: 'known', value: 'sewa' }
  } else if (text.includes('pesawat') || text.includes('terbang')) {
    result.transport = { status: 'known', value: 'pesawat' }
  } else if (text.includes('motor') || text.includes('scooter')) {
    result.transport = { status: 'known', value: 'motor' }
  } else if (text.includes('kereta') || text.includes('bus') || text.includes('umum')) {
    result.transport = { status: 'known', value: 'umum' }
  } else if (text.includes('pribadi')) {
    result.transport = { status: 'known', value: 'pribadi' }
  }

  // 9. PENGINAPAN (ACCOMMODATION)
  if (result.duration.value === 1) {
    result.accommodation = { status: 'known', value: 'tidak' } // Satu hari trip tidak butuh penginapan
  } else if (text.includes('hotel') || text.includes('resort') || text.includes('villa') || text.includes('penginapan') || text.includes('homestay')) {
    result.accommodation = { status: 'known', value: 'ya' }
  }

  return result
}

/**
 * Question Bank definition untuk Adaptive Onboarding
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
    isApplicable: (prefs) => prefs.interests?.status !== 'known' || prefs.interests?.value?.length === 0,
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
      // Tidak relevan jika perjalanan 1 hari (one day trip)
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
