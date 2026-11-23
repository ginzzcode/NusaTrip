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
  const stops = chosen.map((destination, index) => {
    const dayCount = allocation[index]
    const startDay = cursor + 1
    const endDay = cursor + dayCount
    cursor = endDay

    const previous = index > 0 ? chosen[index - 1] : null
    const leg = previous
      ? estimateLeg(previous.id, destination.id)
      : { hours: 2.5, mode: `Dari titik awal, ${prefs.transport ?? 'pesawat'}` }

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
      activities: activitiesFor(destination, dayCount),
      lodging: lodgingFor(destination),
      cost: Math.round(estimateBudget(destination, dayCount, prefs.transport) * 0.86),
    }
  })

  const travellers = Math.max(1, Number(prefs.travellers) || 1)
  const transportCost = Math.round(
    stops.reduce((sum, stop) => sum + stop.travelIn.hours * 85000 * travellers, 0),
  )
  const subtotal = stops.reduce((sum, stop) => sum + stop.cost * travellers, 0)

  return {
    id: makeId('itinerary'),
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    title: titleFor(stops),
    startDate: start,
    endDate: addDays(start, totalDays - 1),
    totalDays,
    prefs: {
      origin: prefs.origin ?? '',
      budget: Number(prefs.budget) || 0,
      days: totalDays,
      travellers,
      transport: prefs.transport ?? 'pesawat',
      interests: prefs.interests ?? [],
      destinationId: prefs.destinationId ?? '',
    },
    stops,
    costs: {
      transport: transportCost,
      stayAndActivities: subtotal,
      total: subtotal + transportCost,
      perPerson: Math.round((subtotal + transportCost) / travellers),
    },
    revisions: [],
  }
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

const ACTIVITY_LIBRARY = {
  pantai: ['Berjalan di pantai sebelum sarapan', 'Snorkeling di titik dangkal', 'Menyusuri pulau dengan sepeda'],
  gunung: ['Pendakian sebelum fajar', 'Sarapan di titik pandang', 'Istirahat di kaki gunung'],
  budaya: ['Mengunjungi situs utama pagi hari', 'Mengikuti lokakarya kerajinan lokal', 'Menyusuri kampung dengan pemandu'],
  bahari: ['Berlayar ke titik snorkeling', 'Menyelam bersama pemandu', 'Makan siang di dek kapal'],
  alam: ['Menjelajah jalur alam bersama pemandu', 'Menyaksikan satwa di habitat aslinya', 'Menikmati sore di tepi danau'],
  kuliner: ['Menjelajah pasar pagi', 'Makan malam di warung lokal', 'Kelas memasak singkat'],
}

const LODGING_LIBRARY = {
  pantai: 'Losmen dekat pantai, kamar mandi dalam',
  gunung: 'Homestay lereng dengan air panas',
  budaya: 'Guesthouse di kawasan kota lama',
  bahari: 'Kabin kapal atau resor tepi dermaga',
  alam: 'Penginapan tepi danau',
  kuliner: 'Hotel kecil di pusat kota',
}

function activitiesFor(destination, dayCount) {
  const pool = ACTIVITY_LIBRARY[destination.category] ?? ACTIVITY_LIBRARY.alam
  const items = []
  for (let day = 1; day <= dayCount; day += 1) {
    items.push({
      day,
      title: day === 1 ? `Tiba di ${destination.area}` : pool[(day - 1) % pool.length],
      detail:
        day === 1
          ? `Kegiatan ringan setelah perjalanan. ${pool[0]}.`
          : pool[day % pool.length] + '.',
    })
  }
  return items
}

function lodgingFor(destination) {
  return LODGING_LIBRARY[destination.category] ?? 'Penginapan lokal'
}

/** Hitung ulang total biaya setelah itinerary diedit. */
export function recalcCosts(itinerary) {
  const travellers = itinerary.prefs.travellers || 1
  const stay = itinerary.stops.reduce((sum, stop) => sum + stop.cost * travellers, 0)
  const transport = itinerary.stops.reduce(
    (sum, stop) => sum + stop.travelIn.hours * 85000 * travellers,
    0,
  )
  return {
    transport: Math.round(transport),
    stayAndActivities: Math.round(stay),
    total: Math.round(stay + transport),
    perPerson: Math.round((stay + transport) / travellers),
  }
}
