import { destinationById, destinationList, interestOptions, transportModes } from '../data/destinations.js'
import { haversineKm, resolveOriginLocation } from '../data/originCoordinates.js'
import { assignTimelineSchedule, buildItinerary, calibrateCostsToUserBudget } from './itineraryMock.js'
import { estimateBudget } from './recommendMock.js'
import { estimateLeg } from '../data/routes.js'
import { addDays } from '../lib/format.js'

const fields = ['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation']
const field = (value) => ({ value: value ?? null, status: value == null ? 'unknown' : 'known' })

export function planningPreferences(prefs) {
  const values = { destination: destinationById[prefs.destinationId]?.name || prefs.destinationText || null,
    origin: prefs.origin || null, dates: prefs.dates || null, duration: prefs.days,
    budget: prefs.budget, budgetType: 'total', travellers: prefs.travellers,
    companions: prefs.companions || null, interests: prefs.interests?.length ? prefs.interests : null,
    transport: prefs.transport || null, travelStyle: prefs.travelStyle || null, accommodation: prefs.accommodation || null }
  return Object.fromEntries(fields.map((key) => [key, field(values[key])]))
}

export function planningExtraContext(prefs) {
  const result = {}
  if (prefs.promptText && typeof prefs.promptText === 'string' && prefs.promptText.trim()) {
    result.promptContext = prefs.promptText.trim().slice(0, 2000)
  }
  if (Array.isArray(prefs.customAnswers) && prefs.customAnswers.length > 0) {
    const valid = prefs.customAnswers
      .filter((item) => item?.question && item?.answer)
      .slice(0, 12)
      .map((item) => ({ question: String(item.question).slice(0, 200), answer: String(item.answer).slice(0, 200) }))
    if (valid.length > 0) result.questionAnswers = valid
  }
  return result
}

export function destinationForText(text) {
  if (!text) return null
  const value = text.toLowerCase().trim()
  const tokens = value.split(/[^\p{L}\p{N}]+/u).filter((token) => token.length >= 4 && !['pulau', 'taman', 'gunung', 'pantai', 'danau'].includes(token))
  return destinationList.find((d) => d.id === value || d.name.toLowerCase() === value)
    || destinationList.find((d) => value.includes(d.name.toLowerCase()))
    || destinationList.find((d) => tokens.some((token) => d.name.toLowerCase().split(/[^\p{L}\p{N}]+/u).includes(token)))
    || destinationList.find((d) => [d.area, d.province].some((s) => s && value.includes(s.toLowerCase())))
}

export function extractedPlanningPatch(extracted) {
  const patch = {}
  const value = (key) => extracted[key]?.status !== 'unknown' ? extracted[key]?.value : null
  for (const key of ['origin', 'travelStyle', 'accommodation', 'companions', 'dates']) if (value(key) != null) patch[key] = value(key)
  if (value('duration')) patch.days = value('duration')
  if (value('travellers')) patch.travellers = value('travellers')
  if (value('destination')) {
    patch.destinationText = value('destination')
    patch.destinationId = destinationForText(value('destination'))?.id || ''
  }
  if (value('interests')) patch.interests = value('interests').filter((id) => interestOptions.some((option) => option.id === id))
  if (value('transport')) {
    const transport = value('transport').toLowerCase()
    const mode = transportModes.find((m) => transport.includes(m.id))?.id || (transport.includes('mobil') ? 'sewa' : null)
    if (mode) patch.transport = mode
  }
  const basis = value('budgetType')
  if (value('budget') != null && basis) {
    const travellers = value('travellers')
    const days = value('duration')
    if ((!basis.includes('per_person') || travellers) && (!basis.includes('per_day') || days)) {
      patch.budget = value('budget') * (basis.includes('per_person') ? travellers : 1) * (basis.includes('per_day') ? days : 1)
    }
  }
  return patch
}

export function resolveNearestCatalogDestination(destinationText) {
  const coords = resolveOriginLocation(destinationText)
  if (coords) {
    let best = destinationList[0]
    let bestKm = Infinity
    for (const item of destinationList) {
      if (!item.coordinates) continue
      const km = haversineKm(coords, item.coordinates)
      if (km < bestKm) {
        bestKm = km
        best = item
      }
    }
    return best
  }
  return destinationById['ubud-sawah'] || destinationList[0]
}

export function applyCustomDestinationToItinerary(itinerary, prefs = {}, customLocation = null) {
  const customDestName = String(prefs.destinationText || '').trim()
  const hasExplicitCatalog = Boolean(prefs.destinationId && destinationById[prefs.destinationId])
  if (!customDestName || hasExplicitCatalog || !itinerary?.stops?.length) return itinerary

  const resolvedLoc = customLocation || resolveOriginLocation(customDestName)
  const firstStop = itinerary.stops[0]
  const anchorDest = destinationById[firstStop.destinationId]

  const rewriteText = (str) => {
    if (!str || typeof str !== 'string') return str
    let out = str
    if (anchorDest?.name) out = out.replaceAll(anchorDest.name, customDestName)
    if (anchorDest?.area) out = out.replaceAll(anchorDest.area, customDestName)
    return out
  }

  const nextStops = itinerary.stops.map((stop, idx) => {
    if (idx !== 0) return stop
    return {
      ...stop,
      name: customDestName,
      area: customDestName,
      province: resolvedLoc?.province || 'Indonesia',
      isCustomDestination: true,
      customCoordinates: resolvedLoc ? { lat: resolvedLoc.lat, lng: resolvedLoc.lng } : stop.customCoordinates || null,
      landmass: resolvedLoc?.landmass || stop.landmass,
      lodging: rewriteText(stop.lodging),
      activities: (stop.activities || []).map((act) => ({
        ...act,
        title: rewriteText(act.title),
        placeQuery:
          act.placeQuery && act.placeQuery.toLowerCase().includes(customDestName.toLowerCase())
            ? act.placeQuery
            : `${customDestName}, ${resolvedLoc?.province || 'Indonesia'}`,
        detail: itinerary.source === 'ai' ? act.detail : rewriteText(act.detail),
      })),
    }
  })

  return {
    ...itinerary,
    title: nextStops.length === 1 ? `Perjalanan ke ${customDestName}` : itinerary.title,
    stops: nextStops,
  }
}

export function adaptivePreferences(extracted, empty) {
  const prefs = { ...empty }
  for (const key of ['origin', 'duration', 'travellers', 'interests', 'travelStyle', 'transport', 'accommodation', 'dates']) {
    if (extracted[key]?.value != null) prefs[key] = extracted[key]
  }
  if (extracted.destination?.value) {
    const cleanDest = String(extracted.destination.value).trim()
    const destination = destinationForText(cleanDest)
    if (destination) {
      prefs.destination = {
        status: extracted.destination.status,
        value: destination.id,
        destinationId: destination.id,
        destinationText: cleanDest,
        label: destination.name,
      }
    } else if (extracted.destination.status === 'known') {
      prefs.destination = {
        status: 'known',
        value: 'custom',
        destinationId: '',
        destinationText: cleanDest,
        label: cleanDest,
      }
    }
  }
  if (extracted.budget?.value != null) prefs.budget = { ...extracted.budget, basis: extracted.budgetType?.value || 'unknown' }
  const companions = extracted.companions?.value?.toLowerCase() || ''
  const group = companions.includes('pasang')
    ? 'pasangan'
    : companions.includes('keluarga')
      ? 'keluarga'
      : companions.includes('teman')
        ? 'teman'
        : companions.includes('rombongan') || companions.includes('grup') || companions.includes('kantor')
          ? 'rombongan'
          : companions.includes('sendiri') || companions.includes('solo')
            ? 'sendiri'
            : null
  if (group) prefs.travelGroup = { value: group, status: extracted.companions.status }
  const patch = extractedPlanningPatch(extracted)
  if (patch.transport) prefs.transport = { value: patch.transport, status: extracted.transport.status }
  if (patch.interests?.length) prefs.interests = { value: patch.interests, status: extracted.interests.status }
  return prefs
}

export function generatedItinerary(plan, prefs, selected) {
  const shell = buildItinerary({ prefs, selectIds: selected, startDate: prefs.dates?.start || null })
  if (!shell || plan.totalDays !== prefs.days) throw new Error('Durasi itinerary AI tidak sesuai rencana.')
  const ordered = [...plan.activities].sort((a, b) => a.day - b.day || a.order - b.order)
  const stops = []
  const dayCounters = new Map()
  for (const activity of ordered) {
    let stop = stops.at(-1)
    if (!stop || stop.destinationId !== activity.destinationId) {
      const template = shell.stops.find((s) => s.destinationId === activity.destinationId)
      if (!template) throw new Error('Destinasi jawaban AI tidak sesuai pilihan.')
      stop = { ...template, id: `${template.destinationId}-${stops.length}`, startDay: activity.day, endDay: activity.day,
        date: addDays(shell.startDate, activity.day - 1), activities: [] }
      stops.push(stop)
    }
    stop.endDay = activity.day
    const idxInDay = dayCounters.get(activity.day) || 0
    dayCounters.set(activity.day, idxInDay + 1)
    const dest = destinationById[activity.destinationId]
    stop.activities.push(
      assignTimelineSchedule(
        {
          day: activity.day - stop.startDay + 1,
          title: activity.title || undefined,
          startTime: activity.startTime || undefined,
          endTime: activity.endTime || undefined,
          timeSlot: activity.timeSlot || undefined,
          placeQuery: activity.placeQuery || undefined,
          transportNote: activity.transportNote || undefined,
          detail: activity.description,
          suggestedVisitMinutes: activity.suggestedVisitMinutes,
        },
        idxInDay,
        dest,
      ),
    )
  }
  stops.forEach((stop, index) => {
    stop.cost = Math.round(estimateBudget(destinationById[stop.destinationId], stop.endDay - stop.startDay + 1, prefs.transport) * 0.86)
    stop.travelIn = index ? estimateLeg(stops[index - 1].destinationId, stop.destinationId) : { hours: 2.5, mode: `Dari ${prefs.origin || 'titik awal'}, ${prefs.transport || 'pesawat'}` }
  })
  const raw = { ...shell, id: crypto.randomUUID(), stops, prefs: { ...prefs, ...shell.prefs }, source: 'ai', status: 'draft', facts: plan.facts }
  return applyCustomDestinationToItinerary(calibrateCostsToUserBudget(raw), prefs)
}
