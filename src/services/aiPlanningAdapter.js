import { destinationById, destinationList, interestOptions, transportModes } from '../data/destinations.js'
import { haversineKm, resolveOriginLocation } from '../data/originCoordinates.js'
import { isPlausiblePlaceValue } from './adaptiveExtractor.js'
import { assignTimelineSchedule, calibrateCostsToUserBudget, recalcCosts } from './itineraryMock.js'
import { buildDefaultStopTransitGuide, normalizeTransitGuide } from './travelProcedureHelper.js'
import { estimateBudget } from './recommendMock.js'
import { estimateLeg } from '../data/routes.js'
import { addDays, formatRupiah } from '../lib/format.js'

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
    const mode =
      transportModes.find((m) => transport.includes(m.id))?.id ||
      (transport.includes('pribadi') || transport.includes('mobil sendiri') || transport.includes('motor sendiri')
        ? 'pribadi'
        : transport.includes('mobil') || transport.includes('rental')
          ? 'sewa'
          : null)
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
  if (!customDestName || hasExplicitCatalog || !itinerary?.stops?.length) {
    if (itinerary && '_hasAiTitle' in itinerary) {
      const { _hasAiTitle: _ignored, ...rest } = itinerary
      return rest
    }
    return itinerary
  }

  const resolvedLoc = customLocation || resolveOriginLocation(customDestName)
  const firstStop = itinerary.stops[0]
  const anchorDest = destinationById[firstStop.destinationId]
  const hasAiTitle = Boolean(itinerary._hasAiTitle && itinerary.title)

  const rewriteText = (str) => {
    if (!str || typeof str !== 'string') return str
    let out = str
    if (anchorDest?.name) out = out.replaceAll(anchorDest.name, customDestName)
    if (anchorDest?.area) out = out.replaceAll(anchorDest.area, customDestName)
    if (anchorDest?.province && resolvedLoc?.province && anchorDest.province !== resolvedLoc.province) {
      out = out.replaceAll(anchorDest.province, resolvedLoc.province)
    }
    return out
  }

  const normalizeTransportNoteForPrefs = (note) => {
    if (prefs.transport === 'pribadi' && typeof note === 'string' && /\b(?:sewa|rental)\b/i.test(note)) {
      return 'Kendaraan pribadi (bensin & parkir)'
    }
    return note
  }

  const nextStops = itinerary.stops.map((stop, idx) => {
    if (idx !== 0) return stop
    const nextStop = {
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
        transportNote: normalizeTransportNoteForPrefs(act.transportNote),
        ...(act.accessRoute ? { accessRoute: rewriteText(normalizeTransportNoteForPrefs(act.accessRoute)) } : {}),
        ...(act.ticketInfo ? { ticketInfo: rewriteText(act.ticketInfo) } : {}),
        ...(Array.isArray(act.procedureSteps)
          ? { procedureSteps: act.procedureSteps.map((s) => rewriteText(normalizeTransportNoteForPrefs(s))) }
          : {}),
        detail: rewriteText(act.detail),
      })),
    }
    nextStop.transitGuide = buildDefaultStopTransitGuide({
      origin: itinerary.prefs?.origin || prefs.origin,
      stop: nextStop,
      transport: prefs.transport || itinerary.prefs?.transport,
      travellers: prefs.travellers || itinerary.prefs?.travellers,
    })
    return nextStop
  })

  let resolvedTitle = nextStops.length === 1 ? `Perjalanan ke ${customDestName}` : itinerary.title
  if (hasAiTitle) {
    const cleanedAiTitle = rewriteText(String(itinerary.title).trim())
    resolvedTitle = cleanedAiTitle.toLowerCase().includes(customDestName.toLowerCase())
      ? cleanedAiTitle
      : `${cleanedAiTitle} · ${customDestName}`
  }

  const { _hasAiTitle: _ignored, ...restItinerary } = itinerary
  return {
    ...restItinerary,
    title: resolvedTitle,
    stops: nextStops,
  }
}

export function buildAlignedPromptContext(prefs = {}) {
  const base = planningExtraContext(prefs)
  const destLabel = destinationById[prefs.destinationId]?.name || prefs.destinationText || ''
  const isCustomDest = Boolean(!prefs.destinationId && prefs.destinationText?.trim())
  const constraints = [
    destLabel
      ? isCustomDest
        ? `[TUJUAN KUSTOM WAJIB] User memilih ${destLabel}. Seluruh judul perjalanan ("title"), placeQuery (kawasan di ${destLabel}), nama aktivitas, dan deskripsi WAJIB berlokasi di ${destLabel} (JANGAN menyisipkan aktivitas kota katalog anchor seperti Bali/Ubud/Borobudur/Magelang).`
        : `Tujuan pilihan user: ${destLabel}`
      : '',
    prefs.origin ? `Berangkat dari: ${prefs.origin}` : '',
    prefs.budget > 0 ? `Target anggaran total: ${formatRupiah(prefs.budget)}` : '',
    prefs.travellers ? `Jumlah peserta: ${prefs.travellers} orang` : '',
    prefs.transport === 'pribadi'
      ? '[TRANSPORTASI: KENDARAAN PRIBADI] User membawa/memakai kendaraan pribadi — alokasikan biaya transport untuk bensin, tol, dan parkir. JANGAN menyarankan atau menulis "sewa kendaraan" / "mobil sewa" / "rental".'
      : '',
    '[JUDUL JELAS] Berikan "title" perjalanan berbahasa Indonesia yang jelas, menarik, dan sesuai kota tujuan.',
  ].filter(Boolean)

  const directive = constraints.length ? constraints.join('\n') : ''
  const mergedContext = [directive, base.promptContext].filter(Boolean).join('\n')
  return {
    ...base,
    ...(mergedContext ? { promptContext: mergedContext.slice(0, 2000) } : {}),
  }
}

export function toCustomDestinationId(name = '') {
  const slug = String(name || '')
    .toLowerCase()
    .replace(/^(?:sekitar(?:an)?|area|daerah|wilayah|keliling|kota|kabupaten)\s+/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `custom-${slug || 'destinasi'}`
}

export function adaptivePreferences(extracted, empty) {
  const prefs = { ...empty }
  for (const key of ['duration', 'travellers', 'interests', 'travelStyle', 'transport', 'accommodation', 'dates']) {
    if (extracted[key]?.value != null) prefs[key] = extracted[key]
  }
  if (extracted.origin?.value != null && isPlausiblePlaceValue(extracted.origin.value)) {
    prefs.origin = extracted.origin
  }
  const rawValue = String(extracted.destination?.value ?? '').trim()
  const isOpenChoice =
    extracted.destination?.status === 'known' &&
    (!rawValue || /^(?:open|rekomendasi\s*ai|pilihin(?:\s*ai)?|bebas|terserah)$/i.test(rawValue))
  if (isOpenChoice) {
    prefs.destination = {
      status: 'known',
      value: null,
      destinationId: null,
      destinationText: '',
      label: 'Rekomendasi AI',
    }
  } else if (rawValue) {
    const cleanDest = rawValue.startsWith('custom-')
      ? rawValue
          .slice(7)
          .split('-')
          .filter(Boolean)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      : rawValue
    const destination = destinationForText(cleanDest)
    if (destination) {
      prefs.destination = {
        status: extracted.destination.status,
        value: destination.id,
        destinationId: destination.id,
        destinationText: cleanDest,
        label: destination.name,
      }
    } else if (extracted.destination.status === 'known' && isPlausiblePlaceValue(cleanDest)) {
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

function resolveStopTemplate(id, aiStop = null, prefs = {}, customLocation = null) {
  const catalogDest = destinationById[id]
  if (catalogDest) {
    return {
      destinationId: catalogDest.id,
      name: aiStop?.name || catalogDest.name,
      province: aiStop?.province || catalogDest.province,
      area: aiStop?.area || catalogDest.area,
      photo: catalogDest.photo,
      alt: catalogDest.alt,
      isCustomDestination: Boolean(aiStop?.name && aiStop.name !== catalogDest.name),
      ...(aiStop?.name ? {} : {}),
    }
  }

  const labelFromId = id.startsWith('custom-')
    ? id
        .slice(7)
        .split('-')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
    : id
  const stopName = aiStop?.name || String(prefs.destinationText || '').trim() || labelFromId
  const stopArea = aiStop?.area || stopName
  const resolvedLoc = customLocation || resolveOriginLocation(stopArea) || resolveOriginLocation(stopName)
  const fallbackAnchor = resolveNearestCatalogDestination(stopArea || stopName)

  return {
    destinationId: id,
    name: stopName,
    province: aiStop?.province || resolvedLoc?.province || 'Indonesia',
    area: stopArea,
    photo: fallbackAnchor.photo,
    alt: stopName,
    isCustomDestination: true,
    customCoordinates: resolvedLoc ? { lat: resolvedLoc.lat, lng: resolvedLoc.lng } : null,
    landmass: resolvedLoc?.landmass,
  }
}

export function generatedItinerary(plan, prefs, selected, customLocation = null) {
  if (!plan || plan.totalDays !== prefs.days || !Array.isArray(plan.activities) || !plan.activities.length) {
    throw new Error('Durasi itinerary AI tidak sesuai rencana.')
  }

  const startDate = prefs.dates?.start || addDays(new Date().toISOString().slice(0, 10), 14)
  const endDate = addDays(startDate, Math.max(1, plan.totalDays) - 1)
  const travellers = Math.max(1, Number(prefs.travellers) || 1)
  const aiStopsByDestId = new Map((plan.stops || []).map((s) => [s.destinationId, s]))
  const selectedSet = new Set(selected)
  const ordered = [...plan.activities].sort((a, b) => a.day - b.day || a.order - b.order)

  const stops = []
  const dayCounters = new Map()
  for (const activity of ordered) {
    let stop = stops.at(-1)
    if (!stop || stop.destinationId !== activity.destinationId) {
      if (!selectedSet.has(activity.destinationId)) {
        throw new Error('Destinasi jawaban AI tidak sesuai pilihan.')
      }
      const aiStop = aiStopsByDestId.get(activity.destinationId) || null
      const template = resolveStopTemplate(activity.destinationId, aiStop, prefs, stops.length === 0 ? customLocation : null)
      stop = {
        ...template,
        id: `${activity.destinationId}-${stops.length}`,
        startDay: aiStop?.startDay || activity.day,
        endDay: aiStop?.endDay || activity.day,
        date: addDays(startDate, activity.day - 1),
        lodging: aiStop?.lodging || '',
        _aiStop: aiStop,
        activities: [],
      }
      stops.push(stop)
    }
    stop.endDay = Math.max(stop.endDay, activity.day)
    const idxInDay = dayCounters.get(activity.day) || 0
    dayCounters.set(activity.day, idxInDay + 1)
    const destForSchedule = {
      name: stop.name,
      area: stop.area,
      province: stop.province,
    }
    const rawNote = activity.transportNote || undefined
    const safeTransportNote =
      prefs.transport === 'pribadi' && typeof rawNote === 'string' && /\b(?:sewa|rental)\b/i.test(rawNote)
        ? 'Kendaraan pribadi (bensin & parkir)'
        : rawNote
    stop.activities.push(
      assignTimelineSchedule(
        {
          day: activity.day - stop.startDay + 1,
          title: activity.title || undefined,
          startTime: activity.startTime || undefined,
          endTime: activity.endTime || undefined,
          timeSlot: activity.timeSlot || undefined,
          placeQuery: activity.placeQuery || undefined,
          transportNote: safeTransportNote || (prefs.transport === 'pribadi' ? 'Kendaraan pribadi (bensin & tol)' : undefined),
          ...(activity.accessRoute ? { accessRoute: activity.accessRoute } : {}),
          ...(activity.ticketInfo ? { ticketInfo: activity.ticketInfo } : {}),
          ...(Array.isArray(activity.procedureSteps) && activity.procedureSteps.length
            ? { procedureSteps: activity.procedureSteps }
            : {}),
          detail: activity.description,
          suggestedVisitMinutes: activity.suggestedVisitMinutes,
        },
        idxInDay,
        destForSchedule,
        prefs.transport,
      ),
    )
  }

  let hasAllAiCosts = stops.length > 0 && stops.every((s) => s._aiStop && (s._aiStop.stayAndActivitiesBudgetShare != null || s._aiStop.transportBudgetShare != null))

  stops.forEach((stop, index) => {
    const aiStop = stop._aiStop
    const stopDays = Math.max(1, stop.endDay - stop.startDay + 1)
    const catalogRef = destinationById[stop.destinationId] || resolveNearestCatalogDestination(stop.name)

    if (aiStop?.travelInMode) {
      stop.travelIn = {
        hours: Number(aiStop.travelInHours) || (index === 0 ? 2.5 : 2),
        mode:
          prefs.transport === 'pribadi' && /\b(?:sewa|rental)\b/i.test(aiStop.travelInMode)
            ? aiStop.travelInMode.replace(/\b(?:sewa|rental)\b/gi, 'pribadi')
            : aiStop.travelInMode,
      }
    } else if (index > 0 && destinationById[stops[index - 1].destinationId] && destinationById[stop.destinationId]) {
      stop.travelIn = estimateLeg(stops[index - 1].destinationId, stop.destinationId)
    } else {
      stop.travelIn = {
        hours: index === 0 ? 2.5 : 2,
        mode:
          prefs.transport === 'pribadi'
            ? `Dari ${prefs.origin || 'titik awal'}, kendaraan pribadi (bensin & tol)`
            : `Dari ${prefs.origin || 'titik awal'}, ${prefs.transport || 'pesawat'}`,
      }
    }

    if (hasAllAiCosts) {
      const totalStay = Math.max(0, Number(aiStop.stayAndActivitiesBudgetShare) || 0)
      stop.cost = Math.max(0, Math.round(totalStay / travellers))
      stop.transportCost = Math.max(0, Math.round(Number(aiStop.transportBudgetShare) || 0))
    } else {
      stop.cost = Math.round(estimateBudget(catalogRef, stopDays, prefs.transport) * 0.86)
    }
    if (!stop.lodging) {
      stop.lodging = stopDays === 1 && prefs.days === 1 && prefs.accommodation !== 'ya'
        ? 'Tanpa menginap (one day trip)'
        : `Penginapan sesuai anggaran di sekitar ${stop.area}`
    }
    stop.transitGuide = normalizeTransitGuide(aiStop?.transitGuide, {
      origin: index === 0 ? prefs.origin : stops[index - 1]?.area || stops[index - 1]?.name,
      stop,
      transport: index === 0 ? prefs.transport : stop.travelIn?.mode || prefs.transport,
      travellers,
    })
    delete stop._aiStop
  })

  const aiTitle = typeof plan.title === 'string' ? plan.title.trim() : ''
  const cleanPrefs = {
    origin: prefs.origin ?? '',
    destinationText: prefs.destinationText ?? '',
    budget: Number(prefs.budget) || 0,
    days: plan.totalDays,
    travellers,
    transport: prefs.transport ?? 'pesawat',
    interests: prefs.interests ?? [],
    destinationId: prefs.destinationId ?? '',
    travelStyle: prefs.travelStyle ?? 'seimbang',
    companions: prefs.companions ?? '',
    accommodation: prefs.accommodation ?? '',
    promptText: prefs.promptText ?? '',
  }

  let assembled = {
    id: crypto.randomUUID(),
    status: 'draft',
    source: 'ai',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    title:
      aiTitle ||
      (stops.length === 1
        ? `Perjalanan ke ${stops[0].name}`
        : stops.length === 2
          ? `${stops[0].name} dan ${stops[1].name}`
          : `${stops[0].name}, ${stops[1].name}, dan ${stops.length - 2} tempat lain`),
    ...(aiTitle ? { _hasAiTitle: true } : {}),
    ...(plan.planningSummary ? { planningSummary: plan.planningSummary } : {}),
    ...(plan.transportAllocationNote ? { transportAllocationNote: plan.transportAllocationNote } : {}),
    startDate,
    endDate,
    totalDays: plan.totalDays,
    prefs: cleanPrefs,
    stops,
    facts: plan.facts,
    revisions: [],
  }

  const targetBudget = Number(cleanPrefs.budget) || 0
  if (hasAllAiCosts) {
    // Normalize AI budget shares proportionally to match explicit user target budget if supplied, without overwriting AI lodging
    const currentStay = assembled.stops.reduce((sum, s) => sum + s.cost * travellers, 0)
    const currentTrans = assembled.stops.reduce((sum, s) => sum + (s.transportCost || 0), 0)
    const currentSum = currentStay + currentTrans
    if (targetBudget > 0 && currentSum > 0 && currentSum !== targetBudget) {
      const ratio = targetBudget / currentSum
      assembled.stops = assembled.stops.map((s) => ({
        ...s,
        cost: Math.max(0, Math.round((s.cost * travellers * ratio) / travellers)),
        transportCost: Math.max(0, Math.round((s.transportCost || 0) * ratio)),
      }))
      const actualStay = assembled.stops.reduce((sum, s) => sum + s.cost * travellers, 0)
      const actualTrans = assembled.stops.reduce((sum, s) => sum + (s.transportCost || 0), 0)
      const delta = targetBudget - (actualStay + actualTrans)
      if (delta !== 0 && assembled.stops[0]) {
        assembled.stops[0] = {
          ...assembled.stops[0],
          transportCost: Math.max(0, (assembled.stops[0].transportCost || 0) + delta),
        }
      }
    }
    assembled = { ...assembled, costs: recalcCosts(assembled) }
  } else {
    const aiLodgings = assembled.stops.map((s) => (plan.stops?.length ? s.lodging : ''))
    assembled = calibrateCostsToUserBudget(assembled)
    assembled.stops = assembled.stops.map((s, idx) => (aiLodgings[idx] ? { ...s, lodging: aiLodgings[idx] } : s))
  }

  // Only run legacy custom rewrite if stop came from a mismatched catalog anchor (e.g. legacy borobudur anchor for Bandung)
  const needsCustomRewrite =
    !cleanPrefs.destinationId &&
    Boolean(cleanPrefs.destinationText?.trim()) &&
    assembled.stops.some((s) => Boolean(destinationById[s.destinationId]) && s.name !== cleanPrefs.destinationText.trim())
  if (needsCustomRewrite) {
    return applyCustomDestinationToItinerary(assembled, prefs, customLocation)
  }

  const { _hasAiTitle: _ignored, ...cleanAssembled } = assembled
  return cleanAssembled
}
