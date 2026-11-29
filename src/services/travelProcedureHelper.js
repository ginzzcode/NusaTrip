import { formatRupiah } from '../lib/format.js'

const CITY_TRAVEL_HUBS = [
  {
    aliases: ['jakarta', 'dki jakarta', 'jabodetabek'],
    city: 'Jakarta',
    rail: 'Stasiun Gambir (eksekutif) atau Stasiun Pasar Senen (ekonomi/bisnis), Jakarta Pusat',
    air: 'Bandara Internasional Soekarno-Hatta (CGK) / Bandara Halim Perdanakusuma (HLP)',
    sea: 'Pelabuhan Tanjung Priok / Dermaga Marina Ancol',
    highway: 'Tol Jakarta–Cikampek / Tol Cipularang / Tol Trans-Jawa',
  },
  {
    aliases: ['bogor', 'puncak'],
    city: 'Bogor',
    rail: 'Stasiun Bogor (KRL/Pangrango)',
    air: 'Bandara Soekarno-Hatta (CGK) / Halim (HLP) via Tol Jagorawi',
    sea: null,
    highway: 'Tol Jagorawi',
  },
  {
    aliases: ['bandung', 'lembang', 'ciwidey', 'dago', 'braga'],
    city: 'Bandung',
    rail: 'Stasiun Bandung (BD) atau Stasiun Kiaracondong (KAC) · Whoosh via Stasiun Padalarang/Tegalluar',
    air: 'Bandara Kertajati (KJT) / Bandara Soekarno-Hatta (CGK) lanjut shuttle tol/Whoosh',
    sea: null,
    highway: 'Tol Cipularang (keluar Gerbang Tol Pasteur / Buah Batu / Soreang)',
  },
  {
    aliases: ['cirebon'],
    city: 'Cirebon',
    rail: 'Stasiun Cirebon Kejaksan (CN) / Stasiun Cirebon Prujakan (CNP)',
    air: 'Bandara Kertajati (KJT)',
    sea: 'Pelabuhan Cirebon',
    highway: 'Tol Cipali / Palikanci',
  },
  {
    aliases: ['semarang', 'karimunjawa'],
    city: 'Semarang',
    rail: 'Stasiun Semarang Tawang (SMT) atau Stasiun Semarang Poncol (SMC)',
    air: 'Bandara Internasional Jenderal Ahmad Yani (SRG)',
    sea: 'Pelabuhan Tanjung Emas / Pelabuhan Kartini Jepara (penyeberangan Karimunjawa)',
    highway: 'Tol Trans-Jawa (Gerbang Tol Kalikangkung / Banyumanik)',
  },
  {
    aliases: ['yogyakarta', 'jogja', 'prambanan', 'borobudur', 'magelang', 'malioboro'],
    city: 'Yogyakarta',
    rail: 'Stasiun Yogyakarta Tugu (YK) atau Stasiun Lempuyangan (LPN)',
    air: 'Bandara Internasional Yogyakarta Kulon Progo (YIA) + KA Bandara YIA menuju Stasiun Tugu',
    sea: null,
    highway: 'Tol Trans-Jawa (keluar GT Prambanan / Klaten / Solo atau jalur selatan)',
  },
  {
    aliases: ['solo', 'surakarta'],
    city: 'Solo',
    rail: 'Stasiun Solo Balapan (SLO) atau Stasiun Purwosari (PWS)',
    air: 'Bandara Internasional Adi Soemarmo (SOC)',
    sea: null,
    highway: 'Tol Semarang–Solo / Solo–Ngawi',
  },
  {
    aliases: ['purwokerto', 'dieng', 'wonosobo'],
    city: 'Purwokerto / Dieng',
    rail: 'Stasiun Purwokerto (PWT) lanjut shuttle/travel ke Wonosobo–Dieng',
    air: 'Bandara YIA Kulon Progo (YIA) / Bandara Ahmad Yani Semarang (SRG)',
    sea: null,
    highway: 'Tol Pejagan–Pemalang lalu jalur selatan Wonosobo',
  },
  {
    aliases: ['surabaya'],
    city: 'Surabaya',
    rail: 'Stasiun Surabaya Gubeng (SGU) atau Stasiun Surabaya Pasar Turi (SBI)',
    air: 'Bandara Internasional Juanda (SUB)',
    sea: 'Pelabuhan Tanjung Perak',
    highway: 'Tol Trans-Jawa / Tol Surabaya–Gempol',
  },
  {
    aliases: ['malang', 'batu', 'bromo', 'kintamani'],
    city: 'Malang & Bromo',
    rail: 'Stasiun Malang Kotabaru (ML) atau Stasiun Pasar Turi/Gubeng via Probolinggo',
    air: 'Bandara Abdul Rachman Saleh (MLG) atau Bandara Juanda Surabaya (SUB)',
    sea: null,
    highway: 'Tol Pandaan–Malang / Tol Pasuruan–Probolinggo (akses Bromo)',
  },
  {
    aliases: ['banyuwangi'],
    city: 'Banyuwangi',
    rail: 'Stasiun Banyuwangi Kota (BWI) atau Stasiun Ketapang (KTG)',
    air: 'Bandara Blimbingsari Banyuwangi (BWX)',
    sea: 'Pelabuhan Penyeberangan ASDP Ketapang (ke Gilimanuk, Bali)',
    highway: 'Tol Trans-Jawa hingga Probolinggo Timur + jalur Pantura Situbondo',
  },
  {
    aliases: ['bali', 'denpasar', 'ubud', 'tanah lot', 'kuta', 'canggu', 'seminyak'],
    city: 'Bali',
    rail: null,
    air: 'Bandara Internasional I Gusti Ngurah Rai (DPS)',
    sea: 'Pelabuhan Gilimanuk (dari Ketapang) / Pelabuhan Padangbai / Pelabuhan Benoa',
    highway: 'Penyeberangan feri Ketapang–Gilimanuk lalu Tol Bali Mandara / jalur utama Bali',
  },
  {
    aliases: ['nusa penida', 'penida'],
    city: 'Nusa Penida',
    rail: null,
    air: 'Bandara I Gusti Ngurah Rai (DPS) lanjut ke Pelabuhan Sanur',
    sea: 'Pelabuhan Sanur / Pelabuhan Kusamba menuju Pelabuhan Banjar Nyuh / Buyuk (Fast Boat)',
    highway: null,
  },
  {
    aliases: ['lombok', 'mataram', 'gili', 'trawangan'],
    city: 'Lombok & Gili',
    rail: null,
    air: 'Bandara Internasional Zainuddin Abdul Madjid Lombok (LOP)',
    sea: 'Pelabuhan Lembar (feri dari Padangbai) / Pelabuhan Bangsal menuju Gili Trawangan',
    highway: null,
  },
  {
    aliases: ['labuan bajo', 'komodo', 'flores'],
    city: 'Labuan Bajo',
    rail: null,
    air: 'Bandara Komodo Labuan Bajo (LBJ)',
    sea: 'Pelabuhan Pelni / Marina Waterfront Labuan Bajo (titik kumpul sailing)',
    highway: null,
  },
  {
    aliases: ['sumba'],
    city: 'Sumba',
    rail: null,
    air: 'Bandara Tambolaka (TMC) Sumba Barat Daya / Bandara Umbu Mehang Kunda Waingapu (WGP)',
    sea: 'Pelabuhan Waikelo / Waingapu',
    highway: null,
  },
  {
    aliases: ['raja ampat', 'wayag', 'sorong', 'waisai'],
    city: 'Raja Ampat',
    rail: null,
    air: 'Bandara Domine Eduard Osok Sorong (SOQ)',
    sea: 'Pelabuhan Usaha Mina Sorong menuju Pelabuhan Waisai (kapal cepat/feri ±2 jam)',
    highway: null,
  },
  {
    aliases: ['medan', 'toba', 'parapat', 'silangit'],
    city: 'Medan & Danau Toba',
    rail: 'Stasiun Medan (MDN) / KA Siantar Ekspres ke Pematangsiantar',
    air: 'Bandara Kualanamu (KNO) atau Bandara Sisingamangaraja XII Silangit (DTB)',
    sea: 'Pelabuhan Ajibata Parapat (feri/kapal ke Tomok & Tuk-Tuk Samosir)',
    highway: 'Tol Medan–Kualanamu–Tebing Tinggi–Sinaksak menuju Parapat',
  },
  {
    aliases: ['belitung', 'tanjung pandan'],
    city: 'Belitung',
    rail: null,
    air: 'Bandara H.A.S. Hanandjoeddin Tanjung Pandan (TJQ)',
    sea: 'Pelabuhan Tanjung Pandan / Tanjung Ru',
    highway: null,
  },
  {
    aliases: ['makassar', 'toraja'],
    city: 'Makassar / Toraja',
    rail: null,
    air: 'Bandara Internasional Sultan Hasanuddin (UPG) Makassar',
    sea: 'Pelabuhan Soekarno-Hatta Makassar',
    highway: 'Trans Sulawesi Makassar–Parepare–Toraja',
  },
  {
    aliases: ['manado', 'bunaken'],
    city: 'Manado & Bunaken',
    rail: null,
    air: 'Bandara Internasional Sam Ratulangi (MDC) Manado',
    sea: 'Dermaga Marina / Pelabuhan Manado menuju Pulau Bunaken',
    highway: null,
  },
  {
    aliases: ['wakatobi', 'kendari', 'wang'],
    city: 'Wakatobi',
    rail: null,
    air: 'Bandara Matahora Wangi-Wangi (WNI) via Bandara Haluoleo Kendari (KDI)',
    sea: 'Pelabuhan Wanci, Wangi-Wangi',
    highway: null,
  },
]

function findHub(placeText = '') {
  const normalized = String(placeText || '').toLowerCase().trim()
  if (!normalized) return null
  return CITY_TRAVEL_HUBS.find((entry) => entry.aliases.some((alias) => normalized.includes(alias))) || null
}

function roundToTenThousands(amount) {
  return Math.max(20000, Math.round(amount / 10000) * 10000)
}

function buildSearchUrl(query) {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`
}

export function buildDefaultStopTransitGuide({
  origin = '',
  stop = {},
  transport = 'pesawat',
  travellers = 1,
} = {}) {
  const originLabel = String(origin || '').trim() || 'kota keberangkatan'
  const destLabel = String(stop?.area || stop?.name || 'kota tujuan').trim()
  const originHub = findHub(originLabel)
  const destHub = findHub(`${stop?.name || ''} ${stop?.area || ''} ${stop?.province || ''}`)
  const pax = Math.max(1, Number(travellers) || 1)
  const totalTransport = Number(stop?.transportCost) || 0
  const perPaxCost = totalTransport > 0 ? Math.round(totalTransport / pax) : 0

  const normalizedMode = String(transport || 'pesawat').toLowerCase()

  if (normalizedMode === 'pribadi') {
    const highwayOut = originHub?.highway ? `${originHub.highway} dari ${originLabel}` : `jalur utama / tol dari ${originLabel}`
    const highwayIn = destHub?.highway ? destHub.highway : `gerbang tol / jalur utama menuju ${destLabel}`
    const lowEst = roundToTenThousands(totalTransport > 0 ? totalTransport * 0.8 : 150000)
    const highEst = roundToTenThousands(totalTransport > 0 ? Math.max(lowEst + 50000, totalTransport * 1.2) : 350000)
    return {
      departurePoint: `Titik berangkat di ${originLabel} (${highwayOut})`,
      arrivalPoint: `${destLabel} via ${highwayIn}`,
      onlineTicketEstimate: `Est. BBM & tarif tol kendaraan: kisaran ${formatRupiah(lowEst)} – ${formatRupiah(highEst)} total (cek tarif tol live di Travoy)`,
      bookingPlatforms: ['Aplikasi Travoy / Info Tol', 'Google Maps Navigasi', 'MyPertamina / e-Toll'],
      bookingSearchUrl: buildSearchUrl(`tarif tol dari ${originLabel} ke ${destLabel}`),
      boardingProcedure: [
        `Siapkan saldo kartu uang elektronik (e-Toll/Mandiri/BCA) & isi penuh tangki BBM sebelum masuk ${highwayOut}.`,
        `Ikuti navigasi langsung ke ${destLabel} (${destHub?.highway || 'rute jalan utama/tol'}) dengan jeda istirahat di rest area setiap 2–3 jam.`,
        `Setibanya di ${destLabel}, arahkan kendaraan langsung ke ${stop?.lodging || `penginapan area ${destLabel}`} untuk check-in/parkir.`,
      ],
      returnNote: `Perjalanan pulang mengikuti rute tol / jalur utama yang sama kembali ke ${originLabel}.`,
    }
  }

  if (normalizedMode === 'kereta') {
    const dep = originHub?.rail || `Stasiun kereta utama sekitar ${originLabel}`
    const arr =
      destHub?.rail ||
      (destHub?.air
        ? `Stasiun terdekat menuju ${destLabel} atau transit pesawat via ${destHub.air}`
        : `Stasiun kereta utama area ${destLabel}`)
    const baseFare = perPaxCost > 0 ? Math.min(900000, Math.max(85000, perPaxCost)) : 180000
    const low = roundToTenThousands(baseFare * 0.75)
    const high = roundToTenThousands(Math.max(low + 60000, baseFare * 1.35))
    return {
      departurePoint: dep,
      arrivalPoint: arr,
      onlineTicketEstimate: `Kisaran referensi tiket kereta online: ${formatRupiah(low)} – ${formatRupiah(high)} / orang (cek harga live Access by KAI)`,
      bookingPlatforms: ['Access by KAI', 'Traveloka', 'Tiket.com'],
      bookingSearchUrl: buildSearchUrl(`harga tiket kereta ${originLabel} ke ${destLabel} KAI`),
      boardingProcedure: [
        `Pesan e-tiket terlebih dahulu di Access by KAI, Traveloka, atau Tiket.com lalu pilih jadwal keberangkatan pagi/siang.`,
        `Datang di ${dep} minimal 30–45 menit sebelum keberangkatan; lakukan face recognition boarding / cetak boarding pass di loket/mesin cetak mandiri.`,
        `Turun di ${arr}, lalu gunakan ojek/taksi daring atau transportasi kota menuju ${stop?.lodging || `area ${destLabel}`}.`,
      ],
      returnNote: `Untuk kepulangan, naik dari ${arr} menuju ${dep} menggunakan e-boarding pass di ponsel.`,
    }
  }

  if (normalizedMode === 'kapal') {
    const dep = originHub?.sea || `Pelabuhan penumpang / dermaga keberangkatan dari ${originLabel}`
    const arr = destHub?.sea || `Pelabuhan / dermaga tujuan di ${destLabel}`
    const baseFare = perPaxCost > 0 ? Math.min(850000, Math.max(75000, perPaxCost)) : 160000
    const low = roundToTenThousands(baseFare * 0.75)
    const high = roundToTenThousands(Math.max(low + 50000, baseFare * 1.35))
    return {
      departurePoint: dep,
      arrivalPoint: arr,
      onlineTicketEstimate: `Kisaran referensi tiket kapal/feri online: ${formatRupiah(low)} – ${formatRupiah(high)} / orang (cek jadwal di Ferizy / PELNI)`,
      bookingPlatforms: ['Ferizy ASDP', 'PELNI Mobile', 'Traveloka / Loket Pelabuhan'],
      bookingSearchUrl: buildSearchUrl(`harga tiket kapal feri ke ${destLabel} ferizy`),
      boardingProcedure: [
        `Cek jadwal penyeberangan harian & pesan tiket online di aplikasi Ferizy / PELNI sebelum tiba agar tidak kehabisan kuota dermaga.`,
        `Tiba di ${dep} minimal 60 menit sebelum kapal bertolak, tunjukkan QR e-tiket & KTP di gerbang masuk pelabuhan.`,
        `Turun di ${arr}, lalu lanjutkan perjalanan dengan ojek/taksi atau shuttle lokal ke ${stop?.lodging || `penginapan area ${destLabel}`}.`,
      ],
      returnNote: `Cek jadwal kapal pulang dari ${arr} sehari sebelumnya karena keberangkatan laut menyesuaikan cuaca.`,
    }
  }

  if (normalizedMode === 'sewa') {
    const dep = originHub?.highway
      ? `Area penjemputan / Terminal / ${originHub.highway} dari ${originLabel}`
      : `Titik berangkat / sewa kendaraan di ${originLabel}`
    const arr = destHub?.highway
      ? `Area tujuan ${destLabel} (via ${destHub.highway})`
      : `Kawasan pusat / penginapan di ${destLabel}`
    const baseFare = perPaxCost > 0 ? Math.min(950000, Math.max(120000, perPaxCost)) : 280000
    const low = roundToTenThousands(baseFare * 0.75)
    const high = roundToTenThousands(Math.max(low + 80000, baseFare * 1.35))
    return {
      departurePoint: dep,
      arrivalPoint: arr,
      onlineTicketEstimate: `Kisaran referensi sewa / travel shuttle online: ${formatRupiah(low)} – ${formatRupiah(high)} / orang atau harian (cek tarif live)`,
      bookingPlatforms: ['Traveloka Travel & Rental', 'Tiket.com', 'RedBus / Agen Lokal'],
      bookingSearchUrl: buildSearchUrl(`harga sewa mobil atau travel shuttle ${originLabel} ke ${destLabel}`),
      boardingProcedure: [
        `Booking unit sewa atau kursi shuttle via Traveloka/Tiket.com H-3 sebelum berangkat dan konfirmasi titik jemput di ${originLabel}.`,
        `Berangkat melalui ${dep}, pastikan paket sewa sudah jelas mencakup BBM/sopir/tol atau lepas kunci.`,
        `Tiba langsung di ${stop?.lodging || arr} untuk taruh bagasi dan memulai agenda hari pertama.`,
      ],
      returnNote: `Jadwalkan penjemputan pulang dari ${stop?.lodging || destLabel} minimal 3 jam sebelum jam balik.`,
    }
  }

  // Default: pesawat / penerbangan
  const dep = originHub?.air || `Bandara keberangkatan sekitar ${originLabel}`
  const arr = destHub?.air || `Bandara tujuan menuju ${destLabel}`
  const baseFare = perPaxCost > 0 ? Math.min(2800000, Math.max(550000, perPaxCost)) : 950000
  const low = roundToTenThousands(baseFare * 0.78)
  const high = roundToTenThousands(Math.max(low + 250000, baseFare * 1.35))

  return {
    departurePoint: dep,
    arrivalPoint: arr,
    onlineTicketEstimate: `Kisaran referensi tiket pesawat online: ${formatRupiah(low)} – ${formatRupiah(high)} / orang sekali jalan (cek harga live)`,
    bookingPlatforms: ['Traveloka', 'Tiket.com', 'Situs resmi maskapai'],
    bookingSearchUrl: buildSearchUrl(`harga tiket pesawat ${originLabel} ke ${destLabel}`),
    boardingProcedure: [
      `Bandingkan jadwal & harga tiket online di Traveloka, Tiket.com, atau aplikasi maskapai, lalu lakukan online check-in 24 jam sebelum terbang.`,
      `Tiba di ${dep} minimal 90 menit sebelum jadwal (120 menit jika bagasi tercatat), masuk area terminal keberangkatan & tunjukkan KTP + boarding pass.`,
      `Mendarat di ${arr}, ambil bagasi lalu pesan taksi bandara / ojek daring / DAMRI menuju ${stop?.lodging || `area ${destLabel}`}.`,
    ],
    returnNote: `Untuk penerbangan pulang, berangkat dari ${stop?.lodging || destLabel} ke ${arr} minimal 2,5 jam sebelum jadwal terbang.`,
  }
}

export function normalizeTransitGuide(rawGuide, fallbackParams = {}) {
  const defaults = buildDefaultStopTransitGuide(fallbackParams)
  if (!rawGuide || typeof rawGuide !== 'object') return defaults

  const bookingPlatforms = Array.isArray(rawGuide.bookingPlatforms) && rawGuide.bookingPlatforms.length
    ? rawGuide.bookingPlatforms.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 5)
    : defaults.bookingPlatforms
  const boardingProcedure = Array.isArray(rawGuide.boardingProcedure) && rawGuide.boardingProcedure.length
    ? rawGuide.boardingProcedure.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 6)
    : defaults.boardingProcedure

  const originLabel = String(fallbackParams.origin || '').trim() || 'kota keberangkatan'
  const destLabel = String(fallbackParams.stop?.area || fallbackParams.stop?.name || 'destinasi').trim()
  const rawSearchUrl = String(rawGuide.bookingSearchUrl || '').trim()
  const bookingSearchUrl = /^https?:\/\//i.test(rawSearchUrl)
    ? rawSearchUrl
    : defaults.bookingSearchUrl || buildSearchUrl(`harga tiket ke ${destLabel} dari ${originLabel}`)

  return {
    departurePoint: String(rawGuide.departurePoint || '').trim() || defaults.departurePoint,
    arrivalPoint: String(rawGuide.arrivalPoint || '').trim() || defaults.arrivalPoint,
    onlineTicketEstimate: String(rawGuide.onlineTicketEstimate || '').trim() || defaults.onlineTicketEstimate,
    bookingPlatforms,
    bookingSearchUrl,
    boardingProcedure,
    returnNote: String(rawGuide.returnNote || '').trim() || defaults.returnNote,
  }
}

export function enrichActivityProcedure(activity = {}, { stop = {}, transport = 'sewa', destination = null } = {}) {
  const area = stop?.area || destination?.area || stop?.name || 'kawasan wisata'
  const place = activity.placeQuery || `${activity.title || stop?.name || 'lokasi wisata'}, ${area}`
  const isPersonal = String(transport || '').toLowerCase() === 'pribadi'
  const modeHint = isPersonal
    ? 'kendaraan pribadi'
    : String(activity.transportNote || '').trim() || 'ojek/taksi daring atau transportasi area setempat'

  const existingSteps = Array.isArray(activity.procedureSteps)
    ? activity.procedureSteps.map((s) => String(s || '').trim()).filter(Boolean)
    : []

  const lowerTitle = String(activity.title || '').toLowerCase()
  const isFoodSpot = /sarapan|kuliner|makan|kopi|kafe|pasar malam|brunch|jajan|street food/.test(lowerTitle)
  const isTransitArrival = /tiba|kedatangan|check-in|berlayar|pulang|check-out/.test(lowerTitle)

  const defaultAccessRoute = isPersonal
    ? `Kemudikan kendaraan pribadi menuju ${place} sesuai titik pin Google Maps dan parkir di area resmi terdekat.`
    : `Dari penginapan atau titik sebelumnya menuju ${place} naik ${modeHint}.`

  const defaultTicketInfo = isFoodSpot
    ? 'Masuk area kuliner umum gratis; estimasi jajan/makan kisaran Rp 35.000 – Rp 95.000/orang (cek daftar menu lokasi).'
    : isTransitArrival
      ? 'Siapkan e-tiket / voucher menginap di aplikasi pemesanan (cek status konfirmasi online).'
      : 'Kisaran referensi tiket masuk wisata online/loket: Rp 20.000 – Rp 100.000/orang (cek tarif terbaru di Traveloka / Tiket.com / loket resmi).'

  const defaultSteps = isFoodSpot
    ? [
        `Menuju titik ${place} sebelum jam ramai makan agar pilihan menu lengkap.`,
        'Pesan hidangan khas setempat dan pastikan rincian harga sebelum pembayaran.',
        'Lanjutkan jalan santai di area sekitar sebelum berpindah ke jadwal berikutnya.',
      ]
    : isTransitArrival
      ? [
          `Siapkan identitas diri (KTP) dan e-tiket/kode booking di ponsel sebelum tiba di ${place}.`,
          'Selesaikan proses check-in / serah terima barang sesuai jam operasional.',
          'Istirahat sejenak dan periksa kembali rute jadwal berikutnya di peta.',
        ]
      : [
          `Datang ke ${place} melalui akses pintu utama sesuai sesi ${activity.timeSlot || 'kunjungan'}.`,
          'Scan tiket online atau beli karcis resmi di loket masuk (hindari calo tidak resmi).',
          `Luangkan sekitar ${activity.suggestedVisitMinutes || 90} menit untuk eksplorasi area dan dokumentasi sebelum lanjut ke titik berikutnya.`,
        ]

  return {
    ...activity,
    accessRoute: String(activity.accessRoute || '').trim() || defaultAccessRoute,
    ticketInfo: String(activity.ticketInfo || '').trim() || defaultTicketInfo,
    procedureSteps: existingSteps.length ? existingSteps.slice(0, 5) : defaultSteps,
  }
}
