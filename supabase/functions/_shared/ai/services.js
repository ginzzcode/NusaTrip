import { destinationList } from '../catalog.js'
import { AIError } from './errors.js'
import { chatSchema, itinerarySchema, modificationsSchema, preferencesSchema, questionsResponseSchema, recommendationsSchema } from './schemas.js'
import { buildInstructionTemplate, featurePrompts, systemPrompt } from './prompts.js'

// Deliberately omit illustrative prices, prose with unverified schedules, and coordinates from model context.
export const catalogContext = destinationList.map(({ id, name, province, area, category, interests, tags }) => ({ id, name, province, area, category, interests, tags }))
const catalogIds = new Set(catalogContext.map((item) => item.id))
const validInterestIds = new Set(['alam', 'budaya', 'pantai', 'gunung', 'bahari', 'kuliner'])
const validTransportIds = new Set(['pesawat', 'kereta', 'kapal', 'sewa'])
const validStyleIds = new Set(['santai', 'seimbang', 'padat'])
const validAccommodationIds = new Set(['ya', 'tidak', 'belum_tahu'])
const validTargetFields = new Set(['destination', 'origin', 'duration', 'budget', 'companions', 'interests', 'travelStyle', 'transport', 'accommodation', 'custom'])
const validInputTypes = new Set(['single', 'multi', 'origin', 'budget', 'companions', 'duration', 'text'])
const validBudgetTypes = new Set(['total', 'per_person', 'per_day', 'per_person_per_day'])
const preferenceKeys = ['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation']
const requireId = (id, allowed = catalogIds) => { if (!allowed.has(id)) throw new AIError('INVALID_OUTPUT') }

function unwrapJsonText(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return fenced ? fenced[1].trim() : trimmed
}

function clampString(value, maxLen = 200) {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).slice(0, maxLen)
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

function normalizeRawPreferences(rawPrefs) {
  const source = rawPrefs && typeof rawPrefs === 'object' && !Array.isArray(rawPrefs) ? rawPrefs : {}
  const result = {}
  for (const key of preferenceKeys) {
    const entry = source[key]
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      result[key] = { value: null, status: 'unknown' }
      continue
    }
    let status = ['known', 'inferred', 'unknown'].includes(entry.status) ? entry.status : (entry.value === null || entry.value === undefined ? 'unknown' : 'inferred')
    let value = entry.value ?? null

    if (status === 'unknown' || value === null || value === '') {
      result[key] = { value: null, status: 'unknown' }
      continue
    }

    if (key === 'dates') {
      const isoDate = /^\d{4}-\d{2}-\d{2}$/
      const start = value && typeof value === 'object' && isoDate.test(String(value.start || '').trim()) ? String(value.start).trim() : null
      const end = value && typeof value === 'object' && isoDate.test(String(value.end || '').trim()) ? String(value.end).trim() : null
      value = (start || end) && (!start || !end || start <= end) ? { start, end } : null
    } else if (key === 'duration') {
      const parsed = typeof value === 'number' ? value : Number(String(value).match(/\d+/)?.[0])
      value = Number.isFinite(parsed) && Math.round(parsed) >= 1 && Math.round(parsed) <= 30 ? Math.round(parsed) : null
    } else if (key === 'travellers') {
      const parsed = typeof value === 'number' ? value : Number(String(value).match(/\d+/)?.[0])
      value = Number.isFinite(parsed) && Math.round(parsed) >= 1 && Math.round(parsed) <= 100 ? Math.round(parsed) : null
    } else if (key === 'budget') {
      const numeric = typeof value === 'number' ? value : Number(String(value).replace(/[^\d.]/g, ''))
      value = Number.isFinite(numeric) && numeric >= 0 && numeric <= 1e12 ? Math.round(numeric) : null
    } else if (key === 'budgetType') {
      const normalized = clampString(value, 40).toLowerCase().replace(/\s+/g, '_')
      const aliasMap = { per_orang: 'per_person', orang: 'per_person', per_hari: 'per_day', hari: 'per_day', keseluruhan: 'total', semua: 'total' }
      const candidate = aliasMap[normalized] || normalized
      value = validBudgetTypes.has(candidate) ? candidate : null
    } else if (key === 'interests') {
      const rawList = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,;/]+/) : []
      const cleaned = rawList.map((item) => clampString(item, 200)).filter(Boolean).slice(0, 20)
      value = cleaned.length ? cleaned : null
    } else {
      const first = Array.isArray(value) ? value[0] : value
      const str = clampString(first, 200)
      value = str || null
    }

    if (value === null) status = 'unknown'
    result[key] = { value, status }
  }
  return result
}

function normalizeTargetField(rawField) {
  const str = clampString(rawField, 80)
  if (validTargetFields.has(str)) return str
  const lower = str.toLowerCase()
  const aliases = {
    budgettype: 'budget',
    budget_type: 'budget',
    anggaran: 'budget',
    travellers: 'companions',
    travelers: 'companions',
    jumlah_orang: 'companions',
    peserta: 'companions',
    rekan: 'companions',
    destinasi: 'destination',
    tujuan: 'destination',
    asal: 'origin',
    kota_asal: 'origin',
    durasi: 'duration',
    lama: 'duration',
    minat: 'interests',
    gaya: 'travelStyle',
    style: 'travelStyle',
    pace: 'travelStyle',
    travel_style: 'travelStyle',
    akomodasi: 'accommodation',
    penginapan: 'accommodation',
    hotel: 'accommodation',
    transportasi: 'transport',
    dates: 'custom',
    tanggal: 'custom',
  }
  return aliases[lower] || 'custom'
}

function normalizeInputType(rawType, hasOptions) {
  const str = clampString(rawType, 40).toLowerCase()
  if (validInputTypes.has(str)) return str
  if (['select', 'radio', 'choice', 'single_select', 'single-select'].includes(str)) return 'single'
  if (['multiple', 'multi_select', 'multi-select', 'checkbox', 'chips'].includes(str)) return 'multi'
  if (['string', 'textarea', 'open', 'free_text', 'date'].includes(str)) return 'text'
  return hasOptions ? 'single' : 'text'
}

export function normalizeRawQuestionsOutput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const promptSummary = clampString(raw.promptSummary ?? raw.summary, 2000)
  if (!promptSummary) return raw

  const detectedHighlights = Array.isArray(raw.detectedHighlights)
    ? raw.detectedHighlights.map((item) => clampString(item, 200)).filter(Boolean).slice(0, 8)
    : []

  const preferences = normalizeRawPreferences(raw.preferences)

  const rawQuestions = Array.isArray(raw.questions) ? raw.questions.slice(0, 9) : []
  const questions = rawQuestions
    .filter((q) => q && typeof q === 'object' && !Array.isArray(q))
    .map((q, idx) => {
      const targetField = normalizeTargetField(q.targetField)
      const options = Array.isArray(q.options)
        ? q.options
          .filter((o) => o && typeof o === 'object' && !Array.isArray(o))
          .slice(0, 10)
          .map((o) => {
            const value = clampString(o.value ?? o.id ?? o.label, 200)
            const label = clampString(o.label ?? o.title ?? o.value, 200)
            const description = clampString(o.description, 2000)
            return value && label ? (description ? { value, label, description } : { value, label }) : null
          })
          .filter(Boolean)
        : []
      const title = clampString(q.title, 200)
      const contextReason = clampString(q.contextReason, 2000)
      const subtitle = clampString(q.subtitle, 2000) || contextReason || title
      const id = clampString(q.id, 200) || `q-${targetField}-${idx + 1}`
      const placeholder = clampString(q.placeholder, 200)
      const inputType = normalizeInputType(q.inputType, options.length > 0)
      const normalized = {
        id,
        targetField,
        title,
        subtitle,
        inputType,
        required: typeof q.required === 'boolean' ? q.required : true,
        options,
      }
      if (contextReason) normalized.contextReason = contextReason
      if (placeholder) normalized.placeholder = placeholder
      return normalized
    })
    .filter((q) => Boolean(q.title && q.subtitle))

  return {
    promptSummary,
    detectedHighlights,
    preferences,
    questions,
  }
}

function normalizeTimeSlot(rawSlot) {
  const str = clampString(rawSlot, 20).toLowerCase()
  if (['pagi', 'siang', 'sore', 'malam'].includes(str)) return str
  if (str.includes('morning') || str.includes('fajar') || str.includes('subuh')) return 'pagi'
  if (str.includes('noon') || str.includes('midday')) return 'siang'
  if (str.includes('afternoon')) return 'sore'
  if (str.includes('evening') || str.includes('night')) return 'malam'
  return undefined
}

export function normalizeRawItineraryOutput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.activities)) return raw
  return {
    ...raw,
    activities: raw.activities.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item
      const next = { ...item }
      if ('timeSlot' in next) {
        const slot = normalizeTimeSlot(next.timeSlot)
        if (slot) next.timeSlot = slot
        else delete next.timeSlot
      }
      for (const optKey of ['title', 'startTime', 'endTime', 'placeQuery', 'transportNote']) {
        if (optKey in next && (next[optKey] === null || next[optKey] === '')) {
          delete next[optKey]
        } else if (typeof next[optKey] === 'string') {
          next[optKey] = next[optKey].trim().slice(0, 200)
        }
      }
      return next
    }),
  }
}

function isFieldAlreadyKnown(preferences, targetField) {
  if (!preferences || targetField === 'custom') return false
  if (targetField === 'budget') {
    return preferences.budget?.status === 'known' && preferences.budgetType?.status === 'known'
  }
  if (targetField === 'companions') {
    return preferences.companions?.status === 'known' && preferences.travellers?.status === 'known'
  }
  const map = { travelStyle: 'travelStyle', destination: 'destination', origin: 'origin', duration: 'duration', interests: 'interests', transport: 'transport', accommodation: 'accommodation' }
  const key = map[targetField]
  return Boolean(key && preferences[key]?.status === 'known')
}

export function validateQuestionsPayload(output) {
  const prefs = structuredClone(output.preferences)
  if (Array.isArray(prefs.interests?.value)) {
    const filtered = prefs.interests.value.filter((id) => validInterestIds.has(id))
    prefs.interests = filtered.length ? { value: filtered, status: prefs.interests.status } : { value: null, status: 'unknown' }
  }
  const seenIds = new Set()
  const questions = []
  for (const raw of output.questions) {
    if (raw.targetField === 'accommodation' && prefs.duration?.value === 1) continue
    if (isFieldAlreadyKnown(prefs, raw.targetField)) continue
    let id = raw.id
    let suffix = 2
    while (seenIds.has(id)) {
      id = `${raw.id}-${suffix}`
      suffix += 1
    }
    seenIds.add(id)
    let options = raw.options || []
    if (raw.targetField === 'destination') {
      options = options.filter((opt) => opt.value === 'open' || catalogIds.has(opt.value))
    } else if (raw.targetField === 'interests') {
      options = options.filter((opt) => validInterestIds.has(opt.value))
    } else if (raw.targetField === 'transport') {
      options = options.filter((opt) => validTransportIds.has(opt.value))
    } else if (raw.targetField === 'travelStyle') {
      options = options.filter((opt) => validStyleIds.has(opt.value))
    } else if (raw.targetField === 'accommodation') {
      options = options.filter((opt) => validAccommodationIds.has(opt.value))
    }
    questions.push({ ...raw, id, options })
  }
  return { ...output, preferences: prefs, questions }
}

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
  async function structured(feature, input, schema, validate = (v) => v, options = {}, preparse = null) {
    const catalog = feature === 'extractPreferences'
      ? []
      : feature === 'generateItinerary'
        ? catalogContext.filter((item) => input.destinationIds.includes(item.id))
        : catalogContext
    const instruction = buildInstructionTemplate(feature) || featurePrompts[feature]
    const messages = [
      { role: 'system', content: `${systemPrompt}\n\n${instruction}` },
      { role: 'user', content: JSON.stringify({ taskData: input, catalog }) },
    ]
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await client.complete({ messages, json: true, ...options })
      try {
        const jsonObj = JSON.parse(unwrapJsonText(raw))
        const prepared = preparse ? preparse(jsonObj) : jsonObj
        const parsed = schema.safeParse(prepared)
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
    generateQuestions: (input) => structured('generateQuestions', input, questionsResponseSchema, validateQuestionsPayload, input.options, normalizeRawQuestionsOutput),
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
      }, input.options, normalizeRawItineraryOutput)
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
