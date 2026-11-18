import { recalcCosts } from './itineraryMock'
import { estimateLeg } from '../data/routes'
import { destinationById } from '../data/destinations'
import { addDays, makeId } from '../lib/format'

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
          { day: stop.activities.length, title: 'Naik kuliner lokal', detail: 'Menyusuri warung dan pasar malam bersama pemandu.' },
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

  next.stops = renumber(next.stops)
  next.startDate = next.startDate
  next.endDate = addDays(next.startDate, next.totalDays - 1)
  next.costs = recalcCosts(next)
  next.updatedAt = new Date().toISOString()
  next.revisions = [
    ...(next.revisions ?? []),
    { id: makeId('rev'), instruction, at: new Date().toISOString(), changes },
  ]

  return { ok: true, itinerary: next, changes }
}

function renumber(stops) {
  let cursor = 0
  return stops.map((stop) => {
    const length = stop.endDay - stop.startDay + 1
    const startDay = cursor + 1
    cursor += length
    return { ...stop, startDay, endDay: cursor, date: addDays(stop.date ?? new Date().toISOString().slice(0, 10), 0) }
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
  next.stops.push({
    id: `${destinationId}-${next.stops.length}`,
    destinationId,
    name: destination.name,
    province: destination.province,
    area: destination.area,
    photo: destination.photo,
    alt: destination.alt,
    startDay,
    endDay: startDay + 1,
    date: addDays(itinerary.startDate, startDay - 1),
    travelIn: leg,
    activities: [{ day: 1, title: `Tiba di ${destination.area}`, detail: destination.tagline }],
    lodging: 'Penginapan lokal, belum dipilih',
    cost: destination.budgetFrom * 2,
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
  next.stops = renumber(next.stops.filter((stop) => stop.id !== stopId))
  next.totalDays = next.stops.reduce((sum, stop) => sum + (stop.endDay - stop.startDay + 1), 0)
  next.endDate = addDays(next.startDate, next.totalDays - 1)
  next.costs = recalcCosts(next)
  next.updatedAt = new Date().toISOString()
  return next
}
