import { test } from 'node:test'
import assert from 'node:assert/strict'
import { destinationById } from '../../supabase/functions/_shared/catalog.js'
import { buildItinerary, recalcCosts } from '../../src/services/itineraryMock.js'
import { applyCustomDestinationToItinerary, generatedItinerary, resolveNearestCatalogDestination } from '../../src/services/aiPlanningAdapter.js'
import { appendCustomStop, removeStop } from '../../src/services/aiMock.js'
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsPlaceUrl, stripHtmlToText } from '../../src/services/googleMapsService.js'
import { buildFallbackMultimodalLeg, computeTripRoutePlan, formatDistanceLabel, formatDurationLabel, translateOsrmStep } from '../../src/services/routingService.js'
import { getLandmassForDestination, resolveOriginLocation } from '../../src/data/originCoordinates.js'

test('buildItinerary and generatedItinerary generate complete chronological daily schedules', () => {
  const prefs = {
    origin: 'Jakarta',
    days: 3,
    budget: 8000000,
    travellers: 2,
    transport: 'pesawat',
    travelStyle: 'seimbang',
    interests: ['budaya', 'alam'],
    promptText: 'Liburan santai budaya di Ubud',
  }

  const localPlan = buildItinerary({ prefs, selectIds: ['ubud-sawah'] })
  assert.ok(localPlan.stops[0].activities.length >= 6)
  assert.ok(localPlan.stops[0].activities.every((item) => Boolean(item.startTime && item.endTime && item.title)))
  assert.ok(Boolean(localPlan.stops[0].transitGuide?.departurePoint && localPlan.stops[0].transitGuide?.onlineTicketEstimate))
  assert.ok((localPlan.stops[0].transitGuide?.boardingProcedure?.length || 0) >= 2)
  assert.ok(localPlan.stops[0].activities.every((item) => Boolean(item.accessRoute && item.ticketInfo && item.procedureSteps?.length)))
  assert.notEqual(localPlan.stops[0].activities[0].title, 'Rencana kegiatan')

  const railTrip = buildItinerary({
    prefs: { origin: 'Jakarta', destinationText: 'Yogyakarta', days: 2, budget: 2500000, travellers: 2, transport: 'kereta', interests: ['budaya'] },
    selectIds: ['prambanan'],
  })
  assert.match(railTrip.stops[0].transitGuide.departurePoint, /Gambir|Pasar Senen/i)
  assert.match(railTrip.stops[0].transitGuide.onlineTicketEstimate, /Rp/i)

  const aiResponse = {
    totalDays: 3,
    activities: [
      { id: 'a1', day: 1, order: 1, destinationId: 'ubud-sawah', title: 'Sawah Tegallalang Pagi', startTime: '08:00', endTime: '10:30', timeSlot: 'pagi', placeQuery: 'Tegallalang, Gianyar', transportNote: 'Mobil sewa', description: 'Menyusuri terasering sawah pagi hari.', suggestedVisitMinutes: 150 },
      { id: 'a2', day: 2, order: 1, destinationId: 'ubud-sawah', description: 'Lokakarya ukir kayu tradisional.', suggestedVisitMinutes: 120 },
      { id: 'a3', day: 3, order: 1, destinationId: 'ubud-sawah', description: 'Pasar seni pagi sebelum pulang.', suggestedVisitMinutes: 90 },
    ],
    facts: { prices: null, openingHours: null, roadRoutes: null, distances: null, travelDurations: null },
  }

  const aiBuilt = generatedItinerary(aiResponse, prefs, ['ubud-sawah'])
  assert.equal(aiBuilt.stops[0].activities[0].title, 'Sawah Tegallalang Pagi')
  assert.equal(aiBuilt.stops[0].activities[0].startTime, '08:00')
  assert.equal(aiBuilt.stops[0].activities[1].startTime, '08:00')
  assert.ok(aiBuilt.stops[0].activities[1].title !== 'Rencana kegiatan')
})

test('translateOsrmStep and multimodal legs produce clear Indonesian directions', () => {
  assert.equal(translateOsrmStep({ maneuver: { type: 'turn', modifier: 'left' }, name: 'Jl. Raya Ubud' }, 'Ubud'), 'Belok kiri ke Jl./Rute Jl. Raya Ubud')
  assert.equal(translateOsrmStep({ maneuver: { type: 'roundabout', exit: 2 }, name: 'Jl. Bypass' }, 'Kintamani'), 'Masuk bundaran lalu ambil keluar ke-2 menuju Jl./Rute Jl. Bypass')
  assert.equal(stripHtmlToText('Turn <b>right</b> onto Jl. Merdeka<div>Pass the park</div>'), 'Turn right onto Jl. Merdeka · Pass the park')

  const origin = resolveOriginLocation('Jakarta')
  const ubud = destinationById['ubud-sawah']
  const leg = buildFallbackMultimodalLeg(
    { ...origin, label: 'Jakarta' },
    { label: ubud.name, area: ubud.area, province: ubud.province, lat: ubud.coordinates.lat, lng: ubud.coordinates.lng, landmass: getLandmassForDestination(ubud) },
  )
  assert.equal(leg.legType, 'flight')
  assert.ok(leg.steps.length === 3)
  assert.match(leg.steps[1].instruction, /Penerbangan antarpulau/)
  assert.ok(leg.path.length > 2)
})

test('computeTripRoutePlan aggregates multi-stop distance, duration and Google Maps links', async () => {
  const stops = [
    { id: 'ubud-0', name: destinationById['ubud-sawah'].name, destinationId: 'ubud-sawah', area: 'Gianyar', province: 'Bali', travelIn: { hours: 2.5, mode: 'Pesawat' }, destination: destinationById['ubud-sawah'] },
    { id: 'batur-1', name: destinationById['kintamani-batur'].name, destinationId: 'kintamani-batur', area: 'Bangli', province: 'Bali', travelIn: { hours: 1.5, mode: 'Darat' }, destination: destinationById['kintamani-batur'] },
  ]

  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: false, status: 503 })
  try {
    const plan = await computeTripRoutePlan({ originName: 'Jakarta', stops, travelMode: 'DRIVING' })
    assert.equal(plan.waypoints.length, 3)
    assert.equal(plan.legs.length, 2)
    assert.ok(plan.totalDistanceMeters > 900000)
    assert.ok(plan.totalDurationSeconds > 3600)
    assert.match(plan.fullGoogleMapsUrl, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/)
    assert.match(buildGoogleMapsPlaceUrl('Tegallalang, Bali', ubudCoords()), /google\.com\/maps\/search/)
    assert.match(buildGoogleMapsDirectionsUrl({ origin: 'Jakarta', destination: 'Ubud' }), /origin=Jakarta/)
    assert.equal(formatDistanceLabel(1520), '1,5 km')
    assert.equal(formatDurationLabel(5400), '1 jam 30 mnt')
  } finally {
    globalThis.fetch = originalFetch
  }
})

function ubudCoords() {
  return destinationById['ubud-sawah'].coordinates
}

test('budget alignment and custom destination routing match exact user wishes', async () => {
  const bandungPrefs = {
    origin: 'Jakarta',
    destinationId: '',
    destinationText: 'Bandung',
    days: 2,
    budget: 1500000,
    travellers: 2,
    transport: 'sewa',
    travelStyle: 'santai',
    interests: ['kuliner', 'alam'],
    promptText: 'Liburan kuliner santai 2 hari ke Bandung dari Jakarta berdua budget 1.500.000',
  }

  const anchor = resolveNearestCatalogDestination('Bandung')
  assert.ok(anchor?.id)

  const basePlan = buildItinerary({ prefs: bandungPrefs, selectIds: [anchor.id] })
  const customPlan = applyCustomDestinationToItinerary(basePlan, bandungPrefs)

  assert.equal(customPlan.title, 'Perjalanan ke Bandung')
  assert.equal(customPlan.stops[0].name, 'Bandung')
  assert.equal(customPlan.stops[0].isCustomDestination, true)
  assert.equal(customPlan.costs.total, 1500000, 'Total biaya itinerary harus cocok persis dengan budget user Rp 1.500.000')
  assert.equal(customPlan.costs.targetBudget, 1500000)

  const twoStops = buildItinerary({
    prefs: { ...bandungPrefs, destinationId: 'ubud-sawah', destinationText: '', budget: 4000000 },
    selectIds: ['ubud-sawah', 'borobudur'],
  })
  assert.equal(twoStops.costs.total, 4000000)
  const afterRemove = removeStop(twoStops, twoStops.stops[0].id)
  assert.ok(afterRemove.costs.total < 4000000, 'Hapus destinasi harus menurunkan total biaya sesuai sisa pemberhentian')
  assert.deepEqual(recalcCosts(customPlan).total, 1500000)

  const withAddedCustom = appendCustomStop(customPlan, 'Malang')
  assert.equal(withAddedCustom.stops.length, 2)
  assert.equal(withAddedCustom.stops[1].name, 'Malang')
  assert.equal(withAddedCustom.stops[1].isCustomDestination, true)
  assert.ok(withAddedCustom.stops[1].customCoordinates?.lat)
  assert.ok(withAddedCustom.stops[1].activities.length >= 4)

  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: false, status: 503 })
  try {
    const plan = await computeTripRoutePlan({
      originName: 'Jakarta',
      stops: customPlan.stops,
      travelMode: 'DRIVING',
    })
    assert.equal(plan.waypoints[1].label, 'Bandung')
    assert.ok(plan.totalDistanceMeters > 100000 && plan.totalDistanceMeters < 220000, 'Jarak Jakarta-Bandung realistis (~150km)')
    assert.equal(plan.legs[0].legType, 'road')
  } finally {
    globalThis.fetch = originalFetch
  }

  // Personal vehicle allocates per-vehicle fuel/toll without rental label or per-pax multiplier
  const groupSewa = buildItinerary({
    prefs: { origin: 'Jakarta', destinationText: 'Bandung', days: 2, budget: 0, travellers: 4, transport: 'sewa', interests: ['kuliner'] },
    selectIds: [anchor.id],
  })
  const groupPribadi = buildItinerary({
    prefs: { origin: 'Jakarta', destinationText: 'Bandung', days: 2, budget: 0, travellers: 4, transport: 'pribadi', interests: ['kuliner'] },
    selectIds: [anchor.id],
  })
  assert.ok(groupPribadi.costs.transport < groupSewa.costs.transport, 'Biaya bensin kendaraan pribadi untuk 4 orang lebih hemat daripada tarif sewa/tiket per orang')
  assert.match(groupPribadi.stops[0].travelIn.mode, /kendaraan pribadi \(bensin & tol\)/i)
  assert.ok(groupPribadi.stops[0].activities.every((a) => !/\bsewa\b/i.test(a.transportNote || '')))
})
