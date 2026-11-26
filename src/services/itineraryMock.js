import { addDays, makeId } from '../lib/format.js'
import { destinationById } from '../data/destinations.js'
import { estimateLeg } from '../data/routes.js'
import { estimateBudget } from './recommendMock.js'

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
          mode: `Dari ${prefs.origin || 'titik awal'}, ${prefs.transport ?? 'pesawat'}`,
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
      activities: activitiesFor(destination, dayCount, prefs.travelStyle),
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
    { title: 'Eksplorasi pesisir pagi', detail: 'Menyusuri garis pantai dan titik pandang utama sebelum terik siang.', slot: 0, mobility: 'Jalan kaki / skuter' },
    { title: 'Aktivitas laut & snorkeling', detail: 'Berenang atau snorkeling di perairan jernih serta istirahat di tepi pantai.', slot: 1, mobility: 'Perahu lokal / pesisir' },
    { title: 'Kuliner senja tepi pantai', detail: 'Menikmati matahari terbenam dilanjutkan makan malam hidangan laut lokal.', slot: 2, mobility: 'Transport lokal area' },
  ],
  gunung: [
    { title: 'Pendakian titik pandang fajar', detail: 'Berangkat dini hari mengejar panorama gunung dan lautan awan.', slot: 0, mobility: 'Jeep / trekking pemandu' },
    { title: 'Istirahat & eksplorasi kaldera', detail: 'Sarapan hangat dilanjutkan menyusuri jalur alam di sekitar kawasan gunung.', slot: 1, mobility: 'Kendaraan area / jalan kaki' },
    { title: 'Relaksasi kaki gunung', detail: 'Pemulihan sore dan santap malam hangat khas daerah dataran tinggi.', slot: 2, mobility: 'Di sekitar penginapan' },
  ],
  budaya: [
    { title: 'Kunjungan situs budaya utama', detail: 'Datang lebih pagi untuk menikmati arsitektur candi/pura dengan suasana tenang.', slot: 0, mobility: 'Kendaraan sewa / jalan kaki' },
    { title: 'Jelajah kampung & kerajinan lokal', detail: 'Menyusuri kampung sekitar bersama pemandu atau mencoba lokakarya tradisi setempat.', slot: 1, mobility: 'Sepeda / mobil lokal' },
    { title: 'Pasar malam & kuliner tradisional', detail: 'Mencicipi hidangan autentik daerah pada sore hingga malam hari.', slot: 2, mobility: 'Jalan kaki / taksi lokal' },
  ],
  bahari: [
    { title: 'Keberangkatan dermaga & island hopping', detail: 'Berlayar menuju gugusan pulau utama dan titik pantau laut.', slot: 0, mobility: 'Kapal / speed boat' },
    { title: 'Menyelam atau snorkeling terumbu karang', detail: 'Sesi utama di perairan terumbu karang dan teluk terlindung bersama pemandu.', slot: 1, mobility: 'Perahu wisata' },
    { title: 'Singgah teluk & santai di dermaga', detail: 'Menikmati panorama senja dari dek kapal atau tepi dermaga sebelum makan malam.', slot: 2, mobility: 'Kapal / area dermaga' },
  ],
  alam: [
    { title: 'Trekking pagi jalur alam utama', detail: 'Menyusuri jalur hijau dan pemandangan bentang alam saat udara paling segar.', slot: 0, mobility: 'Kendaraan sewa & jalan kaki' },
    { title: 'Eksplorasi danau & titik konservasi', detail: 'Menikmati panorama lanskap alam, satwa endemik, dan istirahat siang.', slot: 1, mobility: 'Transport darat lokal' },
    { title: 'Sore tenang di kawasan sekitar', detail: 'Waktu bebas santai menikmati udara sore dan makan malam dekat penginapan.', slot: 2, mobility: 'Jalan kaki sekitar area' },
  ],
  kuliner: [
    { title: 'Sarapan & jelajah pasar pagi', detail: 'Berburu jajanan pasar tradisional dan kopi lokal sejak pagi.', slot: 0, mobility: 'Jalan kaki' },
    { title: 'Wisata kota tua & kawasan ikonik', detail: 'Mengunjungi kawasan kota bersejarah serta pusat kriya lokal.', slot: 1, mobility: 'Transport dalam kota' },
    { title: 'Tur kuliner malam legendaris', detail: 'Menikmati hidangan khas populer dan suasana malam kota.', slot: 2, mobility: 'Kendaraan dalam kota' },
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

export function assignTimelineSchedule(activity, indexInDay = 0, destination = null) {
  const fallbackSlot = DEFAULT_SLOTS[indexInDay % DEFAULT_SLOTS.length]
  const areaLabel = destination ? `${destination.area}, ${destination.province}` : 'area destinasi'
  const cleanDetail = String(activity.detail || activity.description || '').trim()
  const inferredTitle =
    activity.title && activity.title !== 'Rencana kegiatan'
      ? activity.title
      : cleanDetail
        ? cleanDetail.split(/[.!?]/)[0].trim().slice(0, 65)
        : `Aktivitas ${indexInDay + 1}`

  return {
    ...activity,
    title: inferredTitle,
    startTime: activity.startTime || fallbackSlot.startTime,
    endTime: activity.endTime || fallbackSlot.endTime,
    timeSlot: activity.timeSlot || fallbackSlot.timeSlot,
    placeQuery: activity.placeQuery || (destination ? `${destination.name}, ${areaLabel}` : areaLabel),
    transportNote: activity.transportNote || 'Transport lokal menuju titik aktivitas',
    ...(activity.suggestedVisitMinutes != null ? { suggestedVisitMinutes: activity.suggestedVisitMinutes } : {}),
  }
}

function activitiesFor(destination, dayCount, style = 'seimbang') {
  const pool = ACTIVITY_LIBRARY[destination.category] ?? ACTIVITY_LIBRARY.alam
  const perDayCount = dayCount > 7 ? 2 : style === 'santai' ? 2 : 3
  const items = []

  for (let day = 1; day <= dayCount; day += 1) {
    for (let idx = 0; idx < perDayCount; idx += 1) {
      const template = pool[(idx + day - 1) % pool.length]
      const slot = DEFAULT_SLOTS[idx % DEFAULT_SLOTS.length]
      items.push({
        day,
        title: day === 1 && idx === 0 ? `Tiba & check-in di ${destination.area}` : template.title,
        startTime: slot.startTime,
        endTime: slot.endTime,
        timeSlot: slot.timeSlot,
        placeQuery: `${destination.name}, ${destination.area}`,
        transportNote: template.mobility,
        suggestedVisitMinutes: slot.minutes,
        detail:
          day === 1 && idx === 0
            ? `Kedatangan di ${destination.area}, adaptasi rute sekitar penginapan, lalu ${template.detail.charAt(0).toLowerCase()}${template.detail.slice(1)}`
            : template.detail,
      })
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

  const rawTransportList = itinerary.stops.map((stop) =>
    Math.round(Math.max(0.5, Number(stop.travelIn?.hours) || 2) * 85000 * travellers),
  )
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

  const next = { ...itinerary, stops }
  return { ...next, costs: recalcCosts(next) }
}

/** Hitung ulang total biaya setelah itinerary diedit. */
export function recalcCosts(itinerary) {
  const travellers = Math.max(1, Number(itinerary.prefs?.travellers) || 1)
  const stay = itinerary.stops.reduce((sum, stop) => sum + (Number(stop.cost) || 0) * travellers, 0)
  const transport = itinerary.stops.reduce((sum, stop) => {
    if (Number.isFinite(stop.transportCost)) return sum + stop.transportCost
    return sum + (stop.travelIn?.hours ?? 2) * 85000 * travellers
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
