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
  assert.equal(result.itinerary.stops[0].cost, trip.stops[0].cost)
  assert.equal(trip.stops[0].activities[0].suggestedVisitMinutes, undefined)
  assert.equal(result.itinerary.revisions.length, 1)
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
