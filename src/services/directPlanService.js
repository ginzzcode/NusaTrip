import { ai } from './ai'
import { destinationById } from '../data/destinations'
import { resolveOriginLocation } from '../data/originCoordinates'
import { scoreDestinations } from './recommendMock'
import { buildItinerary } from './itineraryMock'
import {
  applyCustomDestinationToItinerary,
  buildAlignedPromptContext,
  generatedItinerary,
  planningPreferences,
  resolveNearestCatalogDestination,
  toCustomDestinationId,
} from './aiPlanningAdapter'
import { geocodeCityWithGoogle, isGoogleMapsConfigured } from './googleMapsService'
import { tripService } from './tripService'

function pickSelectedDestinationIds(prefs, recommendations) {
  const days = Math.max(1, Number(prefs.days) || 3)
  const maxStops = Math.min(3, days)
  const explicit = prefs.destinationId && destinationById[prefs.destinationId] ? prefs.destinationId : ''
  if (explicit) {
    return [explicit]
  }

  if (prefs.destinationText && prefs.destinationText.trim()) {
    return [toCustomDestinationId(prefs.destinationText)]
  }

  const rankedIds = recommendations
    .map((item) => item.destinationId)
    .filter((id) => Boolean(destinationById[id]) || /^custom-[a-z0-9-]+$/i.test(id))
  const unique = []
  for (const id of rankedIds) {
    if (!unique.includes(id)) unique.push(id)
    if (unique.length >= maxStops) break
  }

  if (unique.length > 0) return unique
  return scoreDestinations(prefs)
    .slice(0, maxStops)
    .map((item) => item.destination.id)
}

function buildDirectPromptContext(prefs) {
  return buildAlignedPromptContext(prefs)
}

/**
 * Menyusun rencana perjalanan utuh (rekomendasi -> timeline harian berjadwal -> simpan)
 * secara langsung setelah user menyelesaikan pertanyaan perencanaan.
 */
export async function buildAndSaveCompletePlan(prefs, { signal, onStageChange } = {}) {
  const parsedBudget = Number(prefs?.budget)
  const safePrefs = {
    ...prefs,
    origin: String(prefs?.origin || '').trim(),
    destinationText: String(prefs?.destinationText || '').trim(),
    days: Math.max(1, Number(prefs?.days) || 3),
    travellers: Math.max(1, Number(prefs?.travellers) || 1),
    budget: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : 3000000,
    interests: Array.isArray(prefs?.interests) && prefs.interests.length ? prefs.interests : ['alam', 'budaya'],
    transport: prefs?.transport || 'pesawat',
  }

  const hasChosenDestination = Boolean(
    (safePrefs.destinationId && destinationById[safePrefs.destinationId]) || safePrefs.destinationText,
  )

  let customLocation = null
  if (!safePrefs.destinationId && safePrefs.destinationText) {
    customLocation = resolveOriginLocation(safePrefs.destinationText)
    if (!customLocation && isGoogleMapsConfigured()) {
      const geocoded = await geocodeCityWithGoogle(safePrefs.destinationText)
      if (geocoded) customLocation = { ...geocoded, landmass: 'unknown' }
    }
  }

  const RESILIENCE_FORMAT_CODES = new Set(['UNAUTHORIZED', 'INVALID_OUTPUT', 'EMPTY_RESPONSE', 'INVALID_RESPONSE'])

  onStageChange?.('recommending')
  const extraContext = buildDirectPromptContext(safePrefs)
  let recommendations = []
  if (!hasChosenDestination) {
    try {
      const aiRecs = await ai.recommendDestinations(
        { preferences: planningPreferences(safePrefs), ...extraContext },
        { signal },
      )
      recommendations = Array.isArray(aiRecs?.recommendations) ? aiRecs.recommendations : []
    } catch (aiErr) {
      if (!RESILIENCE_FORMAT_CODES.has(aiErr?.code)) throw aiErr
      recommendations = scoreDestinations(safePrefs).map((item, idx) => ({
        destinationId: item.destination.id,
        rank: idx + 1,
        explanation: item.reasons?.[0] || 'Sesuai minat perjalanan Anda.',
      }))
    }
  }

  if (signal?.aborted) throw new Error('Penyusunan timeline dibatalkan.')

  const selectedIds = pickSelectedDestinationIds(safePrefs, recommendations)
  if (!selectedIds.length) {
    throw new Error('Tidak ditemukan destinasi yang sesuai untuk disusun menjadi timeline.')
  }

  const recsById = new Map(recommendations.map((item) => [item.destinationId, item]))
  const destinationSpecs = selectedIds
    .filter((id) => !destinationById[id])
    .map((id) => {
      const rec = recsById.get(id)
      const name = rec?.name || safePrefs.destinationText || id
      const area = rec?.area || safePrefs.destinationText || name
      const province = rec?.province || customLocation?.province
      return {
        id,
        name,
        ...(area ? { area } : {}),
        ...(province ? { province } : {}),
      }
    })

  onStageChange?.('timeline')
  const itineraryPayload = {
    totalDays: safePrefs.days,
    destinationIds: selectedIds,
    ...(destinationSpecs.length ? { destinationSpecs } : {}),
    preferences: planningPreferences(safePrefs),
    ...extraContext,
  }
  let plan = null
  try {
    plan = await ai.generateItinerary(itineraryPayload, { signal })
  } catch (aiErr) {
    if (['INVALID_OUTPUT', 'EMPTY_RESPONSE', 'INVALID_RESPONSE'].includes(aiErr?.code)) {
      try {
        plan = await ai.generateItinerary(
          { ...itineraryPayload, options: { temperature: 0.2 } },
          { signal },
        )
      } catch (retryErr) {
        if (!RESILIENCE_FORMAT_CODES.has(retryErr?.code)) throw retryErr
      }
    } else if (aiErr?.code !== 'UNAUTHORIZED') {
      throw aiErr
    }
  }

  if (signal?.aborted) throw new Error('Penyusunan timeline dibatalkan.')

  let itinerary
  if (plan) {
    itinerary = generatedItinerary(plan, safePrefs, selectedIds, customLocation)
  } else {
    const fallbackSelectIds = selectedIds.map((id) =>
      destinationById[id]
        ? id
        : resolveNearestCatalogDestination(recsById.get(id)?.name || safePrefs.destinationText || id).id,
    )
    itinerary = applyCustomDestinationToItinerary(
      buildItinerary({ prefs: safePrefs, selectIds: fallbackSelectIds }),
      safePrefs,
      customLocation,
    )
  }

  onStageChange?.('saving')
  const saved = await tripService.save(itinerary)
  return { itinerary: saved, selectedIds, recommendations }
}
