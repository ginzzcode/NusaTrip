import { destinationById, destinationList, interestOptions, transportModes } from '../data/destinations.js'
import { formatRupiah } from './format.js'

/**
 * Kontrak Template Instruksi Sisi Klien untuk Pengiriman Prompt ke AI API.
 * Catatan keamanan: instruksi sistem & batas keamanan tetap ditegakkan di Edge Function;
 * helper ini menyusun task payload (teks prompt user + konteks destinasi/preferensi awal)
 * sesuai kontrak `generateQuestions` di AI API.
 */
export const PLANNING_PROMPT_INSTRUCTION_CONTRACT = {
  feature: 'generateQuestions',
  purpose:
    'Meminta AI API menganalisis prompt awal pengguna, mengekstrak preferensi yang sudah diketahui, dan menyusun pertanyaan lanjutan yang 100% sesuai konteks prompt pengguna.',
  requiredInput: ['text'],
  optionalContext: ['preferences', 'history'],
}

export function buildPlanningPromptPayload({ promptText, destinationId = '', previousPrefs = null } = {}) {
  const trimmed = (promptText || '').trim()
  const dest = destinationId ? destinationById[destinationId] : null
  const textWithContext =
    dest && trimmed && !trimmed.toLowerCase().includes(dest.name.toLowerCase()) && !trimmed.toLowerCase().includes(dest.area.toLowerCase())
      ? `${trimmed} (Destinasi awal dipilih: ${dest.name}, ${dest.province})`
      : trimmed

  const payload = { text: textWithContext }
  if (previousPrefs) {
    payload.preferences = previousPrefs
  }
  return payload
}

const DESTINATION_CARDS = [
  { value: 'ubud-sawah', label: 'Ubud & Bali', description: 'Budaya, sawah bertingkat, kuliner & relaksasi' },
  { value: 'labuan-bajo', label: 'Labuan Bajo & Komodo', description: 'Kapal pinisi, Pulau Padar, dan wisata bahari' },
  { value: 'wayag', label: 'Raja Ampat', description: 'Gugusan karst ikonik, snorkeling & menyelam' },
  { value: 'bromo', label: 'Gunung Bromo', description: 'Panorama fajar, kawah, dan lautan pasir' },
  { value: 'prambanan', label: 'Yogyakarta & Prambanan', description: 'Candi bersejarah, budaya Jawa, dan kuliner' },
  { value: 'danau-toba', label: 'Danau Toba & Samosir', description: 'Danau vulkanik tenang dan budaya Batak' },
  { value: 'belitung', label: 'Belitung', description: 'Pantai granit tenang, ramah keluarga' },
  { value: 'ijen', label: 'Kawah Ijen', description: 'Pendakian dini hari dan fenomena api biru' },
]

const INTEREST_DESCRIPTIONS = {
  pantai: 'Pasir putih, pulau kecil, dan menikmati matahari terbenam',
  gunung: 'Pendakian kawah, lautan awan, dan udara pegunungan sejuk',
  budaya: 'Candi batu, pura bersejarah, desa adat, dan tradisi lokal',
  bahari: 'Snorkeling, terumbu karang, menyelam, dan perjalanan kapal',
  kuliner: 'Pasar pagi, warung legendaris, kopi, dan cita rasa daerah',
  alam: 'Hutan hujan, danau vulkanik, terasering sawah, dan satwa',
}

const JAVA_PROVINCES = new Set(['DKI Jakarta', 'Jawa Barat', 'Jawa Tengah', 'Jawa Timur'])
const JAVA_ORIGINS = new Set(['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta', 'Semarang'])

function detectPromptVibe(promptText = '') {
  const lower = promptText.toLowerCase()
  return {
    isHoneymoon: /honeymoon|bulan madu|romantis/.test(lower),
    isFamily: /keluarga|family|anak|orang tua|balita/.test(lower),
    isFriends: /teman|kawan|sahabat|bareng|tongkrongan|rombongan|kantor/.test(lower),
    isSolo: /sendiri|solo|sendirian/.test(lower),
    isBudget: /hemat|murah|backpacker|terjangkau|irit/.test(lower),
    isRelaxed: /santai|healing|rileks|tenang|spa|slow/.test(lower),
    isAdventure: /petualang|adventure|mendaki|trekking|diving|ekstrem/.test(lower),
    isWeekend: /akhir pekan|weekend/.test(lower),
  }
}

function buildHighlights(prefs, promptText) {
  const highlights = []
  if (prefs.destination?.status === 'known' && (prefs.destination.label || prefs.destination.value)) {
    const label = prefs.destination.label || destinationById[prefs.destination.value]?.name || prefs.destination.value
    highlights.push(`Tujuan: ${label}`)
  }
  if (prefs.origin?.status === 'known' && prefs.origin.value) {
    highlights.push(`Dari: ${prefs.origin.value}`)
  }
  if (prefs.duration?.status === 'known' && prefs.duration.value) {
    highlights.push(`Durasi: ${prefs.duration.value} hari`)
  }
  if (prefs.budget?.status === 'known' && prefs.budget.value) {
    const basisNote = prefs.budget.basis === 'per_person' ? ' / orang' : ''
    highlights.push(`Anggaran: ${formatRupiah(prefs.budget.value)}${basisNote}`)
  }
  if (prefs.travelGroup?.status === 'known' && prefs.travelGroup.value) {
    const pax = prefs.travellers?.value ? ` (${prefs.travellers.value} orang)` : ''
    highlights.push(`Rekan: ${prefs.travelGroup.value}${pax}`)
  } else if (prefs.travellers?.status === 'known' && prefs.travellers.value) {
    highlights.push(`Peserta: ${prefs.travellers.value} orang`)
  }
  if (prefs.interests?.status === 'known' && prefs.interests.value?.length) {
    const names = prefs.interests.value
      .map((id) => interestOptions.find((item) => item.id === id)?.label || id)
      .slice(0, 3)
    highlights.push(`Minat: ${names.join(', ')}`)
  }
  if (!highlights.length && promptText.trim()) {
    const vibe = detectPromptVibe(promptText)
    if (vibe.isHoneymoon) highlights.push('Tema: Perjalanan Romantis')
    if (vibe.isFamily) highlights.push('Tema: Liburan Keluarga')
    if (vibe.isBudget) highlights.push('Fokus: Hemat Biaya')
    if (vibe.isRelaxed) highlights.push('Ritme: Santai / Healing')
  }
  return highlights.slice(0, 6)
}

function buildPromptSummary(promptText, prefs) {
  const trimmed = promptText.trim()
  if (!trimmed) return ''
  const parts = []
  const destLabel = prefs.destination?.label || destinationById[prefs.destination?.value]?.name
  if (destLabel) parts.push(`tujuan ${destLabel}`)
  if (prefs.duration?.value) parts.push(`durasi ${prefs.duration.value} hari`)
  if (prefs.origin?.value) parts.push(`berangkat dari ${prefs.origin.value}`)
  if (prefs.budget?.value) parts.push(`anggaran sekitar ${formatRupiah(prefs.budget.value)}`)
  if (!parts.length) {
    const snippet = trimmed.length > 110 ? `${trimmed.slice(0, 107)}...` : trimmed
    return `Menyusun pertanyaan lanjutan khusus berdasarkan ceritamu: "${snippet}"`
  }
  return `Merancang pertanyaan yang disesuaikan untuk rencana perjalanan (${parts.join(', ')}).`
}

function buildFallbackContextQuestions(promptText, prefs) {
  const vibe = detectPromptVibe(promptText)
  const destObj = destinationById[prefs.destination?.value]
  const destName = prefs.destination?.label || destObj?.name || ''
  const originName = prefs.origin?.value || ''
  const days = prefs.duration?.value || null
  const contextNoun = destName ? `ke ${destName}` : days ? `selama ${days} hari` : 'sesuai rencanamu'
  const topicFragment = destName
    ? `${destName}${days ? ` (${days} hari)` : ''}`
    : vibe.isHoneymoon
      ? 'rencana bulan madu'
      : vibe.isFamily
        ? 'liburan keluarga'
        : vibe.isWeekend
          ? 'liburan akhir pekan'
          : 'cerita liburanmu'

  const questions = []

  if (prefs.origin?.status !== 'known') {
    questions.push({
      id: 'q-origin',
      targetField: 'origin',
      title: `Dari kota mana kamu berangkat ${contextNoun}?`,
      subtitle: `Menentukan rute tempuh, moda transportasi, dan perkiraan biaya menuju ${destName || 'destinasi pilihan'}.`,
      contextReason: `Kota keberangkatan dibutuhkan untuk menghitung perjalanan ${contextNoun}.`,
      inputType: 'origin',
      required: true,
      options: ['Jakarta', 'Surabaya', 'Bandung', 'Denpasar', 'Yogyakarta', 'Medan', 'Makassar', 'Semarang'].map((city) => ({
        value: city,
        label: city,
      })),
      placeholder: 'Contoh: Malang, Palembang, Balikpapan',
    })
  }

  if (prefs.destination?.status !== 'known') {
    const userInterests = prefs.interests?.value || []
    let candidateDestinations = DESTINATION_CARDS
    if (userInterests.length) {
      const matching = DESTINATION_CARDS.filter((card) => {
        const d = destinationById[card.value]
        return d && d.interests.some((tag) => userInterests.includes(tag))
      })
      if (matching.length >= 2) candidateDestinations = matching
    } else if (vibe.isAdventure) {
      candidateDestinations = DESTINATION_CARDS.filter((c) => ['bromo', 'ijen', 'wayag', 'labuan-bajo'].includes(c.value))
    } else if (vibe.isRelaxed || vibe.isHoneymoon) {
      candidateDestinations = DESTINATION_CARDS.filter((c) => ['ubud-sawah', 'belitung', 'danau-toba', 'labuan-bajo'].includes(c.value))
    } else if (vibe.isFamily) {
      candidateDestinations = DESTINATION_CARDS.filter((c) => ['ubud-sawah', 'prambanan', 'belitung', 'danau-toba'].includes(c.value))
    }

    questions.push({
      id: 'q-destination',
      targetField: 'destination',
      title: `Sudah ada bayangan destinasi untuk ${topicFragment}?`,
      subtitle: `Berdasarkan cerita "${promptText.slice(0, 90)}${promptText.length > 90 ? '...' : ''}", pilih destinasi, tulis kota tujuanmu, atau biar AI pilihkan.`,
      contextReason: 'Destinasi tujuan belum disebutkan pada prompt awal.',
      inputType: 'single',
      required: true,
      placeholder: 'Contoh: Bandung, Malang, Dieng, Karimunjawa',
      options: [
        {
          value: 'open',
          label: 'Belum menentukan, carikan rekomendasi AI',
          description: `AI akan memilihkan destinasi terbaik yang sesuai dengan ${topicFragment}.`,
        },
        ...candidateDestinations.slice(0, 6),
      ],
    })
  }

  if (prefs.duration?.status !== 'known') {
    questions.push({
      id: 'q-duration',
      targetField: 'duration',
      title: `Berapa lama waktu liburan ${destName ? `di ${destName}` : ''} yang kamu rencanakan?`,
      subtitle: vibe.isWeekend
        ? 'Untuk liburan akhir pekan, umumnya berkisar 2–3 hari.'
        : `Durasi membantu menyusun ritme harian ${topicFragment} agar tidak terburu-buru.`,
      contextReason: 'Lama perjalanan belum tertulis di prompt awal.',
      inputType: 'duration',
      required: true,
      options: [
        { value: '2', label: '2 Hari', description: 'Perjalanan singkat akhir pekan' },
        { value: '3', label: '3 Hari', description: 'Cukup untuk eksplorasi santai dan kuliner' },
        { value: '5', label: '4–5 Hari', description: 'Eksplorasi mendalam dengan tempo nyaman' },
        { value: '7', label: '7 Hari', description: 'Petualangan penuh lintas titik wisata' },
      ],
    })
  }

  if (prefs.budget?.status !== 'known' || prefs.budget?.basis === 'unknown') {
    const budgetMissingBasis = prefs.budget?.status === 'known' && prefs.budget?.basis === 'unknown'
    questions.push({
      id: 'q-budget',
      targetField: 'budget',
      title: budgetMissingBasis
        ? `Anggaran ${formatRupiah(prefs.budget.value)} itu untuk total semua atau per orang?`
        : `Berapa kisaran anggaran untuk ${topicFragment}?`,
      subtitle: vibe.isBudget
        ? 'Kamu menyebut ingin perjalanan hemat — pilih batas biaya agar opsi tetap ramah kantong.'
        : `Digunakan sebagai batas atas pemilihan rute dan aktivitas ${contextNoun}.`,
      contextReason: budgetMissingBasis
        ? 'Memastikan perhitungan biaya di prompt bersifat total atau per orang.'
        : 'Batas anggaran membantu AI menyaring destinasi dan akomodasi yang realistis.',
      inputType: 'budget',
      required: true,
      options: vibe.isBudget
        ? [
            { value: '1500000', label: '< Rp 2 Juta', description: 'Mode hemat & ramah kantong' },
            { value: '3000000', label: 'Rp 2 – 3,5 Juta', description: 'Hemat dengan penginapan nyaman' },
            { value: '5000000', label: 'Rp 4 – 6 Juta', description: 'Cukup fleksibel untuk jarak menengah' },
            { value: '10000000', label: 'Rp 7 – 12 Juta', description: 'Rute antarpulau hemat bersama' },
          ]
        : [
            { value: '2000000', label: 'Sekitar Rp 2 Juta', description: 'Hemat & destinasi terdekat' },
            { value: '5000000', label: 'Rp 3 – 6 Juta', description: 'Seimbang untuk perjalanan nyaman' },
            { value: '10000000', label: 'Rp 7 – 12 Juta', description: 'Fleksibel termasuk rute antarpulau' },
            { value: '18000000', label: '> Rp 15 Juta', description: 'Eksklusif & destinasi jauh seperti Raja Ampat' },
          ],
    })
  }

  if (prefs.travelGroup?.status !== 'known' || prefs.travellers?.status !== 'known') {
    const groupKnown = prefs.travelGroup?.status === 'known'
    questions.push({
      id: 'q-companions',
      targetField: 'companions',
      title: groupKnown
        ? `Berapa jumlah ${prefs.travelGroup.value === 'keluarga' ? 'anggota keluarga' : 'peserta'} yang ikut ${contextNoun}?`
        : `Dengan siapa kamu merencanakan ${topicFragment}?`,
      subtitle: groupKnown
        ? `Di prompt kamu menyebut pergi bersama ${prefs.travelGroup.value}. Tentukan jumlah peserta agar estimasi biaya akurat.`
        : 'Jenis rombongan memengaruhi rekomendasi kamar, transportasi, dan ritme harian.',
      contextReason: groupKnown
        ? `Melengkapi jumlah peserta untuk grup ${prefs.travelGroup.value}.`
        : 'Rekan dan jumlah peserta belum terbaca di prompt awal.',
      inputType: 'companions',
      required: true,
      options: [
        { value: 'sendiri', label: 'Sendiri (Solo)', description: '1 orang, fleksibel dan ringkas' },
        { value: 'pasangan', label: 'Pasangan', description: '2 orang, suasana nyaman berdua' },
        { value: 'teman', label: 'Teman / Sahabat', description: 'Perjalanan seru bareng teman' },
        { value: 'keluarga', label: 'Keluarga', description: 'Ramah semua usia & terstruktur' },
        { value: 'rombongan', label: 'Rombongan', description: 'Grup besar atau acara kantor' },
      ],
    })
  }

  if (prefs.interests?.status !== 'known' || !prefs.interests?.value?.length) {
    questions.push({
      id: 'q-interests',
      targetField: 'interests',
      title: `Pengalaman apa yang paling ingin kamu nikmati ${destName ? `di ${destName}` : 'dalam perjalanan ini'}?`,
      subtitle: vibe.isFamily
        ? 'Pilih aktivitas yang nyaman dinikmati bersama seluruh anggota keluarga.'
        : vibe.isHoneymoon
          ? 'Pilih suasana yang paling menggambarkan momen spesial kalian.'
          : 'Pilih satu atau lebih minat utama agar urutan rekomendasi dan aktivitas sesuai ceritamu.',
      contextReason: 'Menentukan fokus aktivitas harian dari ceritamu.',
      inputType: 'multi',
      required: true,
      options: interestOptions.map((item) => ({
        value: item.id,
        label: item.label,
        description: INTEREST_DESCRIPTIONS[item.id] || '',
      })),
    })
  }

  if (prefs.travelStyle?.status !== 'known') {
    questions.push({
      id: 'q-style',
      targetField: 'travelStyle',
      title: vibe.isHoneymoon
        ? `Ritme bulan madu seperti apa yang kalian inginkan ${destName ? `di ${destName}` : ''}?`
        : vibe.isFamily
          ? `Tempo aktivitas keluarga yang paling nyaman ${destName ? `di ${destName}` : ''}?`
          : `Bagaimana ritme harian yang kamu inginkan untuk ${topicFragment}?`,
      subtitle: 'Menentukan seberapa padat jumlah kegiatan dalam satu hari.',
      contextReason: 'Prompt belum menjelaskan apakah kamu ingin jadwal santai atau padat.',
      inputType: 'single',
      required: false,
      options: [
        {
          value: 'santai',
          label: vibe.isHoneymoon ? 'Santai & banyak waktu berdua' : 'Santai & tidak terburu-buru',
          description: '1–2 kegiatan utama per hari dengan banyak waktu istirahat',
        },
        {
          value: 'seimbang',
          label: 'Seimbang antara eksplorasi & rehat',
          description: 'Kombinasi pas antara kunjungan wisata dan waktu santai',
        },
        {
          value: 'padat',
          label: 'Aktif & maksimal banyak titik',
          description: 'Mengunjungi banyak tempat dari pagi hingga malam',
        },
      ],
    })
  }

  if (prefs.transport?.status !== 'known') {
    const destProvince = destObj?.province || ''
    const bothInJava = (!destProvince || JAVA_PROVINCES.has(destProvince)) && (!originName || JAVA_ORIGINS.has(originName))
    const filteredTransport = transportModes.filter((mode) => {
      if (mode.id === 'kereta' && destProvince && !JAVA_PROVINCES.has(destProvince)) return false
      if (mode.id === 'pesawat' && bothInJava && destObj?.id === 'prambanan' && originName === 'Yogyakarta') return false
      return true
    })
    questions.push({
      id: 'q-transport',
      targetField: 'transport',
      title: `Moda transportasi apa yang ingin dipakai ${originName ? `dari ${originName}` : ''} ${contextNoun}?`,
      subtitle: 'Hanya menampilkan moda yang paling masuk akal untuk rute dan tujuan ceritamu.',
      contextReason: 'Menyesuaikan estimasi perpindahan dan biaya transportasi.',
      inputType: 'single',
      required: true,
      options: filteredTransport.map((mode) => ({
        value: mode.id,
        label: mode.label,
        description: mode.note,
      })),
    })
  }

  if (prefs.duration?.value !== 1 && prefs.accommodation?.status !== 'known') {
    questions.push({
      id: 'q-accommodation',
      targetField: 'accommodation',
      title: `Apakah kamu memerlukan rekomendasi penginapan ${destName ? `di ${destName}` : ''}?`,
      subtitle: vibe.isHoneymoon
        ? 'Membantu menentukan apakah rencana perlu menyertakan opsi vila/resort.'
        : 'Tentukan apakah rencana perlu mencantumkan opsi penginapan selama perjalanan.',
      contextReason: 'Kebutuhan penginapan belum disebutkan dalam prompt.',
      inputType: 'single',
      required: false,
      options: [
        { value: 'ya', label: 'Ya, sertakan rekomendasi penginapan', description: 'Menyesuaikan anggaran dan kenyamanan lokasi menginap' },
        { value: 'tidak', label: 'Tidak perlu, sudah ada tempat menginap', description: 'Fokus pada susunan rute dan aktivitas harian saja' },
        { value: 'belum_tahu', label: 'Tentukan nanti di tahap itinerary', description: 'Biarkan fleksibel saat menyusun rincian hari' },
      ],
    })
  }

  return questions
}

const MANDATORY_TARGET_FIELDS = ['destination', 'origin', 'duration', 'budget', 'transport', 'companions', 'interests']

/**
 * Menggabungkan hasil AI `generateQuestions` (jika tersedia) atau fallback lokal
 * menjadi daftar pertanyaan yang 100% selaras dengan prompt user serta memastikan
 * pertanyaan inti (tujuan, kota asal, durasi, anggaran) tidak pernah terlewat.
 */
export function buildPromptAlignedQuestions({ promptText = '', prefs = {}, aiResult = null } = {}) {
  const fallbackQuestions = buildFallbackContextQuestions(promptText, prefs)
  const hasRemoteQuestions = aiResult && Array.isArray(aiResult.questions)

  let questions
  if (hasRemoteQuestions) {
    questions = [...aiResult.questions]
    const coveredFields = new Set(questions.map((q) => q.targetField))
    const usedIds = new Set(questions.map((q) => q.id))
    for (const fallbackQ of fallbackQuestions) {
      if (MANDATORY_TARGET_FIELDS.includes(fallbackQ.targetField) && !coveredFields.has(fallbackQ.targetField)) {
        let nextId = fallbackQ.id
        let idx = 2
        while (usedIds.has(nextId)) {
          nextId = `${fallbackQ.id}-${idx}`
          idx += 1
        }
        usedIds.add(nextId)
        coveredFields.add(fallbackQ.targetField)
        questions.push({ ...fallbackQ, id: nextId })
      }
    }
  } else {
    questions = fallbackQuestions
  }

  const detectedHighlights =
    aiResult?.detectedHighlights?.length ? aiResult.detectedHighlights : buildHighlights(prefs, promptText)
  const promptSummary = aiResult?.promptSummary || buildPromptSummary(promptText, prefs)

  return {
    source: hasRemoteQuestions ? 'ai' : 'local',
    promptSummary,
    detectedHighlights,
    questions,
  }
}

export function normalizeCatalogDestinationOptions(options = []) {
  const valid = options.filter((opt) => opt.value === 'open' || Boolean(destinationById[opt.value]))
  if (valid.length > 0) return valid
  return [
    { value: 'open', label: 'Belum menentukan, carikan rekomendasi AI', description: 'AI memilihkan destinasi terbaik' },
    ...DESTINATION_CARDS.slice(0, 6),
  ]
}

export function normalizeDestinationListForOptions() {
  return destinationList.slice(0, 8).map((d) => ({
    value: d.id,
    label: d.name,
    description: `${d.area}, ${d.province}`,
  }))
}
