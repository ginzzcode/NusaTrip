import { test } from 'node:test'
import assert from 'node:assert/strict'
import { currentActivities, reviewAIProposal } from '../../src/services/aiItineraryAdapter.js'
import { tripActivities } from '../../supabase/functions/_shared/ai/services.js'

const itinerary = () => ({ totalDays: 1, stops: [{ id: 'ubud-0', destinationId: 'ubud-sawah', startDay: 1, endDay: 1, cost: 150000,
  activities: [{ day: 1, title: 'Pertama', detail: 'Budaya' }, { day: 1, title: 'Kedua', detail: 'Istirahat' }] }] })

test('frontend and server legacy activity projection agree', () => {
  const trip = itinerary()
  assert.deepEqual(currentActivities(trip), tripActivities({ stops: trip.stops, total_days: trip.totalDays }))
})

test('review maps only changed activity and preserves unrelated activity object and cost', () => {
  const trip = itinerary()
  const base = currentActivities(trip)
  const proposed = structuredClone(base)
  proposed.activities[0].suggestedVisitMinutes = 30
  const result = reviewAIProposal(trip, { requiresConfirmation: true, base, proposed, changes: [{ type: 'update', activityId: base.activities[0].id, reason: 'Santai' }] }, 'Santai')
  assert.equal(result.itinerary.stops[0].activities[1], trip.stops[0].activities[1])
  assert.equal(result.itinerary.stops[0].activities[0].title, 'Pertama')
  assert.equal(result.itinerary.stops[0].activities[0].detail, 'Budaya')
  assert.equal(result.itinerary.stops[0].cost, trip.stops[0].cost)
  assert.equal(trip.stops[0].activities[0].suggestedVisitMinutes, undefined)
  assert.equal(result.itinerary.revisions.length, 1)
  assert.equal(result.changes[0].target, 'Hari 1 · Pertama')
  assert.equal(result.changes[0].actionLabel, 'Diubah')
})

test('review preserves untouched sibling titles on renumber and applies tripUpdates cleanly', () => {
  const trip = {
    totalDays: 2,
    startDate: '2026-12-01',
    endDate: '2026-12-02',
    prefs: { origin: 'Jakarta', travellers: 2, transport: 'pesawat', budget: 4000000 },
    stops: [
      {
        id: 'ubud-0',
        destinationId: 'ubud-sawah',
        name: 'Ubud',
        startDay: 1,
        endDay: 2,
        lodging: 'Villa Ubud',
        cost: 500000,
        transportCost: 400000,
        activities: [
          { day: 1, title: 'Sarapan Pagi', detail: 'Bubur lokal', startTime: '08:00', endTime: '09:30', timeSlot: 'pagi' },
          { day: 1, title: 'Sawah Tegallalang', detail: 'Jalan santai', startTime: '10:30', endTime: '12:30', timeSlot: 'siang' },
          { day: 2, title: 'Pasar Seni', detail: 'Belanja kerajinan', startTime: '09:00', endTime: '11:00', timeSlot: 'pagi' },
        ],
      },
    ],
  }
  const base = currentActivities(trip)
  const proposed = {
    totalDays: 3,
    activities: [
      { ...base.activities[1], order: 1 },
      base.activities[2],
      {
        id: 'ai-add-3-1',
        day: 3,
        order: 1,
        destinationId: 'ubud-sawah',
        title: 'Kopi Santai Ubud',
        startTime: '09:00',
        endTime: '11:00',
        timeSlot: 'pagi',
        description: 'Ngopi santai sebelum pulang.',
        suggestedVisitMinutes: 120,
      },
    ],
  }
  const res = reviewAIProposal(trip, {
    requiresConfirmation: true,
    base,
    proposed,
    tripUpdates: {
      totalDays: 3,
      costFactor: 0.85,
      lodgingUpdates: [{ stopId: 'ubud-0', lodging: 'Guesthouse Hemat Ubud' }],
    },
    changes: [
      { type: 'remove', activityId: base.activities[0].id, reason: 'Buat pagi lebih santai' },
      { type: 'update', activityId: base.activities[1].id, reason: 'Menyesuaikan urutan kegiatan pada hari tersebut.' },
      { type: 'add', activity: proposed.activities[2], reason: 'Tambah hari santai di Ubud' },
    ],
  }, 'Tambah 1 hari santai dan hemat biaya')
  assert.equal(res.itinerary.totalDays, 3)
  assert.equal(res.itinerary.endDate, '2026-12-03')
  assert.equal(res.itinerary.stops[0].lodging, 'Guesthouse Hemat Ubud')
  assert.equal(res.itinerary.stops[0].activities[0].title, 'Sawah Tegallalang')
  assert.equal(res.itinerary.stops[0].activities[2].title, 'Kopi Santai Ubud')
  assert.ok(!res.changes.some((c) => c.target.includes(':activity:')))
})

test('review maps explicit AI changes even when LLM specifies a nearby catalog destinationId on that day', () => {
  const trip = itinerary()
  const base = currentActivities(trip)
  const added = {
    id: 'ai-add-1-nearby',
    day: 1,
    order: 3,
    destinationId: 'tanah-lot',
    title: 'Senja di Tanah Lot',
    description: 'Melihat matahari terbenam di pesisir Tabanan.',
    suggestedVisitMinutes: 90,
  }
  const proposed = { totalDays: 1, activities: [...base.activities, added] }
  const res = reviewAIProposal(trip, {
    requiresConfirmation: true,
    base,
    proposed,
    changes: [{ type: 'add', activity: added, reason: 'Tambahkan kunjungan sore ke Tanah Lot.' }],
  }, 'Tambahkan kunjungan ke Tanah Lot')
  assert.equal(res.itinerary.stops[0].activities.length, 3)
  assert.equal(res.itinerary.stops[0].activities[2].title, 'Senja di Tanah Lot')
})

test('review rejects stale local state and unsupported cross-block edits', () => {
  const trip = itinerary()
  const base = currentActivities(trip)
  const proposal = { requiresConfirmation: true, base, proposed: structuredClone(base), changes: [] }
  const stale = itinerary()
  stale.stops[0].activities[0].title = 'Changed'
  assert.throws(() => reviewAIProposal(stale, proposal, 'x'), /Itinerary berubah/)
  proposal.proposed.activities[0].destinationId = 'borobudur'
  assert.throws(() => reviewAIProposal(trip, proposal, 'x'), /lintas blok/)
})

test('review applies real budget saving and duration reduction instructions when requested', () => {
  const twoDayTrip = {
    totalDays: 2,
    startDate: '2026-12-01',
    endDate: '2026-12-02',
    prefs: { origin: 'Jakarta', travellers: 2 },
    stops: [
      {
        id: 'ubud-0',
        destinationId: 'ubud-sawah',
        name: 'Ubud',
        startDay: 1,
        endDay: 2,
        lodging: 'Hotel Nyaman Ubud',
        cost: 400000,
        transportCost: 300000,
        activities: [
          { day: 1, title: 'Sawah Pagi', detail: 'Tegallalang' },
          { day: 2, title: 'Pasar Ubud', detail: 'Kerajinan' },
        ],
      },
    ],
  }
  const base2 = currentActivities(twoDayTrip)
  const calmProp = {
    requiresConfirmation: true,
    base: base2,
    proposed: structuredClone(base2),
    changes: [{ type: 'update', activityId: base2.activities[0].id, reason: 'Opsi hemat' }],
  }
  const cheaper = reviewAIProposal(twoDayTrip, calmProp, 'Turunkan biaya sekitar 15 persen')
  assert.ok(cheaper.itinerary.stops[0].cost < twoDayTrip.stops[0].cost)
  assert.match(cheaper.itinerary.stops[0].lodging, /Opsi hemat/)
  assert.ok(cheaper.itinerary.costs.total < 400000 * 2 + 300000)

  const shorter = reviewAIProposal(twoDayTrip, calmProp, 'Kurangi satu hari')
  assert.equal(shorter.itinerary.totalDays, 1)
  assert.equal(shorter.itinerary.endDate, '2026-12-01')
  assert.equal(shorter.itinerary.stops[0].activities.length, 1)
})

test('review applies tripUpdates.title, travellers, stopRenames, and switches transport to pribadi', () => {
  const sourceTrip = {
    id: 'trip-switch-pribadi',
    title: 'Liburan Awal',
    totalDays: 1,
    startDate: '2026-12-01',
    endDate: '2026-12-01',
    prefs: { origin: 'Jakarta', travellers: 2, transport: 'sewa', interests: ['kuliner'] },
    stops: [
      {
        id: 'ubud-0',
        destinationId: 'ubud-sawah',
        name: 'Ubud',
        area: 'Gianyar',
        province: 'Bali',
        startDay: 1,
        endDay: 1,
        travelIn: { hours: 2, mode: 'Dari Jakarta, sewa' },
        lodging: 'Hotel Pusat Kota',
        cost: 500000,
        transportCost: 350000,
        activities: [
          { day: 1, title: 'Wisata Kuliner', detail: 'Makan siang khas', transportNote: 'Sewa mobil harian' },
        ],
      },
    ],
  }
  const base = currentActivities(sourceTrip)
  const proposal = {
    requiresConfirmation: true,
    base,
    proposed: structuredClone(base),
    changes: [],
    tripUpdates: {
      title: 'Liburan Santai Bandung',
      travellers: 4,
      transport: 'pribadi',
      stopRenames: [{ stopId: 'ubud-0', name: 'Bandung Raya' }],
    },
  }

  const res = reviewAIProposal(sourceTrip, proposal, 'Ubah ke kendaraan pribadi, ganti ke Bandung berempat')
  assert.equal(res.itinerary.title, 'Liburan Santai Bandung')
  assert.equal(res.itinerary.prefs.travellers, 4)
  assert.equal(res.itinerary.prefs.transport, 'pribadi')
  assert.equal(res.itinerary.stops[0].name, 'Bandung Raya')
  assert.match(res.itinerary.stops[0].travelIn.mode, /kendaraan pribadi/i)
  assert.match(res.itinerary.stops[0].activities[0].transportNote, /Kendaraan pribadi/i)
  assert.doesNotMatch(res.itinerary.stops[0].activities[0].transportNote, /Sewa/i)
  assert.ok(res.changes.some((c) => c.target === 'Judul Perjalanan'))
  assert.ok(res.changes.some((c) => c.target === 'Jumlah Peserta'))
  assert.ok(res.changes.some((c) => c.target === 'Tujuan · Bandung Raya'))
  assert.ok(res.changes.some((c) => c.target === 'Transportasi Utama'))
})
