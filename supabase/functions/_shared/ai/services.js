import { destinationList } from '../catalog.js'
import { AIError } from './errors.js'
import { chatSchema, itinerarySchema, modificationsSchema, preferencesSchema, questionsResponseSchema, recommendationsSchema } from './schemas.js'
import { buildInstructionTemplate, featurePrompts, systemPrompt } from './prompts.js'

// Deliberately omit illustrative prices, prose with unverified schedules, and coordinates from model context.
export const catalogContext = destinationList.map(({ id, name, province, area, category, interests, tags }) => ({ id, name, province, area, category, interests, tags }))
const catalogIds = new Set(catalogContext.map((item) => item.id))
const validInterestIds = new Set(['alam', 'budaya', 'pantai', 'gunung', 'bahari', 'kuliner'])
const validTransportIds = new Set(['pesawat', 'kereta', 'kapal', 'sewa', 'pribadi'])
const validStyleIds = new Set(['santai', 'seimbang', 'padat'])
const validAccommodationIds = new Set(['ya', 'tidak', 'belum_tahu'])
const validTargetFields = new Set(['destination', 'origin', 'duration', 'budget', 'companions', 'interests', 'travelStyle', 'transport', 'accommodation', 'custom'])
const validInputTypes = new Set(['single', 'multi', 'origin', 'budget', 'companions', 'duration', 'text'])
const validBudgetTypes = new Set(['total', 'per_person', 'per_day', 'per_person_per_day'])
const preferenceKeys = ['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation']
const requireId = (id, allowed = catalogIds) => { if (!allowed.has(id)) throw new AIError('INVALID_OUTPUT') }
const isValidCustomDestId = (id) => typeof id === 'string' && /^custom-[a-z0-9][a-z0-9-]{0,79}$/i.test(id.trim())

function unwrapJsonText(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
  if (fenced) return fenced[1].trim()
  const firstBrace = trimmed.indexOf('{')
  const lastBrace = trimmed.lastIndexOf('}')
  if (firstBrace >= 0 && lastBrace > firstBrace && (!trimmed.startsWith('{') || !trimmed.endsWith('}'))) {
    return trimmed.slice(firstBrace, lastBrace + 1).trim()
  }
  return trimmed
}

function clampString(value, maxLen = 200) {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).slice(0, maxLen)
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

const isHallucinatedPlaceText = (rawStr) => {
  const s = String(rawStr || '').trim()
  if (!s || /[\d?!]/.test(s)) return true
  if (/\b(?:juta|jt|jutaan|miliar|milyar|ribu|rb|ribuan|rp|idr|cukup|kurang|budget|anggaran|modal|duit|uang|berapa|gimana|bagaimana|ga|gak|ngga|nggak|enggak|tdk|tidak|bukan|belum|tau|tahu|pilihin|terserah|bebas|bingung|mana|situ|sini|sana|apakah|kah|rumah|kemarin|besok)\b/i.test(s)) {
    return true
  }
  const words = s.split(/\s+/).filter(Boolean)
  return words.length === 0 || words.length > 5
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

    if (key === 'destination' && status === 'known' && (value === null || value === '' || /^(?:open|terbuka|rekomendasi\s*ai|pilihin(?:\s*ai)?)$/i.test(String(value)))) {
      result[key] = { value: 'open', status: 'known' }
      continue
    }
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
    } else if (key === 'transport') {
      const first = Array.isArray(value) ? value[0] : value
      const rawStr = clampString(first, 200)
      const lower = rawStr.toLowerCase()
      if (!lower) value = null
      else if (lower.includes('pribadi') || lower.includes('mobil sendiri') || lower.includes('motor sendiri')) value = 'pribadi'
      else if (lower.includes('sewa') || lower.includes('rental')) value = 'sewa'
      else if (lower.includes('kereta')) value = 'kereta'
      else if (lower.includes('kapal') || lower.includes('feri')) value = 'kapal'
      else if (lower.includes('pesawat')) value = 'pesawat'
      else value = rawStr || null
    } else if (key === 'origin' || key === 'destination') {
      const first = Array.isArray(value) ? value[0] : value
      const str = clampString(first, 200)
      value = str && !isHallucinatedPlaceText(str) ? str : null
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

  const assistantMessage = clampString(raw.assistantMessage ?? raw.reply ?? raw.message, 2000)
  const validationNotes = Array.isArray(raw.validationNotes)
    ? raw.validationNotes.map((item) => clampString(item, 200)).filter(Boolean).slice(0, 6)
    : undefined

  const normalizeOptionsList = (list, max = 10) =>
    Array.isArray(list)
      ? list
        .filter((o) => o && typeof o === 'object' && !Array.isArray(o))
        .slice(0, max)
        .map((o) => {
          const value = clampString(o.value ?? o.id ?? o.label, 200)
          const label = clampString(o.label ?? o.title ?? o.value, 200)
          const description = clampString(o.description, 2000)
          return value && label ? (description ? { value, label, description } : { value, label }) : null
        })
        .filter(Boolean)
      : []

  const detectedHighlights = Array.isArray(raw.detectedHighlights)
    ? raw.detectedHighlights.map((item) => clampString(item, 200)).filter(Boolean).slice(0, 8)
    : []

  const preferences = normalizeRawPreferences(raw.preferences)

  const rawQuestions = Array.isArray(raw.questions) ? raw.questions.slice(0, 9) : []
  const questions = rawQuestions
    .filter((q) => q && typeof q === 'object' && !Array.isArray(q))
    .map((q, idx) => {
      const targetField = normalizeTargetField(q.targetField)
      const options = normalizeOptionsList(q.options, 10)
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

  const quickReplies = normalizeOptionsList(raw.quickReplies, 8)

  return {
    promptSummary,
    ...(assistantMessage ? { assistantMessage } : {}),
    ...(validationNotes?.length ? { validationNotes } : {}),
    detectedHighlights,
    preferences,
    questions,
    ...(quickReplies.length ? { quickReplies } : {}),
  }
}

function normalizeTimeSlot(rawSlot) {
  const str = clampString(rawSlot, 20).toLowerCase()
  if (['pagi', 'siang', 'sore', 'malam'].includes(str)) return str
  if (str.includes('morning') || str.includes('fajar') || str.includes('subuh') || str.includes('dini') || str.includes('breakfast') || str.includes('sarapan')) return 'pagi'
  if (str.includes('afternoon') || str.includes('petang') || str.includes('senja')) return 'sore'
  if (str.includes('noon') || str.includes('midday') || str.includes('tengah hari') || str.includes('lunch')) return 'siang'
  if (str.includes('evening') || str.includes('night') || str.includes('dinner') || str.includes('supper')) return 'malam'
  return undefined
}

function normalizeRecommendationCategory(rawCat) {
  if (rawCat === null || rawCat === undefined || rawCat === '') return undefined
  const cat = clampString(rawCat, 60).toLowerCase()
  if (!cat) return undefined
  const matched = ['alam', 'budaya', 'pantai', 'gunung', 'bahari', 'kuliner'].find((c) => cat === c || cat.includes(c))
  if (matched) return matched
  if (/sejarah|heritage|tradisi|keraton|candi|muse/.test(cat)) return 'budaya'
  if (/makan|wisata\s*rasa|jajanan|kafe|kopi/.test(cat)) return 'kuliner'
  if (/laut|snorkeling|diving|pulau|selam/.test(cat)) return 'bahari'
  if (/kawah|trek|pendakian|bukit|dataran\s*tinggi/.test(cat)) return 'gunung'
  if (/air\s*terjun|hutan|danau|sungai|savana|taman/.test(cat)) return 'alam'
  return undefined
}

export function normalizeRawRecommendationsOutput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.recommendations)) return raw
  return {
    recommendations: raw.recommendations.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item
      const next = { ...item }
      if (typeof next.destinationId === 'string') next.destinationId = next.destinationId.trim().slice(0, 200)
      if (typeof next.explanation === 'string') next.explanation = next.explanation.trim().slice(0, 2000)
      if (typeof next.rank === 'string' && /^\d+$/.test(next.rank.trim())) {
        next.rank = parseInt(next.rank.trim(), 10)
      }
      for (const optStr of ['name', 'area', 'province', 'tagline']) {
        if (optStr in next && (next[optStr] === null || next[optStr] === '')) delete next[optStr]
        else if (typeof next[optStr] === 'string') next[optStr] = next[optStr].trim().slice(0, 200)
      }
      if ('category' in next) {
        const cleanCat = normalizeRecommendationCategory(next.category)
        if (cleanCat) next.category = cleanCat
        else delete next.category
      }
      if ('daysIdeal' in next) {
        if (next.daysIdeal === null || next.daysIdeal === '') delete next.daysIdeal
        else {
          const parsedDays = clampInt(next.daysIdeal, 1, 30, 0)
          if (parsedDays >= 1) next.daysIdeal = parsedDays
          else delete next.daysIdeal
        }
      }
      if ('estimatedCostPerPerson' in next) {
        if (next.estimatedCostPerPerson === null || next.estimatedCostPerPerson === '') delete next.estimatedCostPerPerson
        else {
          const numCost = typeof next.estimatedCostPerPerson === 'number'
            ? next.estimatedCostPerPerson
            : Number(String(next.estimatedCostPerPerson).replace(/[^\d]/g, ''))
          if (Number.isFinite(numCost) && numCost >= 0 && numCost <= 1e12) {
            next.estimatedCostPerPerson = Math.round(numCost)
          } else {
            delete next.estimatedCostPerPerson
          }
        }
      }
      if ('isCustom' in next && typeof next.isCustom !== 'boolean') delete next.isCustom
      if (typeof next.destinationId === 'string' && isValidCustomDestId(next.destinationId) && next.name) {
        if (next.isCustom === undefined) next.isCustom = true
        if (!next.province) next.province = next.area || 'Indonesia'
      }
      return next
    }),
  }
}

function resolveRequestedDestinationId(rawDestId, input) {
  const candidate = clampString(rawDestId, 200)
  const reqIds = Array.isArray(input?.destinationIds) ? input.destinationIds : []
  if (!reqIds.length) return candidate
  if (candidate && reqIds.includes(candidate)) return candidate
  // Keep explicit wrong catalog destinations unmapped so validateItinerary rejects cross-catalog drift.
  if (candidate && catalogIds.has(candidate)) return candidate
  if (candidate === 'invented') return candidate

  const specs = Array.isArray(input?.destinationSpecs) ? input.destinationSpecs : []
  const norm = (s) => String(s || '').toLowerCase().replace(/^custom-/, '').replace(/[^a-z0-9]+/g, '')
  const candidateNorm = norm(candidate)
  if (candidateNorm) {
    for (const spec of specs) {
      if (norm(spec.id) === candidateNorm || norm(spec.name) === candidateNorm || (spec.area && norm(spec.area) === candidateNorm)) {
        if (reqIds.includes(spec.id)) return spec.id
      }
    }
    const matchingReq = reqIds.find((id) => norm(id) === candidateNorm)
    if (matchingReq) return matchingReq
  }
  if (reqIds.length === 1 && isValidCustomDestId(reqIds[0])) {
    return reqIds[0]
  }
  return candidate
}

export function normalizeRawItineraryOutput(raw, input = null) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  let rawActivities = Array.isArray(raw.activities) ? raw.activities : null
  if (!rawActivities && Array.isArray(raw.days)) {
    rawActivities = raw.days.flatMap((d) =>
      Array.isArray(d?.activities)
        ? d.activities.map((a) => ({ ...(a && typeof a === 'object' ? a : {}), day: a?.day ?? d?.day }))
        : [],
    )
  }
  if (!Array.isArray(rawActivities)) return raw

  const cleanTitle = clampString(raw.title ?? raw.tripTitle ?? raw.judul ?? raw.name, 200)
  const cleanSummary = clampString(raw.planningSummary ?? raw.summary, 2000)
  const cleanTransportNote = clampString(raw.transportAllocationNote, 200)
  const parsedTotalDays = typeof raw.totalDays === 'number'
    ? raw.totalDays
    : typeof raw.totalDays === 'string' && /^\d+$/.test(raw.totalDays.trim())
      ? parseInt(raw.totalDays.trim(), 10)
      : input?.totalDays
  const safeMaxDay = clampInt(parsedTotalDays, 1, 30, 30)

  const nextRoot = {
    ...(parsedTotalDays !== undefined ? { totalDays: parsedTotalDays } : {}),
    ...(cleanTitle ? { title: cleanTitle } : {}),
    ...(cleanSummary ? { planningSummary: cleanSummary } : {}),
    ...(cleanTransportNote ? { transportAllocationNote: cleanTransportNote } : {}),
  }

  if (Array.isArray(raw.stops)) {
    const cleanedStops = raw.stops
      .filter((s) => s && typeof s === 'object' && !Array.isArray(s))
      .slice(0, 20)
      .map((stop) => {
        const cleanStop = {}
        const destId = resolveRequestedDestinationId(stop.destinationId ?? stop.name, input)
        if (destId) cleanStop.destinationId = destId
        for (const key of ['name', 'area', 'province', 'lodging', 'travelInMode']) {
          const val = clampString(stop[key], 200)
          if (val) cleanStop[key] = val
        }
        if (stop.startDay != null) cleanStop.startDay = clampInt(stop.startDay, 1, safeMaxDay, 1)
        if (stop.endDay != null) {
          const endVal = clampInt(stop.endDay, 1, safeMaxDay, cleanStop.startDay || safeMaxDay)
          cleanStop.endDay = cleanStop.startDay ? Math.max(cleanStop.startDay, endVal) : endVal
        }
        if (stop.travelInHours !== undefined && stop.travelInHours !== null && stop.travelInHours !== '') {
          const hrs = typeof stop.travelInHours === 'number'
            ? stop.travelInHours
            : parseFloat(String(stop.travelInHours).replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0])
          if (Number.isFinite(hrs)) {
            cleanStop.travelInHours = Math.max(0.2, Math.min(48, Math.round(hrs * 10) / 10))
          }
        }
        for (const shareKey of ['stayAndActivitiesBudgetShare', 'transportBudgetShare']) {
          if (stop[shareKey] !== undefined && stop[shareKey] !== null && stop[shareKey] !== '') {
            const shareNum = typeof stop[shareKey] === 'number'
              ? stop[shareKey]
              : Number(String(stop[shareKey]).replace(/[^\d]/g, ''))
            if (Number.isFinite(shareNum) && shareNum >= 0) {
              cleanStop[shareKey] = Math.min(1e12, Math.round(shareNum))
            }
          }
        }
        const rawGuide = stop.transitGuide ?? stop.travelGuide ?? stop.transit ?? stop.transportProcedure
        if (rawGuide && typeof rawGuide === 'object' && !Array.isArray(rawGuide)) {
          const cleanGuide = {}
          for (const gKey of ['departurePoint', 'arrivalPoint', 'onlineTicketEstimate', 'returnNote']) {
            const gVal = clampString(rawGuide[gKey], 500)
            if (gVal) cleanGuide[gKey] = gVal
          }
          const rawPlatforms = Array.isArray(rawGuide.bookingPlatforms)
            ? rawGuide.bookingPlatforms
            : typeof rawGuide.bookingPlatforms === 'string'
              ? rawGuide.bookingPlatforms.split(/[,;/]+/)
              : []
          const cleanPlatforms = rawPlatforms.map((p) => clampString(p, 80)).filter(Boolean).slice(0, 5)
          if (cleanPlatforms.length) cleanGuide.bookingPlatforms = cleanPlatforms
          const rawSteps = Array.isArray(rawGuide.boardingProcedure)
            ? rawGuide.boardingProcedure
            : Array.isArray(rawGuide.steps)
              ? rawGuide.steps
              : typeof rawGuide.boardingProcedure === 'string'
                ? rawGuide.boardingProcedure.split(/\r?\n+/)
                : []
          const cleanSteps = rawSteps
            .map((s) => clampString(s, 400).replace(/^\d+[.)]\s*/, '').trim())
            .filter(Boolean)
            .slice(0, 6)
          if (cleanSteps.length) cleanGuide.boardingProcedure = cleanSteps
          if (Object.keys(cleanGuide).length) cleanStop.transitGuide = cleanGuide
        }
        return cleanStop
      })
      .filter((s) => Boolean(s.destinationId))
    if (cleanedStops.length) nextRoot.stops = cleanedStops
  }

  const normalizedActs = rawActivities.slice(0, 120).map((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item
    const parsedDay = typeof item.day === 'number'
      ? item.day
      : typeof item.day === 'string' && /^\d+$/.test(item.day.trim())
        ? parseInt(item.day.trim(), 10)
        : item.day
    const parsedOrder = typeof item.order === 'number'
      ? item.order
      : typeof item.order === 'string' && /^\d+$/.test(item.order.trim())
        ? parseInt(item.order.trim(), 10)
        : item.order
    const destId = resolveRequestedDestinationId(item.destinationId, input)
    const idVal = clampString(item.id, 200) || `act-${parsedDay ?? 1}-${idx + 1}`
    const descVal = clampString(item.description ?? item.detail ?? item.summary ?? item.title, 2000)
      || 'Aktivitas sesuai rencana perjalanan.'
    const rawMins = item.suggestedVisitMinutes ?? item.durationMinutes ?? item.duration
    const minsVal = rawMins !== undefined && rawMins !== null && rawMins !== ''
      ? clampInt(rawMins, 5, 720, 90)
      : 90

    const next = {
      id: idVal,
      day: parsedDay,
      order: parsedOrder,
      destinationId: destId,
      description: descVal,
      suggestedVisitMinutes: minsVal,
    }

    for (const optKey of ['title', 'startTime', 'endTime', 'placeQuery', 'transportNote']) {
      const cleaned = clampString(item[optKey], 200)
      if (cleaned) {
        next[optKey] = (optKey === 'startTime' || optKey === 'endTime')
          ? (normalizeTimeString(cleaned) || cleaned)
          : cleaned
      }
    }

    const accessRoute = clampString(item.accessRoute ?? item.routeHint ?? item.howToGetThere, 500)
    if (accessRoute) next.accessRoute = accessRoute
    const ticketInfo = clampString(item.ticketInfo ?? item.ticketEstimate ?? item.priceInfo ?? item.costNote, 500)
    if (ticketInfo) next.ticketInfo = ticketInfo
    const rawSteps = Array.isArray(item.procedureSteps)
      ? item.procedureSteps
      : Array.isArray(item.steps)
        ? item.steps
        : Array.isArray(item.procedure)
          ? item.procedure
          : typeof item.procedureSteps === 'string'
            ? item.procedureSteps.split(/\r?\n+/)
            : []
    const procedureSteps = rawSteps
      .map((s) => clampString(s, 360).replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 6)
    if (procedureSteps.length) next.procedureSteps = procedureSteps

    const slot = 'timeSlot' in item ? normalizeTimeSlot(item.timeSlot) : undefined
    if (slot) next.timeSlot = slot
    else if (next.startTime) {
      const derivedSlot = inferSlotFromTime(next.startTime)
      if (derivedSlot) next.timeSlot = derivedSlot
    }
    return next
  })

  // Normalize 0-based daily order indices (only if that day starts at 0).
  const zeroIndexedDays = new Set(
    normalizedActs.filter((a) => a && typeof a === 'object' && a.order === 0 && typeof a.day === 'number').map((a) => a.day),
  )
  if (zeroIndexedDays.size > 0) {
    for (const act of normalizedActs) {
      if (act && typeof act === 'object' && zeroIndexedDays.has(act.day) && typeof act.order === 'number') {
        act.order += 1
      }
    }
  }

  return {
    ...nextRoot,
    activities: normalizedActs,
  }
}

function isFieldAlreadyKnown(preferences, targetField) {
  if (!preferences || targetField === 'custom') return false
  if (targetField === 'budget') {
    if (preferences.budget?.status !== 'known') return false
    return preferences.budgetType?.status === 'known' || Number(preferences.travellers?.value) === 1
  }
  if (targetField === 'companions') {
    return (
      (preferences.companions?.status === 'known' && preferences.travellers?.status === 'known') ||
      (preferences.travellers?.status === 'known' && Number(preferences.travellers.value) >= 1)
    )
  }
  const map = { travelStyle: 'travelStyle', destination: 'destination', origin: 'origin', duration: 'duration', interests: 'interests', transport: 'transport', accommodation: 'accommodation' }
  const key = map[targetField]
  return Boolean(key && preferences[key]?.status === 'known')
}

function areCoreCriteriaComplete(preferences) {
  return ['destination', 'origin', 'duration', 'budget', 'companions', 'interests', 'transport'].every((f) =>
    isFieldAlreadyKnown(preferences, f),
  )
}

export function validateQuestionsPayload(output, priorPreferences = null) {
  const prefs = structuredClone(output.preferences)
  if (Array.isArray(prefs.interests?.value)) {
    const filtered = prefs.interests.value.filter((id) => validInterestIds.has(id))
    prefs.interests = filtered.length ? { value: filtered, status: prefs.interests.status } : { value: null, status: 'unknown' }
  }
  // Pertahankan field 'known' dari giliran sebelumnya jika tidak ditimpa AI dengan 'known' baru
  if (priorPreferences && typeof priorPreferences === 'object') {
    for (const key of preferenceKeys) {
      if (prefs[key]?.status === 'unknown' && priorPreferences[key]?.status === 'known') {
        prefs[key] = structuredClone(priorPreferences[key])
      }
    }
  }
  const coreDone = areCoreCriteriaComplete(prefs)
  const seenIds = new Set()
  const questions = []
  for (const raw of output.questions) {
    if (raw.targetField === 'accommodation' && prefs.duration?.value === 1) continue
    if (isFieldAlreadyKnown(prefs, raw.targetField)) continue
    if (coreDone && ['travelStyle', 'accommodation', 'custom'].includes(raw.targetField)) continue
    let id = raw.id
    let suffix = 2
    while (seenIds.has(id)) {
      id = `${raw.id}-${suffix}`
      suffix += 1
    }
    seenIds.add(id)
    let options = raw.options || []
    if (raw.targetField === 'destination') {
      options = options.filter((opt) => opt.value === 'open' || catalogIds.has(opt.value) || isValidCustomDestId(opt.value))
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
  if (Array.isArray(plan.stops)) {
    for (const stop of plan.stops) {
      requireId(stop.destinationId, allowed)
    }
  }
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

function collectTripAllowedIds(trip) {
  const allowed = new Set(catalogIds)
  for (const stop of trip?.stops || []) {
    if (typeof stop?.destinationId === 'string' && stop.destinationId.trim().startsWith('custom-')) {
      allowed.add(stop.destinationId.trim())
    }
  }
  for (const act of trip?.ai_plan?.activities || []) {
    if (typeof act?.destinationId === 'string' && act.destinationId.trim().startsWith('custom-')) {
      allowed.add(act.destinationId.trim())
    }
  }
  return allowed
}

function clampInt(value, min, max, fallback) {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').match(/\d+/)?.[0])
  if (!Number.isFinite(num)) return fallback
  return Math.max(min, Math.min(max, Math.round(num)))
}

function normalizeTimeString(rawTime) {
  const s = clampString(rawTime, 20).replace('.', ':')
  const match = /^(\d{1,2}):(\d{2})$/.exec(s)
  if (!match) return ''
  const h = Number(match[1])
  const m = Number(match[2])
  if (h < 0 || h > 23 || m < 0 || m > 59) return ''
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function inferSlotFromTime(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm || '')
  if (!m) return undefined
  const mins = Number(m[1]) * 60 + Number(m[2])
  if (mins < 11 * 60) return 'pagi'
  if (mins < 15 * 60) return 'siang'
  if (mins < 18 * 60) return 'sore'
  return 'malam'
}

function resolveBaseActivityId(rawId, rawItem, baseById, scheduleActivities = []) {
  const candidate = clampString(rawId, 200)
  if (candidate && baseById.has(candidate)) return candidate

  // Check shorthand IDs like "custom-bandung-0:0" -> "custom-bandung-0:activity:0"
  const shortColonMatch = /^(.+?):(\d+)$/.exec(candidate)
  if (shortColonMatch) {
    const recovered = `${shortColonMatch[1]}:activity:${shortColonMatch[2]}`
    if (baseById.has(recovered)) return recovered
  }

  // Fallback: match by activity title / day against scheduleContext.activities
  if (Array.isArray(scheduleActivities) && scheduleActivities.length) {
    const targetDay = clampInt(rawItem?.patch?.day ?? rawItem?.day ?? rawItem?.activity?.day, 1, 30, 0)
    const hintText = clampString(rawItem?.title ?? rawItem?.patch?.title ?? candidate, 200).toLowerCase()
    const pool = targetDay > 0 ? scheduleActivities.filter((a) => a.day === targetDay) : scheduleActivities
    if (hintText) {
      const exactTitle = pool.find((a) => String(a.title || '').trim().toLowerCase() === hintText)
      if (exactTitle && baseById.has(exactTitle.id)) return exactTitle.id
      const partial = pool.filter((a) => String(a.title || '').toLowerCase().includes(hintText) || hintText.includes(String(a.title || '').toLowerCase()))
      if (partial.length === 1 && baseById.has(partial[0].id)) return partial[0].id
    }
    if (targetDay > 0 && pool.length === 1 && baseById.has(pool[0].id)) {
      return pool[0].id
    }
  }
  return ''
}

function normalizeTripUpdates(rawUpdates, baseTotalDays) {
  if (!rawUpdates || typeof rawUpdates !== 'object' || Array.isArray(rawUpdates)) return undefined
  const out = {}
  if (rawUpdates.title !== undefined && rawUpdates.title !== null) {
    const cleanTitle = clampString(rawUpdates.title, 200)
    if (cleanTitle) out.title = cleanTitle
  }
  if (rawUpdates.totalDays !== undefined && rawUpdates.totalDays !== null) {
    const nextDays = clampInt(rawUpdates.totalDays, 1, 30, baseTotalDays)
    if (nextDays !== baseTotalDays) out.totalDays = nextDays
  }
  if (rawUpdates.travellers !== undefined && rawUpdates.travellers !== null) {
    const pax = clampInt(rawUpdates.travellers, 1, 100, 0)
    if (pax >= 1) out.travellers = pax
  }
  if (rawUpdates.budget !== undefined && rawUpdates.budget !== null) {
    const num = typeof rawUpdates.budget === 'number' ? rawUpdates.budget : Number(String(rawUpdates.budget).replace(/[^\d.]/g, ''))
    if (Number.isFinite(num) && num >= 0 && num <= 1e12) out.budget = Math.round(num)
  }
  if (rawUpdates.transport !== undefined && rawUpdates.transport !== null) {
    const t = clampString(rawUpdates.transport, 40).toLowerCase()
    if (validTransportIds.has(t)) out.transport = t
    else if (t.includes('pribadi') || t.includes('mobil sendiri') || t.includes('motor sendiri')) out.transport = 'pribadi'
    else if (t.includes('sewa') || t.includes('rental')) out.transport = 'sewa'
  }
  if (rawUpdates.costFactor !== undefined && rawUpdates.costFactor !== null) {
    const cf = Number(rawUpdates.costFactor)
    if (Number.isFinite(cf) && cf >= 0.4 && cf <= 2.5 && Math.abs(cf - 1) >= 0.01) {
      out.costFactor = Math.round(cf * 100) / 100
    }
  }
  if (Array.isArray(rawUpdates.lodgingUpdates)) {
    const cleaned = rawUpdates.lodgingUpdates
      .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
      .slice(0, 10)
      .map((item) => {
        const stopId = clampString(item.stopId, 200)
        const stopName = clampString(item.stopName, 200)
        const lodging = clampString(item.lodging, 200)
        if (!lodging || (!stopId && !stopName)) return null
        return { ...(stopId ? { stopId } : {}), ...(stopName ? { stopName } : {}), lodging }
      })
      .filter(Boolean)
    if (cleaned.length) out.lodgingUpdates = cleaned
  }
  if (Array.isArray(rawUpdates.stopRenames)) {
    const cleaned = rawUpdates.stopRenames
      .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
      .slice(0, 10)
      .map((item) => {
        const stopId = clampString(item.stopId, 200)
        const stopName = clampString(item.stopName, 200)
        const name = clampString(item.name, 200)
        const area = clampString(item.area, 200)
        const province = clampString(item.province, 200)
        if (!name) return null
        return {
          ...(stopId ? { stopId } : {}),
          ...(stopName ? { stopName } : {}),
          name,
          ...(area ? { area } : {}),
          ...(province ? { province } : {}),
        }
      })
      .filter(Boolean)
    if (cleaned.length) out.stopRenames = cleaned
  }
  return Object.keys(out).length ? out : undefined
}

export function normalizeRawModificationsOutput(raw, base, allowed = catalogIds, stopDayDestMap = null, scheduleContext = null) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  if (!base || !Array.isArray(base.activities)) return raw

  const baseTotalDays = clampInt(base.totalDays, 1, 30, 1)
  const tripUpdates = normalizeTripUpdates(raw.tripUpdates, baseTotalDays)
  const totalDays = tripUpdates?.totalDays ?? baseTotalDays
  const summary = clampString(raw.summary ?? raw.message ?? raw.ringkasan, 2000) || 'Usulan penyesuaian itinerary.'
  const followUpQuestion = clampString(raw.followUpQuestion ?? raw.question, 2000)
  const suggestedReplies = Array.isArray(raw.suggestedReplies)
    ? raw.suggestedReplies.map((item) => clampString(item, 200)).filter(Boolean).slice(0, 6)
    : undefined
  const rawChanges = Array.isArray(raw.changes) ? raw.changes : []
  const requestedClarify = clampString(raw.mode, 24).toLowerCase() === 'clarify'

  if (requestedClarify && rawChanges.length === 0 && !tripUpdates) {
    return {
      mode: 'clarify',
      summary,
      followUpQuestion: followUpQuestion || summary,
      ...(suggestedReplies?.length ? { suggestedReplies } : {}),
      changes: [],
    }
  }

  const baseById = new Map()
  const dayDestMap = new Map(stopDayDestMap instanceof Map ? stopDayDestMap : [])
  base.activities.forEach((act) => {
    baseById.set(act.id, act)
    if (!dayDestMap.has(act.day)) dayDestMap.set(act.day, act.destinationId)
  })
  const fallbackDestId = base.activities[base.activities.length - 1]?.destinationId || base.activities[0]?.destinationId || 'ubud-sawah'
  const scheduleActivities = Array.isArray(scheduleContext?.activities) ? scheduleContext.activities : []

  const opById = new Map()
  const adds = []
  const addSeenIds = new Set()

  const normalizeOptionalActFields = (source) => {
    const out = {}
    for (const key of ['title', 'placeQuery', 'transportNote']) {
      const cleaned = clampString(source?.[key], 200)
      if (cleaned) out[key] = cleaned
    }
    const accessRoute = clampString(source?.accessRoute ?? source?.routeHint, 500)
    if (accessRoute) out.accessRoute = accessRoute
    const ticketInfo = clampString(source?.ticketInfo ?? source?.priceInfo, 500)
    if (ticketInfo) out.ticketInfo = ticketInfo
    const rawSteps = Array.isArray(source?.procedureSteps)
      ? source.procedureSteps
      : Array.isArray(source?.steps)
        ? source.steps
        : []
    const procedureSteps = rawSteps
      .map((s) => clampString(s, 360).replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 6)
    if (procedureSteps.length) out.procedureSteps = procedureSteps
    const startTime = normalizeTimeString(source?.startTime)
    if (startTime) out.startTime = startTime
    const endTime = normalizeTimeString(source?.endTime)
    if (endTime) out.endTime = endTime
    if (source && 'timeSlot' in source) {
      const slot = normalizeTimeSlot(source.timeSlot)
      if (slot) out.timeSlot = slot
    } else if (startTime) {
      const derivedSlot = inferSlotFromTime(startTime)
      if (derivedSlot) out.timeSlot = derivedSlot
    }
    return out
  }

  for (const item of rawChanges) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    let rawType = clampString(item.type ?? item.action, 24).toLowerCase()
    if (rawType === 'edit' || rawType === 'modify' || rawType === 'ganti' || rawType === 'ubah') rawType = 'update'
    else if (rawType === 'delete' || rawType === 'hapus') rawType = 'remove'
    else if (rawType === 'insert' || rawType === 'create' || rawType === 'tambah') rawType = 'add'

    const reasonFallback = clampString(item.reason ?? item.explanation ?? item.text ?? summary, 2000) || 'Penyesuaian itinerary sesuai permintaan.'

    if (rawType === 'remove') {
      const id = resolveBaseActivityId(item.activityId ?? item.id ?? item.activity?.id, item, baseById, scheduleActivities)
      if (!id) continue
      opById.set(id, { type: 'remove', activityId: id, reason: reasonFallback })
      continue
    }

    if (rawType === 'update') {
      const id = resolveBaseActivityId(item.activityId ?? item.id ?? item.activity?.id, item, baseById, scheduleActivities)
      if (!id) continue
      const existingBase = baseById.get(id)
      const patchSource = item.patch && typeof item.patch === 'object' && !Array.isArray(item.patch)
        ? item.patch
        : item.activity && typeof item.activity === 'object' && !Array.isArray(item.activity)
          ? item.activity
          : item
      const cleanPatch = normalizeOptionalActFields(patchSource)
      if (patchSource.day !== undefined && patchSource.day !== null) {
        const nextDay = clampInt(patchSource.day, 1, totalDays, Math.min(totalDays, existingBase.day))
        cleanPatch.day = nextDay
        if (dayDestMap.has(nextDay) && dayDestMap.get(nextDay) !== existingBase.destinationId) {
          cleanPatch.destinationId = dayDestMap.get(nextDay)
        }
      }
      if (patchSource.order !== undefined && patchSource.order !== null) {
        cleanPatch.order = clampInt(patchSource.order, 1, 20, existingBase.order)
      }
      if (patchSource.destinationId !== undefined && patchSource.destinationId !== null) {
        const candidateDest = clampString(patchSource.destinationId, 200)
        const targetDay = cleanPatch.day || existingBase.day
        const blockDest = dayDestMap.get(targetDay)
        if (blockDest && allowed.has(blockDest)) cleanPatch.destinationId = blockDest
        else if (allowed.has(candidateDest)) cleanPatch.destinationId = candidateDest
      } else if (cleanPatch.day && dayDestMap.has(cleanPatch.day)) {
        cleanPatch.destinationId = dayDestMap.get(cleanPatch.day)
      }
      const desc = clampString(patchSource.description ?? patchSource.detail, 2000)
      if (desc && desc !== existingBase.description) {
        cleanPatch.description = desc
        if (!cleanPatch.title) {
          const derived = clampString(desc.split(/[.!?]/)[0], 64)
          if (derived) cleanPatch.title = derived
        }
      }
      if (patchSource.suggestedVisitMinutes !== undefined && patchSource.suggestedVisitMinutes !== null) {
        cleanPatch.suggestedVisitMinutes = clampInt(patchSource.suggestedVisitMinutes, 5, 720, existingBase.suggestedVisitMinutes || 60)
      }
      for (const key of Object.keys(cleanPatch)) {
        if (cleanPatch[key] === existingBase[key]) delete cleanPatch[key]
      }
      if (!Object.keys(cleanPatch).length) continue
      const prev = opById.get(id)
      if (prev && prev.type === 'update') {
        opById.set(id, {
          type: 'update',
          activityId: id,
          reason: prev.reason === reasonFallback ? prev.reason : clampString(`${prev.reason}; ${reasonFallback}`, 2000),
          patch: { ...prev.patch, ...cleanPatch },
        })
      } else {
        opById.set(id, { type: 'update', activityId: id, reason: reasonFallback, patch: cleanPatch })
      }
      continue
    }

    if (rawType === 'add') {
      const actRaw = item.activity && typeof item.activity === 'object' && !Array.isArray(item.activity) ? item.activity : item
      const day = clampInt(actRaw.day, 1, totalDays, 1)
      const order = clampInt(actRaw.order, 1, 20, 20)
      const optFields = normalizeOptionalActFields(actRaw)
      const desc = clampString(actRaw.description ?? actRaw.detail ?? optFields.title, 2000) || 'Kegiatan tambahan yang diusulkan.'
      if (!optFields.title) {
        const derived = clampString(desc.split(/[.!?]/)[0], 64)
        if (derived) optFields.title = derived
      }
      const candidateDest = clampString(actRaw.destinationId, 200)
      const destinationId = dayDestMap.has(day) && allowed.has(dayDestMap.get(day))
        ? dayDestMap.get(day)
        : allowed.has(candidateDest)
          ? candidateDest
          : fallbackDestId
      const minutes = clampInt(actRaw.suggestedVisitMinutes ?? actRaw.durationMinutes, 5, 720, 90)
      const baseIdCandidate = clampString(actRaw.id, 180) || `ai-add-${day}-${adds.length + 1}`
      let uniqueId = baseIdCandidate
      let suffix = 2
      while (baseById.has(uniqueId) || addSeenIds.has(uniqueId)) {
        uniqueId = `${baseIdCandidate.slice(0, 170)}-${suffix}`
        suffix += 1
      }
      addSeenIds.add(uniqueId)
      adds.push({
        type: 'add',
        activity: {
          id: uniqueId,
          day,
          order,
          destinationId,
          ...optFields,
          description: desc,
          suggestedVisitMinutes: minutes,
        },
        reason: reasonFallback,
      })
    }
  }

  // If totalDays was shortened, ensure any base activities beyond target totalDays are removed.
  if (totalDays < baseTotalDays) {
    for (const act of base.activities) {
      if (act.day > totalDays) {
        const op = opById.get(act.id)
        if (!op || !op.patch?.day || op.patch.day > totalDays) {
          opById.set(act.id, { type: 'remove', activityId: act.id, reason: `Jadwal dipadatkan menjadi ${totalDays} hari.` })
        }
      }
    }
  }

  // Simulate post-edit state so days never become empty and order per day stays strictly 1..N
  const sim = new Map(base.activities.map((act, idx) => [act.id, { ...act, _seq: idx, _wasAdded: false }]))
  for (const op of opById.values()) {
    if (op.type === 'remove') sim.delete(op.activityId)
    else if (sim.has(op.activityId)) sim.set(op.activityId, { ...sim.get(op.activityId), ...op.patch })
  }
  adds.forEach((addItem, idx) => {
    sim.set(addItem.activity.id, { ...addItem.activity, _seq: 1000 + idx, _wasAdded: true })
  })

  for (let d = 1; d <= totalDays; d += 1) {
    const dayItems = [...sim.values()].filter((act) => act.day === d)
    if (dayItems.length === 0) {
      const removedFromDay = [...opById.values()].find((op) => op.type === 'remove' && baseById.get(op.activityId)?.day === d)
      if (removedFromDay) {
        const orig = baseById.get(removedFromDay.activityId)
        const restorative = {
          title: 'Waktu santai & istirahat',
          description: 'Sesi santai dan pemulihan energi agar jadwal lebih ringan sesuai permintaan.',
          suggestedVisitMinutes: 90,
          order: 1,
        }
        opById.set(orig.id, { type: 'update', activityId: orig.id, reason: removedFromDay.reason, patch: restorative })
        sim.set(orig.id, { ...orig, ...restorative, _seq: orig.order || 1, _wasAdded: false })
      } else {
        const movedFromDay = [...opById.values()].find((op) => op.type === 'update' && baseById.get(op.activityId)?.day === d && op.patch?.day && op.patch.day !== d)
        if (movedFromDay) {
          const orig = baseById.get(movedFromDay.activityId)
          const fixedPatch = { ...movedFromDay.patch }
          delete fixedPatch.day
          delete fixedPatch.destinationId
          if (Object.keys(fixedPatch).length === 0) opById.delete(orig.id)
          else opById.set(orig.id, { ...movedFromDay, patch: fixedPatch })
          sim.set(orig.id, { ...orig, ...fixedPatch, day: d, destinationId: orig.destinationId, _seq: orig.order || 1, _wasAdded: false })
        } else if (d > baseTotalDays) {
          const newId = `ai-add-${d}-extra`
          const newAct = {
            id: newId,
            day: d,
            order: 1,
            destinationId: fallbackDestId,
            title: 'Eksplorasi santai & kuliner lokal',
            startTime: '09:00',
            endTime: '12:00',
            timeSlot: 'pagi',
            description: 'Waktu fleksibel untuk menikmati suasana lokal dan kuliner khas di hari tambahan.',
            suggestedVisitMinutes: 150,
          }
          adds.push({ type: 'add', activity: newAct, reason: `Menambahkan agenda untuk Hari ${d}.` })
          sim.set(newId, { ...newAct, _seq: 2000 + d, _wasAdded: true })
        }
      }
    }
  }

  for (let d = 1; d <= totalDays; d += 1) {
    const dayItems = [...sim.values()]
      .filter((act) => act.day === d)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || Number(a._wasAdded) - Number(b._wasAdded) || a._seq - b._seq)
    dayItems.forEach((act, idx) => {
      const expectedOrder = Math.min(20, idx + 1)
      if (act._wasAdded) {
        const targetAdd = adds.find((a) => a.activity.id === act.id)
        if (targetAdd) targetAdd.activity.order = expectedOrder
        return
      }
      const orig = baseById.get(act.id)
      const existingOp = opById.get(act.id)
      if (act.order !== expectedOrder) {
        if (existingOp && existingOp.type === 'update') {
          const nextPatch = { ...existingOp.patch, order: expectedOrder }
          if (orig && nextPatch.order === orig.order) delete nextPatch.order
          if (Object.keys(nextPatch).length === 0) opById.delete(act.id)
          else opById.set(act.id, { ...existingOp, patch: nextPatch })
        } else if (!existingOp && orig && orig.order !== expectedOrder) {
          opById.set(act.id, {
            type: 'update',
            activityId: act.id,
            reason: 'Menyesuaikan urutan kegiatan pada hari tersebut.',
            patch: { order: expectedOrder },
          })
        }
      }
    })
  }

  const finalChanges = [...opById.values(), ...adds].slice(0, 40)
  const effectiveMode = requestedClarify && !finalChanges.length && !tripUpdates ? 'clarify' : 'proposal'

  return {
    ...(effectiveMode === 'clarify' ? { mode: 'clarify' } : {}),
    summary,
    ...(followUpQuestion ? { followUpQuestion } : {}),
    ...(suggestedReplies?.length ? { suggestedReplies } : {}),
    changes: finalChanges,
    ...(tripUpdates ? { tripUpdates } : {}),
  }
}

export function applyProposal(base, proposal, allowed = catalogIds) {
  const parsed = modificationsSchema.safeParse(proposal)
  if (!parsed.success) throw new AIError('INVALID_OUTPUT')
  const original = validateItinerary(base, allowed)
  const targetTotalDays = parsed.data.tripUpdates?.totalDays ?? original.totalDays
  if (parsed.data.mode === 'clarify' && !parsed.data.changes.length && !parsed.data.tripUpdates) {
    return original
  }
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
  return validateItinerary({ totalDays: targetTotalDays, activities: [...activities.values()] }, allowed)
}

export function tripActivities(trip) {
  const allowed = collectTripAllowedIds(trip)
  if (trip.ai_plan) {
    const result = validateItinerary(trip.ai_plan, allowed)
    if (JSON.stringify(result).length > 40000) throw new AIError('INVALID_INPUT')
    return result
  }
  if (!Array.isArray(trip.stops) || trip.stops.length > 30) throw new AIError('INVALID_INPUT')
  const totalDays = Math.max(1, Math.min(30, Number(trip.total_days) || 1))
  const activities = []
  for (const stop of trip.stops || []) {
    for (const [index, item] of (stop.activities || []).entries()) {
      if (activities.length >= 120) throw new AIError('INVALID_INPUT')
      const absoluteDay = Math.max(1, Math.min(totalDays, (Number(stop.startDay) || 1) + (Number(item.day) || 1) - 1))
      const titleStr = String(item.title || '').trim()
      const detailStr = String(item.detail || '').trim()
      const description = ([titleStr, detailStr].filter(Boolean).join('. ') || 'Kegiatan terjadwal').slice(0, 2000)
      const minutes = Math.max(5, Math.min(720, Number(item.suggestedVisitMinutes) || 60))
      activities.push({
        id: `${stop.id}:activity:${index}`,
        day: absoluteDay,
        order: activities.filter((a) => a.day === absoluteDay).length + 1,
        destinationId: stop.destinationId,
        description,
        suggestedVisitMinutes: minutes,
      })
    }
  }
  const hasAllDaysPopulated = Array.from({ length: totalDays }, (_, i) => i + 1)
    .every((day) => activities.some((a) => a.day === day))
  if (hasAllDaysPopulated) {
    const result = validateItinerary({ totalDays, activities }, allowed)
    if (JSON.stringify(result).length > 40000) throw new AIError('INVALID_INPUT')
    return result
  }
  const parsed = itinerarySchema.safeParse({ totalDays, activities })
  if (!parsed.success) throw new AIError('INVALID_OUTPUT')
  for (const act of parsed.data.activities) requireId(act.destinationId, allowed)
  if (JSON.stringify(parsed.data).length > 40000) throw new AIError('INVALID_INPUT')
  return parsed.data
}

function buildScheduleContext(trip, base) {
  const stops = Array.isArray(trip?.stops) ? trip.stops : []
  const prefs = trip?.planning_metadata?.prefs || {}
  const stopMeta = stops.map((stop) => ({
    stopId: stop.id,
    name: stop.name,
    area: stop.area,
    province: stop.province,
    destinationId: stop.destinationId,
    startDay: stop.startDay,
    endDay: stop.endDay,
    lodging: stop.lodging,
    costPerPerson: stop.cost,
  }))
  const richActivities = []
  for (const stop of stops) {
    for (const [index, item] of (stop.activities || []).entries()) {
      const id = `${stop.id}:activity:${index}`
      const baseMatch = base.activities.find((a) => a.id === id)
      richActivities.push({
        id,
        day: baseMatch?.day || Math.max(1, (Number(stop.startDay) || 1) + (Number(item.day) || 1) - 1),
        destinationId: stop.destinationId,
        destinationName: stop.name,
        title: item.title,
        startTime: item.startTime,
        endTime: item.endTime,
        timeSlot: item.timeSlot,
        suggestedVisitMinutes: item.suggestedVisitMinutes,
        placeQuery: item.placeQuery,
        transportNote: item.transportNote,
        detail: item.detail,
      })
    }
  }
  return {
    title: trip?.title || 'Perjalanan NusaTrip',
    origin: trip?.origin || prefs?.origin || '',
    budget: Number(trip?.budget ?? prefs?.budget) || 0,
    travellers: Number(prefs?.travellers) || 1,
    transport: prefs?.transport || '',
    travelStyle: prefs?.travelStyle || '',
    stops: stopMeta,
    activities: richActivities.slice(0, 80),
  }
}

const FEATURE_REPAIR_HINTS = {
  extractPreferences: 'The previous JSON failed validation. Every preference field must be {"value":...,"status":"known"|"inferred"|"unknown"}. Unknown fields must be {"value":null,"status":"unknown"}.',
  generateQuestions: 'The previous JSON failed validation. Return {"promptSummary":string,"detectedHighlights":[string],"preferences":{...},"questions":[...]}. Unknown preference fields must be {"value":null,"status":"unknown"}.',
  modifyItinerary: 'The previous JSON failed validation. Return {"summary":string,"changes":[{"type":"update"|"remove"|"add",...}]}. Preserve existing activityId values, keep sequential per-day order from 1, and never leave any day empty.',
  recommendDestinations: 'The previous JSON failed validation. Return {"recommendations":[{"destinationId":string,"rank":integer,"explanation":string,...}]} using catalog IDs or valid custom-<slug> entries with isCustom:true, name, and province.',
  generateItinerary: 'The previous JSON failed validation. Return {"totalDays":integer,"title":string,"stops":[...],"activities":[...]} covering every day 1..totalDays using only taskData.destinationIds.',
  chat: 'The previous JSON failed validation. Return {"reply":string,"actions":[...]}.',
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
      let raw = ''
      try {
        raw = await client.complete({ messages, json: true, ...options })
      } catch (clientError) {
        if (!(clientError instanceof AIError) || clientError.code !== 'INVALID_OUTPUT' || attempt === 1) {
          throw clientError
        }
        messages.push({
          role: 'user',
          content: 'Jawaban sebelumnya terpotong karena terlalu panjang. Kembalikan 1 objek JSON utuh yang jauh lebih ringkas (description singkat <= 15 kata, maksimal 2-3 aktivitas per hari).',
        })
        continue
      }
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
        messages.push(
          { role: 'assistant', content: raw.slice(0, 24000) },
          { role: 'user', content: FEATURE_REPAIR_HINTS[feature] || 'The previous JSON failed validation. Return a corrected JSON object matching the original contract and catalog. Do not add facts or fields.' },
        )
      }
    }
  }
  return {
    chat: (input) => structured('chat', input, chatSchema, undefined, input.options),
    extractPreferences: (input) => structured('extractPreferences', input, preferencesSchema, undefined, input.options),
    generateQuestions: (input) => structured(
      'generateQuestions',
      input,
      questionsResponseSchema,
      (output) => validateQuestionsPayload(output, input.preferences),
      input.options,
      normalizeRawQuestionsOutput,
    ),
    recommendDestinations: (input) => structured('recommendDestinations', input, recommendationsSchema, (output) => {
      const ids = new Set()
      output.recommendations.sort((a, b) => a.rank - b.rank).forEach((item, i) => {
        const validCustom = isValidCustomDestId(item.destinationId) && item.isCustom === true && Boolean(item.name && item.province)
        if (!catalogIds.has(item.destinationId) && !validCustom) {
          throw new AIError('INVALID_OUTPUT')
        }
        if (ids.has(item.destinationId) || item.rank !== i + 1) throw new AIError('INVALID_OUTPUT')
        ids.add(item.destinationId)
      })
      return output
    }, input.options, normalizeRawRecommendationsOutput),
    generateItinerary: async (input) => {
      for (const id of input.destinationIds) {
        if (!catalogIds.has(id) && !isValidCustomDestId(id)) throw new AIError('INVALID_INPUT')
      }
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
      }, input.options, (raw) => normalizeRawItineraryOutput(raw, input))
    },
    modifyItinerary: (input, trip) => {
      const allowed = collectTripAllowedIds(trip)
      const base = tripActivities(trip)
      const scheduleContext = buildScheduleContext(trip, base)
      const stopDayDestMap = new Map()
      for (const stop of trip?.stops || []) {
        const start = Math.max(1, Number(stop.startDay) || 1)
        const end = Math.max(start, Number(stop.endDay) || start)
        if (stop.destinationId && allowed.has(stop.destinationId)) {
          for (let d = start; d <= end; d += 1) stopDayDestMap.set(d, stop.destinationId)
        }
      }
      return structured(
        'modifyItinerary',
        {
          instruction: input.instruction,
          ...(Array.isArray(input.history) && input.history.length ? { history: input.history } : {}),
          itinerary: base,
          scheduleContext,
        },
        modificationsSchema,
        (proposal) => {
          const hasChanges = proposal.changes.length > 0 || Boolean(proposal.tripUpdates)
          const isClarify = proposal.mode === 'clarify' && !hasChanges
          return {
            ...proposal,
            mode: isClarify ? 'clarify' : 'proposal',
            tripId: trip.id,
            baseUpdatedAt: trip.updated_at,
            base,
            proposed: isClarify ? base : applyProposal(base, proposal, allowed),
            requiresConfirmation: !isClarify && hasChanges,
          }
        },
        input.options,
        (raw) => normalizeRawModificationsOutput(raw, base, allowed, stopDayDestMap, scheduleContext),
      )
    },
  }
}
