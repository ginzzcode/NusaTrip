import { addDays, makeId } from '../lib/format.js'
import { destinationById } from '../data/destinations.js'
import { estimateLeg } from '../data/routes.js'
import { estimateBudget } from './recommendMock.js'
import { enrichActivityProcedure, normalizeTransitGuide } from './travelProcedureHelper.js'

/**
 * Susun itinerary dari daftar destinasi terpilih.
 *
 * Setiap destinasi mendapat blok hari sesuai `daysIdeal`, dibatasi `totalDays`.
 * Pembagian hari dilakukan berurutan dan sisa hari diberikan ke destinasi pertama
 * agar hasilnya dapat diprediksi dan mudah dijelaskan ke pengguna.
 */
export function buildItinerary({ prefs, selectIds, startDate = null }) {
  const chosen = selectIds.map((id) => destinationById[id]).filter(Boolean)
  if (!chosen.length) return null

  const totalDays = Math.max(chosen.length, Number(prefs.days) || chosen.length)
  const start = startDate || addDays(new Date().toISOString().slice(0, 10), 14)

  const allocation = distributeDays(totalDays, chosen)

  let cursor = 0
  const rawStops = chosen.map((destination, index) => {
    const dayCount = allocation[index]
    const startDay = cursor + 1
    const endDay = cursor + dayCount
    cursor = endDay

    const previous = index > 0 ? chosen[index - 1] : null
    const leg = previous
      ? estimateLeg(previous.id, destination.id)
      : {
          hours: totalDays === 1 ? 1.5 : 2.5,
          mode:
            prefs.transport === 'pribadi'
              ? `Dari ${prefs.origin || 'titik awal'}, kendaraan pribadi (bensin & tol)`
              : `Dari ${prefs.origin || 'titik awal'}, ${prefs.transport ?? 'pesawat'}`,
        }

    return {
      id: `${destination.id}-${index}`,
      destinationId: destination.id,
      name: destination.name,
      province: destination.province,
      area: destination.area,
      photo: destination.photo,
      alt: destination.alt,
      startDay,
      endDay,
      date: addDays(start, startDay - 1),
      travelIn: leg,
      activities: activitiesFor(destination, dayCount, prefs.travelStyle, prefs),
      lodging: lodgingFor(destination),
      cost: Math.round(estimateBudget(destination, dayCount, prefs.transport) * 0.86),
    }
  })

  const travellers = Math.max(1, Number(prefs.travellers) || 1)
  const draft = {
    id: makeId('itinerary'),
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    title: titleFor(rawStops),
    startDate: start,
    endDate: addDays(start, totalDays - 1),
    totalDays,
    prefs: {
      origin: prefs.origin ?? '',
      destinationText: prefs.destinationText ?? '',
      budget: Number(prefs.budget) || 0,
      days: totalDays,
      travellers,
      transport: prefs.transport ?? 'pesawat',
      interests: prefs.interests ?? [],
      destinationId: prefs.destinationId ?? '',
      travelStyle: prefs.travelStyle ?? 'seimbang',
      companions: prefs.companions ?? '',
      accommodation: prefs.accommodation ?? '',
      promptText: prefs.promptText ?? '',
    },
    stops: rawStops,
    revisions: [],
  }

  return calibrateCostsToUserBudget(draft)
}

function distributeDays(totalDays, chosen) {
  const allocation = chosen.map(() => 1)
  let remaining = totalDays - chosen.length

  let index = 0
  while (remaining > 0) {
    if (allocation[index] < Math.max(1, chosen[index].daysIdeal)) {
      allocation[index] += 1
    } else {
      allocation[index] += 1
    }
    remaining -= 1
    index = (index + 1) % chosen.length
  }
  return allocation
}

function titleFor(stops) {
  if (stops.length === 1) return `Perjalanan ke ${stops[0].name}`
  if (stops.length === 2) return `${stops[0].name} dan ${stops[1].name}`
  return `${stops[0].name}, ${stops[1].name}, dan ${stops.length - 2} tempat lain`
}

const DEFAULT_SLOTS = [
  { startTime: '08:00', endTime: '10:30', timeSlot: 'pagi', minutes: 150 },
  { startTime: '11:30', endTime: '14:00', timeSlot: 'siang', minutes: 150 },
  { startTime: '15:30', endTime: '18:00', timeSlot: 'sore', minutes: 150 },
  { startTime: '19:00', endTime: '20:30', timeSlot: 'malam', minutes: 90 },
]

const ACTIVITY_LIBRARY = {
  pantai: [
    { title: 'Eksplorasi pesisir & titik pandang pagi', detail: 'Menyusuri garis pantai utama dan menikmati udara laut saat suasana masih tenang.', slot: 0, mobility: 'Jalan kaki / skuter' },
    { title: 'Aktivitas bahari & snorkeling', detail: 'Berenang atau snorkeling di perairan jernih serta bersantai di teluk sekitar.', slot: 1, mobility: 'Perahu lokal / pesisir' },
    { title: 'Menikmati senja di tepi pantai', detail: 'Menyaksikan matahari terbenam dari tepi tebing atau pesisir barat.', slot: 2, mobility: 'Transport lokal area' },
    { title: 'Makan malam hidangan laut lokal', detail: 'Santap malam hidangan laut segar bersama suasana malam kawasan pesisir.', slot: 3, mobility: 'Jalan kaki / kendaraan lokal' },
    { title: 'Kunjungan pantai tersembunyi', detail: 'Menjelajahi teluk yang lebih sepi untuk berfoto dan bersantai.', slot: 0, mobility: 'Kendaraan sewa' },
    { title: 'Sore santai di desa pesisir', detail: 'Mengunjungi perkampungan nelayan serta mencicipi kelapa muda lokal.', slot: 1, mobility: 'Jalan kaki / sewa motor' },
  ],
  gunung: [
    { title: 'Pendakian titik pandang fajar', detail: 'Berangkat dini hari mengejar panorama puncak dan lautan awan.', slot: 0, mobility: 'Jeep / trekking pemandu' },
    { title: 'Eksplorasi kawah & lembah kaldera', detail: 'Sarapan hangat dilanjutkan menyusuri jalur alam di sekitar kawasan gunung.', slot: 1, mobility: 'Kendaraan area / jalan kaki' },
    { title: 'Relaksasi air hangat & kebun lereng', detail: 'Pemulihan sore dan mengunjungi kebun atau sumber air hangat dataran tinggi.', slot: 2, mobility: 'Kendaraan lokal' },
    { title: 'Santap malam hangat khas pegunungan', detail: 'Menikmati hidangan tradisional hangat di dekat penginapan sebelum istirahat.', slot: 3, mobility: 'Di sekitar penginapan' },
    { title: 'Trekking bukit panorama pagi', detail: 'Berjalan ringan menelusuri punggungan bukit dengan udara pegunungan sejuk.', slot: 0, mobility: 'Jalan kaki' },
    { title: 'Kunjungan desa lereng & kopi lokal', detail: 'Mengenal kopi pegunungan dan kerajinan warga sekitar sebelum perjalanan pulang.', slot: 1, mobility: 'Kendaraan lokal' },
  ],
  budaya: [
    { title: 'Kunjungan situs sejarah utama', detail: 'Datang lebih pagi untuk menikmati arsitektur dan sejarah dengan suasana teduh.', slot: 0, mobility: 'Kendaraan sewa / jalan kaki' },
    { title: 'Jelajah kampung tradisi & lokakarya', detail: 'Menyusuri desa seni/kerajinan bersama pemandu atau mencoba karya tangan lokal.', slot: 1, mobility: 'Sepeda / mobil lokal' },
    { title: 'Sore di alun-alun & kawasan heritage', detail: 'Berjalan kaki menikmati bangunan klasik dan suasana sore setempat.', slot: 2, mobility: 'Jalan kaki / taksi lokal' },
    { title: 'Pasar malam & kuliner autentik', detail: 'Mencicipi hidangan legendaris daerah dan suasana malam yang hidup.', slot: 3, mobility: 'Jalan kaki / ojek lokal' },
    { title: 'Museum & galeri seni lokal', detail: 'Mendalami sejarah dan koleksi budaya khas kawasan setempat.', slot: 0, mobility: 'Transport dalam kota' },
    { title: 'Belanja kerajinan & oleh-oleh khas', detail: 'Singgah di pasar seni dan sentra produk kreatif sebelum kembali.', slot: 1, mobility: 'Kendaraan dalam kota' },
  ],
  bahari: [
    { title: 'Berlayar menuju gugusan pulau utama', detail: 'Keberangkatan pagi dari dermaga menuju teluk dan titik pantau laut terbaik.', slot: 0, mobility: 'Kapal / speed boat' },
    { title: 'Snorkeling & eksplorasi terumbu karang', detail: 'Sesi utama di perairan terumbu karang yang terlindung bersama pemandu.', slot: 1, mobility: 'Perahu wisata' },
    { title: 'Singgah pulau kecil & pantai pasir putih', detail: 'Berjalan di garis pantai pulau kecil dan berfoto di titik pandang bukit.', slot: 2, mobility: 'Kapal / jalan kaki' },
    { title: 'Santap malam tepi dermaga', detail: 'Menikmati malam tenang di kawasan pelabuhan setelah rangkaian aktivitas laut.', slot: 3, mobility: 'Area dermaga' },
    { title: 'Kunjungan laguna & spot penyu/karang', detail: 'Menyusuri perairan jernih di laguna lain dengan arus tenang.', slot: 0, mobility: 'Perahu wisata' },
    { title: 'Relaksasi tepi laut sebelum kembali', detail: 'Waktu santai di pesisir menikmati angin laut sebelum persiapan pulang.', slot: 1, mobility: 'Jalan kaki' },
  ],
  alam: [
    { title: 'Trekking pagi jalur alam utama', detail: 'Menyusuri jalur hijau dan pemandangan lembah saat udara masih segar.', slot: 0, mobility: 'Kendaraan sewa & jalan kaki' },
    { title: 'Eksplorasi air terjun / danau sekitar', detail: 'Menikmati panorama lanskap alam, beristirahat siang, dan bersantap lokal.', slot: 1, mobility: 'Transport darat lokal' },
    { title: 'Kafe panorama & sore santai di taman alam', detail: 'Minum kopi atau teh hangat menghadap pemandangan terbuka di sore hari.', slot: 2, mobility: 'Kendaraan lokal' },
    { title: 'Makan malam santai dekat penginapan', detail: 'Istirahat nyaman dengan pilihan kuliner sekitar akomodasi.', slot: 3, mobility: 'Jalan kaki' },
    { title: 'Susur kebun & desa agrowisata', detail: 'Mengenal perkebunan lokal dan aktivitas warga desa dataran tinggi.', slot: 0, mobility: 'Kendaraan area' },
    { title: 'Kunjungan pasar hasil bumi lokal', detail: 'Membeli buah segar atau suvenir alam sebelum akhir perjalanan.', slot: 1, mobility: 'Kendaraan lokal' },
  ],
  kuliner: [
    { title: 'Sarapan & jelajah pasar pagi legendaris', detail: 'Berburu jajanan tradisional, bubur/soto khas, dan kopi lokal sejak pagi.', slot: 0, mobility: 'Jalan kaki' },
    { title: 'Kawasan heritage & pusat kreatif kota', detail: 'Mengunjungi distrik ikonik bersejarah, galeri lokal, dan ruang publik.', slot: 1, mobility: 'Transport dalam kota' },
    { title: 'Kopi sore & sentra jajanan populer', detail: 'Singgah di kedai kopi pilihan serta kawasan pedestrian sore.', slot: 2, mobility: 'Jalan kaki / taksi daring' },
    { title: 'Tur kuliner malam & street food', detail: 'Menikmati beragam hidangan malam terfavorit di pusat kuliner kota.', slot: 3, mobility: 'Kendaraan dalam kota' },
    { title: 'Brunc & toko oleh-oleh khas daerah', detail: 'Mencicipi pastry/roti klasik setempat serta memilih buah tangan.', slot: 0, mobility: 'Kendaraan dalam kota' },
    { title: 'Eksplorasi taman kota & makan siang santai', detail: 'Menikmati suasana rindang kota sebelum melanjutkan agenda berikutnya.', slot: 1, mobility: 'Transport lokal' },
  ],
}

const LODGING_LIBRARY = {
  pantai: 'Penginapan tepi pantai dengan akses mudah ke dermaga/pesisir',
  gunung: 'Homestay lereng sejuk dengan akses keberangkatan dini hari',
  budaya: 'Guesthouse nyaman dekat kawasan cagar budaya & pusat kuliner',
  bahari: 'Resor dekat pelabuhan atau kabin liveaboard',
  alam: 'Penginapan bernuansa alam di sekitar area lembah/danau',
  kuliner: 'Hotel strategis dekat pusat kuliner & transportasi kota',
}

export function assignTimelineSchedule(activity, indexInDay = 0, destination = null, transport = '') {
  const fallbackSlot = DEFAULT_SLOTS[indexInDay % DEFAULT_SLOTS.length]
  const areaLabel = destination ? `${destination.area}, ${destination.province}` : 'area destinasi'
  const cleanDetail = String(activity.detail || activity.description || '').trim()
  const inferredTitle =
    activity.title && activity.title !== 'Rencana kegiatan'
      ? activity.title
      : cleanDetail
        ? cleanDetail.split(/[.!?]/)[0].trim().slice(0, 65)
        : `Aktivitas ${indexInDay + 1}`

  return enrichActivityProcedure(
    {
      ...activity,
      title: inferredTitle,
      startTime: activity.startTime || fallbackSlot.startTime,
      endTime: activity.endTime || fallbackSlot.endTime,
      timeSlot: activity.timeSlot || fallbackSlot.timeSlot,
      placeQuery: activity.placeQuery || (destination ? `${destination.name}, ${areaLabel}` : areaLabel),
      transportNote:
        activity.transportNote ||
        (transport === 'pribadi' ? 'Kendaraan pribadi (bensin & parkir)' : 'Transport lokal menuju titik aktivitas'),
      ...(activity.suggestedVisitMinutes != null ? { suggestedVisitMinutes: activity.suggestedVisitMinutes } : {}),
    },
    { stop: destination || {}, transport, destination },
  )
}

function activitiesFor(destination, dayCount, style = 'seimbang', prefs = {}) {
  const basePool = ACTIVITY_LIBRARY[destination.category] ?? ACTIVITY_LIBRARY.alam
  const extraPools = Array.isArray(prefs?.interests)
    ? prefs.interests.filter((id) => id !== destination.category && ACTIVITY_LIBRARY[id]).flatMap((id) => ACTIVITY_LIBRARY[id].slice(0, 3))
    : []
  const pool = [...basePool, ...extraPools]
  const perDayCount = dayCount > 7 ? 2 : style === 'santai' ? 2 : style === 'padat' ? 4 : 3
  const items = []
  const areaLabel = prefs?.destinationText || destination.area

  for (let day = 1; day <= dayCount; day += 1) {
    for (let idx = 0; idx < perDayCount; idx += 1) {
      const slot = style === 'santai' && idx === 1 ? DEFAULT_SLOTS[2] : DEFAULT_SLOTS[idx % DEFAULT_SLOTS.length]
      const poolIndex = ((day - 1) * perDayCount + idx) % pool.length
      const template = pool[poolIndex]
      const isFirst = day === 1 && idx === 0
      const isLastSlot = dayCount > 1 && day === dayCount && idx === perDayCount - 1
      const mobilityNote =
        prefs?.transport === 'pribadi' && /\b(?:sewa|rental|kendaraan lokal|kendaraan dalam kota|transport lokal)\b/i.test(template.mobility)
          ? 'Kendaraan pribadi (bensin & parkir)'
          : template.mobility

      items.push(
        enrichActivityProcedure(
          {
            day,
            title: isFirst
              ? `Tiba & mulai eksplorasi ${areaLabel}`
              : isLastSlot
                ? `Persiapan pulang & oleh-oleh ${areaLabel}`
                : template.title,
            startTime: slot.startTime,
            endTime: slot.endTime,
            timeSlot: slot.timeSlot,
            placeQuery: `${prefs?.destinationText || destination.name}, ${areaLabel}`,
            transportNote: mobilityNote,
            suggestedVisitMinutes: slot.minutes,
            detail: isFirst
              ? `Kedatangan di ${areaLabel}, orientasi rute penginapan, lalu ${template.detail.charAt(0).toLowerCase()}${template.detail.slice(1)}`
              : isLastSlot
                ? `Check-out penginapan, menikmati sajian lokal terakhir, dan menuju rute kepulangan dari ${areaLabel}.`
                : template.detail,
          },
          { stop: { ...destination, area: areaLabel }, transport: prefs?.transport, destination },
        ),
      )
    }
  }
  return items
}

function lodgingFor(destination, perPersonPerDay = 0, totalDays = 3, accommodationPref = '') {
  if (totalDays === 1 && accommodationPref !== 'ya') {
    return 'Tanpa menginap (rencana one day trip sesuai durasi Anda)'
  }
  if (accommodationPref === 'tidak') {
    return 'Akomodasi mandiri (sesuai pilihan Anda)'
  }
  if (perPersonPerDay > 0 && perPersonPerDay < 450000) {
    return `Homestay / guesthouse ramah anggaran di sekitar ${destination?.area || 'destinasi'}`
  }
  if (perPersonPerDay >= 1800000) {
    return `Hotel butik / resor nyaman di ${destination?.area || 'destinasi'} sesuai anggaran`
  }
  return LODGING_LIBRARY[destination?.category] ?? 'Penginapan lokal sesuai anggaran'
}

/**
 * Menyelaraskan rincian biaya per pemberhentian dan transport agar total estimasi
 * cocok dengan anggaran (`prefs.budget`) yang diinginkan user.
 */
export function calibrateCostsToUserBudget(itinerary) {
  if (!itinerary?.stops?.length) return itinerary
  const travellers = Math.max(1, Number(itinerary.prefs?.travellers) || 1)
  const totalDays = Math.max(1, Number(itinerary.totalDays || itinerary.prefs?.days) || 1)
  const targetBudget = Math.max(0, Number(itinerary.prefs?.budget) || 0)
  const accommodationPref = itinerary.prefs?.accommodation || ''
  const isPersonalVehicle = itinerary.prefs?.transport === 'pribadi'

  const rawTransportList = itinerary.stops.map((stop) => {
    const hours = Math.max(0.5, Number(stop.travelIn?.hours) || 2)
    return isPersonalVehicle ? Math.round(hours * 65000) : Math.round(hours * 85000 * travellers)
  })
  const rawStayList = itinerary.stops.map((stop) => Math.max(1, Math.round((Number(stop.cost) || 0) * travellers)))
  const rawTransportTotal = rawTransportList.reduce((sum, val) => sum + val, 0)
  const rawStayTotal = rawStayList.reduce((sum, val) => sum + val, 0)
  const rawGrandTotal = rawTransportTotal + rawStayTotal

  const perPersonPerDay = targetBudget > 0 ? targetBudget / travellers / totalDays : 0

  let stops
  if (targetBudget > 0 && rawGrandTotal > 0) {
    const scale = targetBudget / rawGrandTotal
    stops = itinerary.stops.map((stop, idx) => {
      const targetStopStay = Math.max(0, Math.round(rawStayList[idx] * scale))
      const calibratedPerPerson = Math.max(0, Math.round(targetStopStay / travellers))
      const dest = destinationById[stop.destinationId]
      return {
        ...stop,
        cost: calibratedPerPerson,
        transportCost: Math.max(0, Math.round(rawTransportList[idx] * scale)),
        lodging: lodgingFor(dest || stop, perPersonPerDay, totalDays, accommodationPref),
      }
    })

    const actualStay = stops.reduce((sum, stop) => sum + stop.cost * travellers, 0)
    const remainingForTransport = Math.max(0, targetBudget - actualStay)
    const allocatedTransport = stops.reduce((sum, stop) => sum + stop.transportCost, 0)
    const delta = remainingForTransport - allocatedTransport
    if (stops.length > 0 && delta !== 0) {
      stops[0] = {
        ...stops[0],
        transportCost: Math.max(0, stops[0].transportCost + delta),
      }
      const postSum = actualStay + stops.reduce((sum, stop) => sum + stop.transportCost, 0)
      if (postSum > targetBudget && stops[0].cost > 0) {
        const overflow = postSum - targetBudget
        stops[0].cost = Math.max(0, stops[0].cost - Math.ceil(overflow / travellers))
      }
    }
  } else {
    stops = itinerary.stops.map((stop, idx) => ({
      ...stop,
      transportCost: Number.isFinite(stop.transportCost) ? stop.transportCost : rawTransportList[idx],
    }))
  }

  stops = stops.map((stop, idx) => ({
    ...stop,
    transitGuide: normalizeTransitGuide(stop.transitGuide, {
      origin: idx === 0 ? itinerary.prefs?.origin : stops[idx - 1]?.area || stops[idx - 1]?.name,
      stop,
      transport: idx === 0 ? itinerary.prefs?.transport : stop.travelIn?.mode || itinerary.prefs?.transport,
      travellers,
    }),
  }))

  const next = { ...itinerary, stops }
  return { ...next, costs: recalcCosts(next) }
}

/** Hitung ulang total biaya setelah itinerary diedit. */
export function recalcCosts(itinerary) {
  const travellers = Math.max(1, Number(itinerary.prefs?.travellers) || 1)
  const isPersonalVehicle = itinerary.prefs?.transport === 'pribadi'
  const stay = itinerary.stops.reduce((sum, stop) => sum + (Number(stop.cost) || 0) * travellers, 0)
  const transport = itinerary.stops.reduce((sum, stop) => {
    if (Number.isFinite(stop.transportCost)) return sum + stop.transportCost
    const hours = stop.travelIn?.hours ?? 2
    return sum + (isPersonalVehicle ? hours * 65000 : hours * 85000 * travellers)
  }, 0)
  const total = Math.round(stay + transport)
  const targetBudget = Number(itinerary.prefs?.budget) || 0
  return {
    transport: Math.round(transport),
    stayAndActivities: Math.round(stay),
    total,
    perPerson: Math.round(total / travellers),
    ...(targetBudget > 0 ? { targetBudget } : {}),
  }
}
