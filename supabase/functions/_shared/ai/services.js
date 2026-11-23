import { destinationList } from '../catalog.js'
import { AIError } from './errors.js'
import { chatSchema, itinerarySchema, modificationsSchema, preferencesSchema, recommendationsSchema } from './schemas.js'
import { featurePrompts, systemPrompt } from './prompts.js'

// Deliberately omit illustrative prices, prose with unverified schedules, and coordinates from model context.
export const catalogContext = destinationList.map(({ id, name, province, area, category, interests, tags }) => ({ id, name, province, area, category, interests, tags }))
const catalogIds = new Set(catalogContext.map((item) => item.id))
const requireId = (id, allowed = catalogIds) => { if (!allowed.has(id)) throw new AIError('INVALID_OUTPUT') }

export function validateItinerary(value, allowed = catalogIds) {
  const result = itinerarySchema.safeParse(value)
  if (!result.success) throw new AIError('INVALID_OUTPUT')
  const plan = result.data
  const ids = new Set()
  for (const activity of plan.activities) {
    requireId(activity.destinationId, allowed)
    if (ids.has(activity.id) || activity.day > plan.totalDays) throw new AIError('INVALID_OUTPUT')
    ids.add(activity.id)
  }
  for (let day = 1; day <= plan.totalDays; day += 1) {
    const orders = plan.activities.filter((a) => a.day === day).map((a) => a.order).sort((a, b) => a - b)
    if (!orders.length || orders.some((order, i) => order !== i + 1)) throw new AIError('INVALID_OUTPUT')
  }
  return plan
}

export function applyProposal(base, proposal) {
  const parsed = modificationsSchema.safeParse(proposal)
  if (!parsed.success) throw new AIError('INVALID_OUTPUT')
  const original = validateItinerary(base)
  const activities = new Map(original.activities.map((a) => [a.id, { ...a }]))
  const touched = new Set()
  for (const change of parsed.data.changes) {
    const id = change.type === 'add' ? change.activity.id : change.activityId
    if (touched.has(id)) throw new AIError('INVALID_OUTPUT')
    touched.add(id)
    if (change.type === 'add') {
      if (activities.has(id)) throw new AIError('INVALID_OUTPUT')
      activities.set(id, change.activity)
    } else {
      if (!activities.has(id)) throw new AIError('INVALID_OUTPUT')
      if (change.type === 'remove') activities.delete(id)
      else activities.set(id, { ...activities.get(id), ...change.patch })
    }
  }
  return validateItinerary({ totalDays: original.totalDays, activities: [...activities.values()] })
}

export function tripActivities(trip) {
  if (trip.ai_plan) {
    const result = validateItinerary(trip.ai_plan)
    if (JSON.stringify(result).length > 40000) throw new AIError('INVALID_INPUT')
    return result
  }
  if (!Array.isArray(trip.stops) || trip.stops.length > 30) throw new AIError('INVALID_INPUT')
  const activities = []
  for (const stop of trip.stops || []) {
    for (const [index, item] of (stop.activities || []).entries()) {
      if (activities.length >= 120) throw new AIError('INVALID_INPUT')
      const absoluteDay = stop.startDay + (item.day || 1) - 1
      activities.push({ id: `${stop.id}:activity:${index}`, day: absoluteDay,
        order: activities.filter((a) => a.day === absoluteDay).length + 1,
        destinationId: stop.destinationId, description: `${item.title}. ${item.detail || ''}`,
        suggestedVisitMinutes: item.suggestedVisitMinutes || 60 })
    }
  }
  const result = validateItinerary({ totalDays: trip.total_days, activities })
  if (JSON.stringify(result).length > 40000) throw new AIError('INVALID_INPUT')
  return result
}

export function createAIServices(client) {
  async function structured(feature, input, schema, validate = (v) => v, options = {}) {
    const catalog = feature === 'extractPreferences' ? [] : feature === 'generateItinerary' ? catalogContext.filter((item) => input.destinationIds.includes(item.id)) : catalogContext
    const messages = [
      { role: 'system', content: `${systemPrompt}\n${featurePrompts[feature]}` },
      { role: 'user', content: JSON.stringify({ taskData: input, catalog }) },
    ]
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await client.complete({ messages, json: true, ...options })
      try {
        const parsed = schema.safeParse(JSON.parse(raw))
        if (!parsed.success) {
          console.warn('AI schema mismatch', feature, parsed.error.issues.map((issue) => issue.path.join('.')).join(','))
          throw new AIError('INVALID_OUTPUT')
        }
        return validate(parsed.data)
      } catch (error) {
        if (error instanceof AIError && error.code !== 'INVALID_OUTPUT') throw error
        if (attempt === 1) throw new AIError('INVALID_OUTPUT')
        // One repair, without forwarding validation internals or provider errors.
        messages.push({ role: 'assistant', content: raw.slice(0, 24000) },
          { role: 'user', content: 'The previous JSON failed validation. Return a corrected JSON object matching the original contract and catalog. Every preference field is an object with value and status. Unknown fields must be {"value":null,"status":"unknown"}, not an object containing null members or an empty array. Do not add facts or fields.' })
      }
    }
  }
  return {
    chat: (input) => structured('chat', input, chatSchema, undefined, input.options),
    extractPreferences: (input) => structured('extractPreferences', input, preferencesSchema, undefined, input.options),
    recommendDestinations: (input) => structured('recommendDestinations', input, recommendationsSchema, (output) => {
      const ids = new Set()
      output.recommendations.sort((a, b) => a.rank - b.rank).forEach((item, i) => {
        requireId(item.destinationId)
        if (ids.has(item.destinationId) || item.rank !== i + 1) throw new AIError('INVALID_OUTPUT')
        ids.add(item.destinationId)
      })
      return output
    }, input.options),
    generateItinerary: async (input) => {
      for (const id of input.destinationIds) if (!catalogIds.has(id)) throw new AIError('INVALID_INPUT')
      return structured('generateItinerary', input, itinerarySchema, (output) => {
        if (output.totalDays !== input.totalDays) throw new AIError('INVALID_OUTPUT')
        const seen = new Set()
        let previous = null
        for (let day = 1; day <= output.totalDays; day += 1) {
          const ids = new Set(output.activities.filter((a) => a.day === day).map((a) => a.destinationId))
          if (ids.size !== 1) throw new AIError('INVALID_OUTPUT')
          const id = [...ids][0]
          if (id !== previous && seen.has(id)) throw new AIError('INVALID_OUTPUT')
          seen.add(id)
          previous = id
        }
        if (input.destinationIds.some((id) => !seen.has(id))) throw new AIError('INVALID_OUTPUT')
        return { ...validateItinerary(output, new Set(input.destinationIds)), facts: { prices: null, openingHours: null, roadRoutes: null, distances: null, travelDurations: null }, visitDurationStatus: 'suggested' }
      }, input.options)
    },
    modifyItinerary: (input, trip) => {
      const base = tripActivities(trip)
      return structured('modifyItinerary', { instruction: input.instruction, itinerary: base }, modificationsSchema, (proposal) => ({
        ...proposal, tripId: trip.id, baseUpdatedAt: trip.updated_at, base,
        proposed: applyProposal(base, proposal), requiresConfirmation: true,
      }), input.options)
    },
  }
}
