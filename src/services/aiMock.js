import { assignTimelineSchedule, recalcCosts } from './itineraryMock.js'
import { estimateLeg } from '../data/routes.js'
import { destinationById } from '../data/destinations.js'
import { resolveOriginLocation } from '../data/originCoordinates.js'
import { addDays, makeId } from '../lib/format.js'
import { destinationForText, resolveNearestCatalogDestination } from './aiPlanningAdapter.js'

/**
 * Asisten sunting itinerary.
 *
 * Prototipe ini tidak memanggil model bahasa. Instruksi pengguna dicocokkan
 * dengan aturan lokal yang terbatas, dan hasilnya selalu berupa perubahan yang
 * bisa ditinjau sebelum diterapkan. Saat API AI tersedia, ganti `planRevision`.
 */
export const quickInstructions = [
  { id: 'calmer', label: 'Buat ritmenya lebih santai', prompt: 'Kurangi kegiatan berat dan beri waktu istirahat' },
  { id: 'cheaper', label: 'Turunkan biaya sekitar 15 persen', prompt: 'Ganti penginapan dengan opsi yang lebih hemat' },
  { id: 'food', label: 'Tambah kegiatan kuliner', prompt: 'Tambahkan satu sesi kuliner lokal di setiap kota' },
  { id: 'shorter', label: 'Kurangi satu hari', prompt: 'Padatkan itinerary menjadi lebih pendek' },
]

export function planRevision(itinerary, instruction) {
  const text = instruction.toLowerCase()
  const changes = []
  const next = structuredClone(itinerary)

  const wantsCheaper = /hemat|murah|turunkan|kurangi biaya|budget/.test(text)
  const wantsCalmer = /santai|rileks|ringan|tidak terlalu padat|pelan/.test(text)
  const wantsFood = /kuliner|makan|kebab|restoran|warung/.test(text)
  const wantsShorter = /pendek|kurangi hari|ringkas|padatkan/.test(text)
  const wantsLonger = /tambah hari|lebih lama|panjang/.test(text)

  if (!wantsCheaper && !wantsCalmer && !wantsFood && !wantsShorter && !wantsLonger) {
    return {
      ok: false,
      message:
        'Prototipe ini hanya mengenali permintaan sederhana seperti menurunkan biaya, membuat ritme lebih santai, menambah kuliner, atau mengubah durasi. Coba salah satu tombol di bawah.',
      changes: [],
    }
  }

  if (wantsCheaper) {
    next.stops = next.stops.map((stop) => {
      const saving = Math.round(stop.cost * 0.18)
      changes.push({
        target: stop.name,
        text: `Biaya ${stop.name} turun sekitar 18% dengan penginapan kelas hemat.`,
      })
      return { ...stop, cost: stop.cost - saving, lodging: 'Penginapan kelas hemat, kipas, kamar mandi luar' }
    })
  }

  if (wantsCalmer) {
    next.stops = next.stops.map((stop) => {
      const trimmed = stop.activities.slice(0, Math.max(1, stop.activities.length))
      changes.push({
        target: stop.name,
        text: `Kegiatan di ${stop.name} dipangkas menjadi satu sesi utama per hari.`,
      })
      return { ...stop, activities: trimmed.map((item) => ({ ...item, detail: `Versi santai: ${item.detail}` })) }
    })
  }

  if (wantsFood) {
    next.stops = next.stops.map((stop) => {
      changes.push({
        target: stop.name,
        text: `Satu sesi kuliner lokal ditambahkan di ${stop.area}.`,
      })
      return {
        ...stop,
        cost: stop.cost + 150000,
        activities: [
          ...stop.activities,
          { day: Math.max(1, (stop.endDay || 1) - (stop.startDay || 1) + 1), title: 'Naik kuliner lokal', detail: 'Menyusuri warung dan pasar malam bersama pemandu.' },
        ],
      }
    })
  }

  if (wantsShorter && next.stops.length > 1) {
    const removed = next.stops[next.stops.length - 1]
    next.stops = next.stops.slice(0, -1)
    next.totalDays = Math.max(1, next.totalDays - 1)
    changes.push({ target: removed.name, text: `${removed.name} dihapus dari rute.` })
  }

  if (wantsLonger) {
    const lastIndex = next.stops.length - 1
    next.stops = next.stops.map((stop, index) =>
      index === lastIndex ? { ...stop, endDay: stop.endDay + 1 } : stop,
    )
    next.totalDays += 1
    changes.push({ target: 'Durasi', text: 'Perjalanan ditambah satu hari di destinasi terakhir.' })
  }

  next.stops = renumber(next.stops, next.startDate, next.prefs)
  next.endDate = addDays(next.startDate, next.totalDays - 1)
  next.costs = recalcCosts(next)
  next.updatedAt = new Date().toISOString()
  next.revisions = [
    ...(next.revisions ?? []),
    { id: makeId('rev'), instruction, at: new Date().toISOString(), changes },
  ]

  return { ok: true, itinerary: next, changes }
}

function transportCostForLeg(legHours, prefs = {}) {
  const travellers = Math.max(1, Number(prefs?.travellers) || 1)
  if (prefs?.transport === 'pribadi') {
    return Math.round((legHours || 2) * 65000)
  }
  return Math.round((legHours || 2) * 85000 * travellers)
}

function renumber(stops, startDate = null, prefs = {}) {
  let cursor = 0
  return stops.map((stop, idx) => {
    const length = Math.max(1, (stop.endDay || 1) - (stop.startDay || 1) + 1)
    const startDay = cursor + 1
    cursor += length
    const prev = idx > 0 ? stops[idx - 1] : null
    const travelIn = prev
      ? estimateLeg(prev.destinationId, stop.destinationId)
      : idx === 0 && prefs?.origin
        ? {
            hours: stop.travelIn?.hours || 2.5,
            mode:
              prefs.transport === 'pribadi'
                ? `Dari ${prefs.origin}, kendaraan pribadi (bensin & tol)`
                : `Dari ${prefs.origin}, ${prefs.transport || 'pesawat'}`,
          }
        : stop.travelIn
    return {
      ...stop,
      startDay,
      endDay: cursor,
      date: startDate ? addDays(startDate, startDay - 1) : addDays(stop.date ?? new Date().toISOString().slice(0, 10), 0),
      travelIn,
    }
  })
}

/** Tambah destinasi baru ke itinerary dengan estimasi keterhubungan terdekat. */
export function appendStop(itinerary, destinationId) {
  const destination = destinationById[destinationId]
  if (!destination) return itinerary
  if (itinerary.stops.some((stop) => stop.destinationId === destinationId)) return itinerary

  const previous = itinerary.stops[itinerary.stops.length - 1]
  const leg = previous ? estimateLeg(previous.destinationId, destinationId) : { hours: 2.5, mode: 'Darat' }
  const next = structuredClone(itinerary)
  const startDay = (previous?.endDay ?? 0) + 1
  const transportPref = itinerary.prefs?.transport || ''
  const stopDays = Math.min(2, Math.max(1, Number(destination.daysIdeal) || 2))
  const dayActivities = []
  for (let d = 1; d <= stopDays; d += 1) {
    dayActivities.push(
      assignTimelineSchedule(
        {
          day: d,
          title: d === 1 ? `Tiba & orientasi di ${destination.area}` : `Eksplorasi utama ${destination.name}`,
          detail: d === 1 ? destination.tagline : destination.summary,
        },
        0,
        destination,
        transportPref,
      ),
      assignTimelineSchedule(
        {
          day: d,
          title: `Aktivitas sore & kuliner sekitar ${destination.area}`,
          detail: `Menikmati suasana lokal dan sajian khas di kawasan ${destination.area}.`,
        },
        1,
        destination,
        transportPref,
      ),
    )
  }

  next.stops.push({
    id: `${destinationId}-${next.stops.length}`,
    destinationId,
    name: destination.name,
    province: destination.province,
    area: destination.area,
    photo: destination.photo,
    alt: destination.alt,
    startDay,
    endDay: startDay + stopDays - 1,
    date: addDays(itinerary.startDate, startDay - 1),
    travelIn: leg,
    activities: dayActivities,
    lodging: `Penginapan nyaman di sekitar ${destination.area}`,
    cost: Math.round((destination.budgetFrom / 3) * stopDays * 0.86),
    transportCost: transportCostForLeg(leg.hours, itinerary.prefs),
  })
  next.totalDays = next.stops.reduce((sum, stop) => sum + (stop.endDay - stop.startDay + 1), 0)
  next.endDate = addDays(next.startDate, next.totalDays - 1)
  next.costs = recalcCosts(next)
  next.updatedAt = new Date().toISOString()
  return next
}

/** Tambah destinasi bebas (di luar daftar katalog) ke rute itinerary. */
export function appendCustomStop(itinerary, cityName) {
  const cleanName = String(cityName || '').trim()
  if (!cleanName) return itinerary
  const matchedCatalog = destinationForText(cleanName)
  if (matchedCatalog && cleanName.toLowerCase() === matchedCatalog.name.toLowerCase()) {
    return appendStop(itinerary, matchedCatalog.id)
  }

  const anchor = matchedCatalog || resolveNearestCatalogDestination(cleanName)
  const resolved = resolveOriginLocation(cleanName)
  const previous = itinerary.stops[itinerary.stops.length - 1]
  const leg = previous ? estimateLeg(previous.destinationId, anchor.id) : { hours: 2.5, mode: 'Darat' }
  const next = structuredClone(itinerary)
  const startDay = (previous?.endDay ?? 0) + 1
  const transportPref = itinerary.prefs?.transport || ''
  const stopDays = 2

  const activities = []
  for (let d = 1; d <= stopDays; d += 1) {
    activities.push(
      assignTimelineSchedule(
        {
          day: d,
          title: d === 1 ? `Tiba & jelajah pusat kota ${cleanName}` : `Eksplorasi ikon & kawasan populer ${cleanName}`,
          placeQuery: cleanName,
          detail: d === 1 ? `Kedatangan di ${cleanName}, orientasi rute penginapan dan eksplorasi awal.` : `Menyusuri sudut kota dan destinasi populer di sekitar ${cleanName}.`,
        },
        0,
        { ...anchor, name: cleanName, area: cleanName, province: resolved?.province || 'Indonesia' },
        transportPref,
      ),
      assignTimelineSchedule(
        {
          day: d,
          title: `Kuliner lokal & santai sore di ${cleanName}`,
          placeQuery: cleanName,
          detail: `Menikmati cita rasa hidangan khas setempat dan suasana sore di ${cleanName}.`,
        },
        1,
        { ...anchor, name: cleanName, area: cleanName, province: resolved?.province || 'Indonesia' },
        transportPref,
      ),
    )
  }

  next.stops.push({
    id: `custom-${next.stops.length}-${Date.now().toString(36)}`,
    destinationId: anchor.id,
    name: cleanName,
    province: resolved?.province || 'Indonesia',
    area: cleanName,
    photo: anchor.photo,
    alt: cleanName,
    isCustomDestination: true,
    customCoordinates: resolved ? { lat: resolved.lat, lng: resolved.lng } : null,
    landmass: resolved?.landmass,
    startDay,
    endDay: startDay + stopDays - 1,
    date: addDays(itinerary.startDate, startDay - 1),
    travelIn: leg,
    activities,
    lodging: `Penginapan pilihan di sekitar ${cleanName}`,
    cost: Math.round((anchor.budgetFrom / 3) * stopDays * 0.86),
    transportCost: transportCostForLeg(leg.hours, itinerary.prefs),
  })
  next.totalDays = next.stops.reduce((sum, stop) => sum + (stop.endDay - stop.startDay + 1), 0)
  next.endDate = addDays(next.startDate, next.totalDays - 1)
  next.costs = recalcCosts(next)
  next.updatedAt = new Date().toISOString()
  return next
}

export function removeStop(itinerary, stopId) {
  if (itinerary.stops.length <= 1) return itinerary
  const next = structuredClone(itinerary)
  next.stops = renumber(next.stops.filter((stop) => stop.id !== stopId), next.startDate, next.prefs)
  next.totalDays = next.stops.reduce((sum, stop) => sum + (stop.endDay - stop.startDay + 1), 0)
  next.endDate = addDays(next.startDate, next.totalDays - 1)
  next.costs = recalcCosts(next)
  next.updatedAt = new Date().toISOString()
  return next
}
