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
