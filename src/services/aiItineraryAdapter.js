import { addDays } from '../lib/format.js'
import { resolveOriginLocation } from '../data/originCoordinates.js'
import { calibrateCostsToUserBudget, recalcCosts } from './itineraryMock.js'
import { normalizeTransitGuide } from './travelProcedureHelper.js'

const DEFAULT_ADD_SLOTS = [
  { startTime: '08:30', endTime: '10:30', timeSlot: 'pagi' },
  { startTime: '12:00', endTime: '14:00', timeSlot: 'siang' },
  { startTime: '15:30', endTime: '17:30', timeSlot: 'sore' },
  { startTime: '19:00', endTime: '20:30', timeSlot: 'malam' },
]

const ACTION_LABELS = {
  update: 'Diubah',
  add: 'Ditambah',
  remove: 'Dihapus',
  trip: 'Penyesuaian Rencana',
}

function parseTimeMinutes(hhmm) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim())
  if (!match) return null
  const hours = Number(match[1])
  const mins = Number(match[2])
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null
  return hours * 60 + mins
}

function formatMinutesTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(totalMinutes)))
  const hours = String(Math.floor(clamped / 60)).padStart(2, '0')
  const mins = String(clamped % 60).padStart(2, '0')
  return `${hours}:${mins}`
}

function slotForStartTime(hhmm) {
  const mins = parseTimeMinutes(hhmm)
  if (mins === null) return undefined
  if (mins < 11 * 60) return 'pagi'
  if (mins < 15 * 60) return 'siang'
  if (mins < 18 * 60) return 'sore'
  return 'malam'
}

function stripDuplicateTitlePrefix(description, title) {
  const desc = String(description || '').trim()
  const cleanTitle = String(title || '').trim()
  if (!desc || !cleanTitle) return desc
  const escaped = cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const stripped = desc.replace(new RegExp(`^${escaped}[.!?]?\\s*`, 'i'), '').trim()
  return stripped || desc
}

function resizeStopsForTotalDays(stops, prevTotalDays, targetTotalDays, startDate) {
  if (!stops.length || targetTotalDays === prevTotalDays) return stops
  let nextStops = structuredClone(stops)
  if (targetTotalDays > prevTotalDays) {
    const extra = targetTotalDays - prevTotalDays
    const lastIdx = nextStops.length - 1
    const lastStop = nextStops[lastIdx]
    const prevLen = Math.max(1, (lastStop.endDay || 1) - (lastStop.startDay || 1) + 1)
    const nextLen = prevLen + extra
    nextStops[lastIdx] = {
      ...lastStop,
      endDay: (lastStop.endDay || prevTotalDays) + extra,
      cost: Math.max(100000, Math.round((Number(lastStop.cost) || 0) * (nextLen / prevLen))),
    }
    return nextStops
  }

  // Shortening totalDays: trim from the last stop(s) safely while keeping >= 1 stop
  let remainingToCut = prevTotalDays - targetTotalDays
  while (remainingToCut > 0 && nextStops.length > 0) {
    const lastIdx = nextStops.length - 1
    const lastStop = nextStops[lastIdx]
    const len = Math.max(1, (lastStop.endDay || 1) - (lastStop.startDay || 1) + 1)
    if (len > remainingToCut) {
      const nextLen = len - remainingToCut
      nextStops[lastIdx] = {
        ...lastStop,
        endDay: lastStop.endDay - remainingToCut,
        activities: (lastStop.activities || []).filter((a) => (Number(a.day) || 1) <= nextLen),
        cost: Math.max(100000, Math.round((Number(lastStop.cost) || 0) * (nextLen / len))),
      }
      remainingToCut = 0
    } else if (nextStops.length > 1) {
      nextStops.pop()
      remainingToCut -= len
    } else {
      nextStops[0] = {
        ...lastStop,
        endDay: Math.max(lastStop.startDay || 1, (lastStop.startDay || 1) + Math.max(1, targetTotalDays) - 1),
        activities: (lastStop.activities || []).filter((a) => (Number(a.day) || 1) <= Math.max(1, targetTotalDays)),
      }
      remainingToCut = 0
    }
  }

  let cursor = 0
  return nextStops.map((stop) => {
    const len = Math.max(1, (stop.endDay || 1) - (stop.startDay || 1) + 1)
    const startDay = cursor + 1
    cursor += len
    return {
      ...stop,
      startDay,
      endDay: cursor,
      ...(startDate ? { date: addDays(startDate, startDay - 1) } : {}),
    }
  })
}

export function currentActivities(itinerary) {
  const activities = []
  const totalDays = Math.max(1, Number(itinerary?.totalDays) || 1)
  for (const stop of itinerary?.stops || []) {
    for (const [index, item] of (stop.activities || []).entries()) {
      const day = Math.max(1, Math.min(totalDays, (Number(stop.startDay) || 1) + (Number(item.day) || 1) - 1))
      const titleStr = String(item.title || '').trim()
      const detailStr = String(item.detail || '').trim()
      const description = ([titleStr, detailStr].filter(Boolean).join('. ') || 'Kegiatan terjadwal').slice(0, 2000)
      const suggestedVisitMinutes = Math.max(5, Math.min(720, Number(item.suggestedVisitMinutes) || 60))
      activities.push({
        id: `${stop.id}:activity:${index}`,
        day,
        order: activities.filter((a) => a.day === day).length + 1,
        destinationId: stop.destinationId,
        description,
        suggestedVisitMinutes,
      })
    }
  }
  return { totalDays, activities }
}

export function buildLocalTripProposalFallback(itinerary, instruction = '') {
  const text = String(instruction || '').toLowerCase()
  const base = currentActivities(itinerary)
  const wantsCheaper = /turunkan\s*biaya|lebih\s*hemat|lebih\s*murah|kurangi\s*biaya|pangkas\s*biaya|penginapan.*hemat/.test(text)
  const wantsShorter = itinerary.totalDays > 1 && /kurangi\s*(1|satu)\s*hari|pangkas\s*(1|satu)\s*hari|padatkan.*pendek|lebih\s*pendek/.test(text)

  if (!wantsCheaper && !wantsShorter) return null

  const tripUpdates = {}
  const parts = []
  if (wantsCheaper) {
    tripUpdates.costFactor = 0.85
    parts.push('menurunkan estimasi biaya & opsi penginapan sekitar 15% lebih hemat')
  }
  if (wantsShorter) {
    tripUpdates.totalDays = Math.max(1, itinerary.totalDays - 1)
    parts.push(`memadatkan durasi menjadi ${tripUpdates.totalDays} hari`)
  }

  return {
    mode: 'proposal',
    summary: `Siap, aku sudah siapkan penyesuaian untuk ${parts.join(' sekaligus ')}.`,
    changes: [],
    tripUpdates,
    base,
    proposed: {
      totalDays: tripUpdates.totalDays ?? base.totalDays,
      activities: base.activities.filter((a) => a.day <= (tripUpdates.totalDays ?? base.totalDays)),
    },
    requiresConfirmation: true,
  }
}

export function reviewAIProposal(itinerary, proposal, instruction = '') {
  if (!proposal?.requiresConfirmation || !proposal.base || !proposal.proposed || !Array.isArray(proposal.changes)) {
    throw new Error('Usulan AI tidak valid.')
  }
  if (JSON.stringify(currentActivities(itinerary)) !== JSON.stringify(proposal.base)) {
    throw new Error('Itinerary berubah. Minta usulan baru sebelum menerapkan.')
  }

  const tripUpdates = proposal.tripUpdates && typeof proposal.tripUpdates === 'object' ? proposal.tripUpdates : null
  const instrText = String(instruction || '').toLowerCase()
  const targetTotalDays = tripUpdates?.totalDays
    ? Math.max(1, Math.min(30, Number(tripUpdates.totalDays)))
    : itinerary.totalDays

  // Adjust stop day boundaries BEFORE mapping proposed activities when totalDays changes
  let stops = resizeStopsForTotalDays(itinerary.stops, itinerary.totalDays, targetTotalDays, itinerary.startDate)
  if (stops.length > 0 && (stops[stops.length - 1].endDay || 1) < targetTotalDays) {
    stops[stops.length - 1] = { ...stops[stops.length - 1], endDay: targetTotalDays }
  }
  const originalLookup = new Map()
  for (const stop of itinerary.stops) {
    for (const [index, item] of (stop.activities || []).entries()) {
      originalLookup.set(`${stop.id}:activity:${index}`, {
        stopName: stop.name,
        day: (Number(stop.startDay) || 1) + (Number(item.day) || 1) - 1,
        activity: item,
      })
    }
  }

  // Track activities explicitly edited/added by AI changes so day-based stop matching handles nearby-spot edits cleanly
  const explicitEditedIds = new Set()
  for (const change of proposal.changes) {
    if (change.type === 'add' && change.activity?.id) explicitEditedIds.add(change.activity.id)
    else if (change.type === 'update' && change.activityId) explicitEditedIds.add(change.activityId)
  }

  // Track mapped activities by ID for readable diff generation
  const mappedLookup = new Map()
  const assigned = new Set()

  stops = stops.map((stop) => {
    const planned = proposal.proposed.activities
      .filter(
        (a) =>
          a.day >= stop.startDay &&
          a.day <= stop.endDay &&
          (a.destinationId === stop.destinationId || explicitEditedIds.has(a.id)),
      )
      .sort((a, b) => a.day - b.day || a.order - b.order)

    for (const activity of planned) {
      if (assigned.has(activity.id)) {
        throw new Error('Usulan tidak cocok dengan blok destinasi. Minta perubahan dalam destinasi yang sama.')
      }
      assigned.add(activity.id)
    }

    const activities = planned.map((activity) => {
      const index = proposal.base.activities.findIndex((a) => a.id === activity.id)
      const previous = index >= 0 ? proposal.base.activities[index] : null
      const localIndex = activity.id.startsWith(`${stop.id}:activity:`)
        ? Number(activity.id.slice(`${stop.id}:activity:`.length))
        : -1
      const origStop = itinerary.stops.find((s) => s.id === stop.id) || stop
      const existingLocal =
        (localIndex >= 0 ? origStop.activities?.[localIndex] : null) ||
        originalLookup.get(activity.id)?.activity ||
        null

      if (previous && JSON.stringify(previous) === JSON.stringify(activity) && existingLocal) {
        mappedLookup.set(activity.id, existingLocal)
        return existingLocal
      }

      const descChanged = !previous || activity.description !== previous.description
      const nextTitle = activity.title
        ? activity.title
        : !descChanged && existingLocal?.title
          ? existingLocal.title
          : activity.description
            ? activity.description.split(/[.!?]/)[0].trim().slice(0, 64) || 'Kegiatan yang diusulkan'
            : existingLocal?.title || 'Kegiatan yang diusulkan'

      const nextDetail = !descChanged && existingLocal?.detail !== undefined
        ? existingLocal.detail
        : activity.title
          ? stripDuplicateTitlePrefix(activity.description, nextTitle)
          : activity.description

      const fallbackSlot = DEFAULT_ADD_SLOTS[(Math.max(1, activity.order || 1) - 1) % DEFAULT_ADD_SLOTS.length]
      const nextMinutes = activity.suggestedVisitMinutes || existingLocal?.suggestedVisitMinutes || 60
      let nextStart = activity.startTime || existingLocal?.startTime || (!existingLocal ? fallbackSlot.startTime : undefined)
      let nextEnd = activity.endTime || (!existingLocal ? fallbackSlot.endTime : existingLocal?.endTime)
      let nextSlot = activity.timeSlot || existingLocal?.timeSlot || (!existingLocal ? fallbackSlot.timeSlot : undefined)

      if (activity.startTime && activity.startTime !== existingLocal?.startTime) {
        const startMins = parseTimeMinutes(activity.startTime)
        const existingEndMins = parseTimeMinutes(nextEnd)
        if (!activity.endTime && startMins !== null && (existingEndMins === null || existingEndMins <= startMins)) {
          nextEnd = formatMinutesTime(startMins + nextMinutes)
        }
        if (!activity.timeSlot) {
          nextSlot = slotForStartTime(activity.startTime) || nextSlot
        }
      }

      const mapped = {
        ...(existingLocal ? {
          ...(existingLocal.placeQuery ? { placeQuery: existingLocal.placeQuery } : {}),
          ...(existingLocal.transportNote ? { transportNote: existingLocal.transportNote } : {}),
          ...(existingLocal.accessRoute ? { accessRoute: existingLocal.accessRoute } : {}),
          ...(existingLocal.ticketInfo ? { ticketInfo: existingLocal.ticketInfo } : {}),
          ...(Array.isArray(existingLocal.procedureSteps) && existingLocal.procedureSteps.length
            ? { procedureSteps: existingLocal.procedureSteps }
            : {}),
        } : {}),
        ...(nextStart ? { startTime: nextStart } : {}),
        ...(nextEnd ? { endTime: nextEnd } : {}),
        ...(nextSlot ? { timeSlot: nextSlot } : {}),
        ...(activity.placeQuery ? { placeQuery: activity.placeQuery } : {}),
        ...(activity.transportNote ? { transportNote: activity.transportNote } : {}),
        ...(activity.accessRoute ? { accessRoute: activity.accessRoute } : {}),
        ...(activity.ticketInfo ? { ticketInfo: activity.ticketInfo } : {}),
        ...(Array.isArray(activity.procedureSteps) && activity.procedureSteps.length
          ? { procedureSteps: activity.procedureSteps }
          : {}),
        day: activity.day - stop.startDay + 1,
        title: nextTitle,
        detail: nextDetail,
        suggestedVisitMinutes: nextMinutes,
      }
      mappedLookup.set(activity.id, mapped)
      return mapped
    })

    return JSON.stringify(activities) === JSON.stringify(stop.activities) ? stop : { ...stop, activities }
  })

  if (assigned.size !== proposal.proposed.activities.length) {
    throw new Error('Usulan lintas blok destinasi belum didukung linimasa ini. Minta perubahan dalam destinasi yang sama.')
  }

  // Build readable changes (filtering out internal renumbering noise when meaningful changes exist)
  const rawChanges = proposal.changes
  const meaningfulChanges = rawChanges.filter(
    (c) => !(c.type === 'update' && c.reason === 'Menyesuaikan urutan kegiatan pada hari tersebut.'),
  )
  const displayChanges = meaningfulChanges.length ? meaningfulChanges : rawChanges

  const changes = displayChanges.map((change) => {
    if (change.type === 'add') {
      const act = change.activity
      const mapped = mappedLookup.get(act.id)
      const labelTitle = mapped?.title || act.title || 'Aktivitas Baru'
      const timePrefix = mapped?.startTime ? `${mapped.startTime} · ` : ''
      return {
        target: `Hari ${act.day} · ${labelTitle}`,
        action: 'add',
        actionLabel: ACTION_LABELS.add,
        day: act.day,
        after: `${timePrefix}${labelTitle}`,
        text: change.reason,
      }
    }
    const id = change.activityId
    const orig = originalLookup.get(id)
    const mapped = mappedLookup.get(id)
    const dayNum = orig?.day || mapped?.day || null
    const origTitle = orig?.activity?.title || orig?.stopName || 'Aktivitas'
    const nextTitle = mapped?.title || origTitle
    const actionType = change.type === 'remove' ? 'remove' : 'update'
    const origTime = orig?.activity?.startTime ? `${orig.activity.startTime} · ` : ''
    const nextTime = mapped?.startTime ? `${mapped.startTime} · ` : ''
    return {
      target: `${dayNum ? `Hari ${dayNum} · ` : ''}${origTitle}`,
      action: actionType,
      actionLabel: ACTION_LABELS[actionType] || 'Diubah',
      day: dayNum,
      ...(orig ? { before: `${origTime}${origTitle}` } : {}),
      ...(actionType === 'update' && mapped ? { after: `${nextTime}${nextTitle}` } : {}),
      text: change.reason,
    }
  })

  let nextItineraryTitle = ''
  let nextTotalDays = targetTotalDays
  let nextEndDate = itinerary.startDate
    ? addDays(itinerary.startDate, Math.max(0, nextTotalDays - 1))
    : itinerary.endDate
  let nextPrefs = { ...(itinerary.prefs || {}) }
  let shouldRecalcOrCalibrate = false

  if (tripUpdates?.totalDays && tripUpdates.totalDays !== itinerary.totalDays) {
    changes.push({
      target: 'Durasi Perjalanan',
      action: 'trip',
      actionLabel: ACTION_LABELS.trip,
      text: `Durasi perjalanan disesuaikan dari ${itinerary.totalDays} hari menjadi ${nextTotalDays} hari.`,
    })
  } else if (!tripUpdates?.totalDays && nextTotalDays > 1 && /kurangi\s*(1|satu)\s*hari|pangkas\s*(1|satu)\s*hari|padatkan.*pendek|lebih\s*pendek/.test(instrText)) {
    const lastStop = stops[stops.length - 1]
    const lastLen = Math.max(1, (lastStop.endDay || 1) - (lastStop.startDay || 1) + 1)
    if (lastLen > 1) {
      const nextLastLen = lastLen - 1
      stops = stops.map((s, idx) =>
        idx === stops.length - 1
          ? {
              ...s,
              endDay: s.endDay - 1,
              activities: s.activities.filter((a) => (Number(a.day) || 1) <= nextLastLen),
              cost: Math.max(100000, Math.round((Number(s.cost) || 0) * (nextLastLen / lastLen))),
            }
          : s,
      )
      nextTotalDays -= 1
      changes.push({
        target: `Durasi · ${lastStop.name}`,
        action: 'trip',
        actionLabel: ACTION_LABELS.trip,
        text: `Durasi di ${lastStop.name} diringkas 1 hari menjadi total ${nextTotalDays} hari.`,
      })
    } else if (stops.length > 1) {
      stops = stops.slice(0, -1)
      nextTotalDays = Math.max(1, stops.reduce((sum, s) => sum + Math.max(1, s.endDay - s.startDay + 1), 0))
      changes.push({
        target: `Durasi · ${lastStop.name}`,
        action: 'trip',
        actionLabel: ACTION_LABELS.trip,
        text: `Agenda ${lastStop.name} dipadatkan sehingga total perjalanan menjadi ${nextTotalDays} hari.`,
      })
    }
    if (itinerary.startDate) {
      nextEndDate = addDays(itinerary.startDate, Math.max(0, nextTotalDays - 1))
    }
  }

  if (Array.isArray(tripUpdates?.lodgingUpdates) && tripUpdates.lodgingUpdates.length) {
    for (const upd of tripUpdates.lodgingUpdates) {
      let matchedAny = false
      stops = stops.map((s) => {
        const matchId = upd.stopId && s.id === upd.stopId
        const matchName = upd.stopName && s.name?.toLowerCase().includes(upd.stopName.toLowerCase())
        if (matchId || matchName || (!upd.stopId && !upd.stopName && stops.length === 1)) {
          matchedAny = true
          return { ...s, lodging: upd.lodging }
        }
        return s
      })
      if (!matchedAny && stops.length === 1) {
        stops[0] = { ...stops[0], lodging: upd.lodging }
      }
      changes.push({
        target: `Penginapan${upd.stopName ? ` · ${upd.stopName}` : ''}`,
        action: 'trip',
        actionLabel: ACTION_LABELS.trip,
        text: `Opsi menginap diperbarui menjadi: ${upd.lodging}.`,
      })
    }
  }

  if (tripUpdates?.title) {
    nextItineraryTitle = tripUpdates.title
    changes.push({
      target: 'Judul Perjalanan',
      action: 'trip',
      actionLabel: ACTION_LABELS.trip,
      text: `Judul perjalanan diubah menjadi "${tripUpdates.title}".`,
    })
  }

  if (tripUpdates?.travellers && tripUpdates.travellers !== nextPrefs.travellers) {
    nextPrefs.travellers = tripUpdates.travellers
    shouldRecalcOrCalibrate = true
    changes.push({
      target: 'Jumlah Peserta',
      action: 'trip',
      actionLabel: ACTION_LABELS.trip,
      text: `Jumlah peserta diubah menjadi ${tripUpdates.travellers} orang.`,
    })
  }

  if (Array.isArray(tripUpdates?.stopRenames) && tripUpdates.stopRenames.length) {
    for (const upd of tripUpdates.stopRenames) {
      const resolved = resolveOriginLocation(upd.area || upd.name)
      stops = stops.map((s) => {
        const matchId = upd.stopId && s.id === upd.stopId
        const matchName = upd.stopName && s.name?.toLowerCase().includes(upd.stopName.toLowerCase())
        if (matchId || matchName || (!upd.stopId && !upd.stopName && stops.length === 1)) {
          const renamed = {
            ...s,
            name: upd.name,
            area: upd.area || upd.name,
            province: upd.province || resolved?.province || s.province || 'Indonesia',
            isCustomDestination: true,
            ...(resolved ? { customCoordinates: { lat: resolved.lat, lng: resolved.lng }, landmass: resolved.landmass } : {}),
          }
          renamed.transitGuide = normalizeTransitGuide(null, {
            origin: nextPrefs.origin,
            stop: renamed,
            transport: nextPrefs.transport,
            travellers: nextPrefs.travellers,
          })
          return renamed
        }
        return s
      })
      changes.push({
        target: `Tujuan · ${upd.name}`,
        action: 'trip',
        actionLabel: ACTION_LABELS.trip,
        text: `Destinasi diubah menjadi ${upd.name}.`,
      })
    }
  }

  if (tripUpdates?.transport) {
    const prevTransport = nextPrefs.transport
    nextPrefs.transport = tripUpdates.transport
    const isPribadi = tripUpdates.transport === 'pribadi'
    if (stops.length > 0) {
      stops = stops.map((s, idx) => {
        const nextStop = {
          ...s,
          ...(prevTransport !== tripUpdates.transport && !tripUpdates.budget ? { transportCost: undefined } : {}),
          ...(idx === 0
            ? {
                travelIn: {
                  ...s.travelIn,
                  mode: isPribadi
                    ? `Dari ${nextPrefs.origin || 'titik awal'}, kendaraan pribadi (bensin & tol)`
                    : `Dari ${nextPrefs.origin || 'titik awal'}, ${tripUpdates.transport}`,
                },
              }
            : {}),
          activities: isPribadi
            ? (s.activities || []).map((a) =>
                a.transportNote && /\b(?:sewa|rental)\b/i.test(a.transportNote)
                  ? { ...a, transportNote: 'Kendaraan pribadi (bensin & parkir)' }
                  : a,
              )
            : s.activities,
        }
        if (idx === 0) {
          nextStop.transitGuide = normalizeTransitGuide(null, {
            origin: nextPrefs.origin,
            stop: nextStop,
            transport: tripUpdates.transport,
            travellers: nextPrefs.travellers,
          })
        }
        return nextStop
      })
    }
    shouldRecalcOrCalibrate = true
    changes.push({
      target: 'Transportasi Utama',
      action: 'trip',
      actionLabel: ACTION_LABELS.trip,
      text: isPribadi
        ? 'Moda transportasi diubah ke Kendaraan pribadi (alokasi bensin & tol).'
        : `Moda transportasi diubah ke ${tripUpdates.transport}.`,
    })
  }

  const wantsCheaperRegex = /turunkan\s*biaya|lebih\s*hemat|lebih\s*murah|kurangi\s*biaya|pangkas\s*biaya|penginapan.*hemat/.test(instrText)
  const costFactor = tripUpdates?.costFactor ?? (wantsCheaperRegex ? 0.85 : null)
  if (costFactor !== null && Math.abs(costFactor - 1) >= 0.01) {
    const pct = Math.round(Math.abs(1 - costFactor) * 100)
    const dirLabel = costFactor < 1 ? 'lebih hemat' : 'disesuaikan'
    stops = stops.map((s) => ({
      ...s,
      cost: Math.max(50000, Math.round((Number(s.cost) || 0) * costFactor)),
      ...(Number.isFinite(s.transportCost) ? { transportCost: Math.max(0, Math.round(s.transportCost * Math.min(1.2, costFactor + 0.03))) } : {}),
      ...(costFactor < 0.95 && !tripUpdates?.lodgingUpdates?.length
        ? { lodging: `Opsi hemat: ${String(s.lodging || 'Penginapan nyaman terdekat').replace(/^Opsi hemat:\s*/i, '')}` }
        : {}),
    }))
    changes.push({
      target: 'Anggaran & Biaya',
      action: 'trip',
      actionLabel: ACTION_LABELS.trip,
      text: `Estimasi biaya dan pilihan akomodasi disesuaikan sekitar ${pct}% ${dirLabel}.`,
    })
    shouldRecalcOrCalibrate = true
  }

  if (tripUpdates?.budget !== undefined && tripUpdates.budget !== null) {
    nextPrefs.budget = tripUpdates.budget
    shouldRecalcOrCalibrate = true
    changes.push({
      target: 'Target Anggaran',
      action: 'trip',
      actionLabel: ACTION_LABELS.trip,
      text: `Target anggaran diperbarui menjadi Rp ${Number(tripUpdates.budget).toLocaleString('id-ID')}.`,
    })
  }

  nextPrefs.days = nextTotalDays

  let nextItinerary = {
    ...itinerary,
    ...(nextItineraryTitle ? { title: nextItineraryTitle } : {}),
    prefs: nextPrefs,
    totalDays: nextTotalDays,
    ...(nextEndDate ? { endDate: nextEndDate } : {}),
    stops,
    updatedAt: new Date().toISOString(),
    revisions: [
      ...(itinerary.revisions || []),
      {
        id: crypto.randomUUID(),
        instruction: instruction || proposal.summary || 'Penyesuaian AI',
        at: new Date().toISOString(),
        changes,
      },
    ],
  }

  if (tripUpdates?.budget !== undefined && tripUpdates.costFactor === undefined && Number(tripUpdates.budget) > 0) {
    nextItinerary = calibrateCostsToUserBudget(nextItinerary)
  } else if (itinerary.costs || nextTotalDays !== itinerary.totalDays || shouldRecalcOrCalibrate) {
    nextItinerary.costs = recalcCosts(nextItinerary)
  }

  return { itinerary: nextItinerary, changes }
}
