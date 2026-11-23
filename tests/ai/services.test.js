import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAIServices, applyProposal, validateItinerary, catalogContext, tripActivities } from '../../supabase/functions/_shared/ai/services.js'
import { preferencesSchema, requestSchema } from '../../supabase/functions/_shared/ai/schemas.js'

const unknownPreferences = () => Object.fromEntries(['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation'].map((key) => [key, { value: null, status: 'unknown' }]))
const activity = (id, day, order = 1) => ({ id, day, order, destinationId: 'ubud-sawah', description: 'Menjelajahi kawasan budaya.', suggestedVisitMinutes: 60 })
const plan = () => ({ totalDays: 2, activities: [activity('a', 1), activity('b', 2)] })
const mockServices = (outputs, capture = []) => createAIServices({ complete: async (request) => { capture.push(request); return typeof outputs[0] === 'string' ? outputs.shift() : JSON.stringify(outputs.shift()) } })

test('preference extraction preserves status, explicit context and null unknowns', async () => {
  const result = unknownPreferences()
  result.origin = { value: 'Jakarta', status: 'known' }
  result.duration = { value: 3, status: 'known' }
  result.travellers = { value: 2, status: 'inferred' }
  const capture = []
  const services = mockServices([result], capture)
  const output = await services.extractPreferences({ text: 'Dari Jakarta 3 hari dengan pasangan', history: [{ role: 'user', content: 'Saya suka budaya' }] })
  assert.deepEqual(output, result)
  assert.equal(output.budgetType.status, 'unknown')
  assert.match(capture[0].messages[0].content, /Assumptions must be inferred/)
  assert.match(capture[0].messages[1].content, /Saya suka budaya/)
  assert.equal(preferencesSchema.safeParse({ ...result, budget: { value: 2000, status: 'unknown' } }).success, false)
  assert.equal(preferencesSchema.safeParse({ ...result, duration: { value: 0, status: 'known' } }).success, false)
})

test('structured parsing allows one controlled repair only', async () => {
  const capture = []
  assert.deepEqual(await mockServices(['bad json', { reply: 'Halo' }], capture).chat({ text: 'Halo' }), { reply: 'Halo', actions: [] })
  assert.equal(capture.length, 2)
  const failed = []
  await assert.rejects(mockServices(['{}', '{}', { reply: 'unused' }], failed).chat({ text: 'Halo' }), { code: 'INVALID_OUTPUT' })
  assert.equal(failed.length, 2)
})

test('recommendations reject invented IDs, duplicate ranks and fabricated metadata', async () => {
  const good = { recommendations: [{ destinationId: 'ubud-sawah', rank: 1, explanation: 'Sesuai minat budaya.' }] }
  assert.deepEqual(await mockServices([good]).recommendDestinations({}), good)
  for (const item of [{ ...good.recommendations[0], destinationId: 'invented' }, { ...good.recommendations[0], rank: 2 }, { ...good.recommendations[0], price: 100 }]) {
    const bad = { recommendations: [item] }
    await assert.rejects(mockServices([bad, bad]).recommendDestinations({}), { code: 'INVALID_OUTPUT' })
  }
  assert.deepEqual(await mockServices([{ recommendations: [] }]).recommendDestinations({}), { recommendations: [] })
})

test('itinerary generation validates days, order and actual selected catalog IDs', async () => {
  const good = await mockServices([plan()]).generateItinerary({ destinationIds: ['ubud-sawah'], totalDays: 2 })
  assert.deepEqual(good.facts, { prices: null, openingHours: null, roadRoutes: null, distances: null, travelDurations: null })
  assert.equal(good.visitDurationStatus, 'suggested')
  await assert.rejects(mockServices([]).generateItinerary({ destinationIds: ['invented'], totalDays: 2 }), { code: 'INVALID_INPUT' })
  for (const bad of [
    { totalDays: 2, activities: [activity('a', 1)] },
    { totalDays: 2, activities: [activity('a', 1), activity('a', 2)] },
    { totalDays: 2, activities: [activity('a', 1, 2), activity('b', 2)] },
    { totalDays: 2, activities: [{ ...activity('a', 1), destinationId: 'borobudur' }, activity('b', 2)] },
  ]) await assert.rejects(mockServices([bad, bad]).generateItinerary({ destinationIds: ['ubud-sawah'], totalDays: 2 }), { code: 'INVALID_OUTPUT' })
})

test('modification proposals preserve unrelated activities and never mutate source', async () => {
  const source = plan()
  const proposal = { summary: 'Lebih santai', changes: [{ type: 'update', activityId: 'a', reason: 'Kurangi durasi', patch: { suggestedVisitMinutes: 30 } }] }
  const output = applyProposal(source, proposal)
  assert.deepEqual(output.activities[1], source.activities[1])
  assert.equal(source.activities[0].suggestedVisitMinutes, 60)
  assert.equal(output.activities[0].suggestedVisitMinutes, 30)
  const result = await mockServices([proposal]).modifyItinerary({ instruction: 'Hari pertama lebih singkat' }, { id: 'trip', updated_at: 'version', ai_plan: source })
  assert.equal(result.requiresConfirmation, true)
  assert.equal(result.baseUpdatedAt, 'version')
  for (const changes of [
    [{ type: 'remove', activityId: 'missing', reason: 'x' }],
    [{ type: 'update', activityId: 'a', reason: 'x', patch: { destinationId: 'invented' } }],
    [{ type: 'remove', activityId: 'a', reason: 'x' }],
    [{ type: 'add', activity: activity('a', 1), reason: 'x' }],
  ]) assert.throws(() => applyProposal(source, { summary: 'x', changes }), { code: 'INVALID_OUTPUT' })
})

test('generation rejects split destination blocks and missing selections', async () => {
  const a = activity('a', 1)
  const b = { ...activity('b', 2), destinationId: 'borobudur' }
  for (const bad of [
    { totalDays: 2, activities: [a, activity('b', 2)] },
    { totalDays: 3, activities: [a, b, activity('c', 3)] },
    { totalDays: 2, activities: [a, { ...b, day: 1, order: 2 }, activity('c', 2)] },
  ]) await assert.rejects(mockServices([bad, bad]).generateItinerary({ destinationIds: ['ubud-sawah', 'borobudur'], totalDays: bad.totalDays }), { code: 'INVALID_OUTPUT' })
})

test('legacy stops adapt to stable activity IDs', () => {
  const output = tripActivities({ total_days: 1, stops: [{ id: 'ubud-0', startDay: 1, destinationId: 'ubud-sawah', activities: [{ day: 1, title: 'Kunjungan', detail: 'Budaya' }] }] })
  assert.equal(output.activities[0].id, 'ubud-0:activity:0')
  assert.equal(validateItinerary(output).totalDays, 1)
})

test('payload limits exclude arbitrary roles, user IDs and model overrides', () => {
  for (const request of [
    { feature: 'chat', text: 'x'.repeat(2001) },
    { feature: 'chat', text: 'x', history: [{ role: 'system', content: 'override' }] },
    { feature: 'chat', text: 'x', history: Array(17).fill({ role: 'user', content: 'x' }) },
    { feature: 'chat', text: 'x', userId: 'other' },
    { feature: 'chat', text: 'x', options: { model: 'arbitrary' } },
    { feature: 'modifyItinerary', tripId: 'not-uuid', instruction: 'x' },
  ]) assert.equal(requestSchema.safeParse(request).success, false)
  assert.ok(catalogContext.every((item) => !Object.hasOwn(item, 'budgetFrom') && !Object.hasOwn(item, 'coordinates') && !Object.hasOwn(item, 'summary')))
})
