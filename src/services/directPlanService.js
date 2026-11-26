import { ai } from './ai'
import { destinationById } from '../data/destinations'
import { resolveOriginLocation } from '../data/originCoordinates'
import { formatRupiah } from '../lib/format'
import { scoreDestinations } from './recommendMock'
import { buildItinerary } from './itineraryMock'
import {
  applyCustomDestinationToItinerary,
  generatedItinerary,
  planningExtraContext,
  planningPreferences,
  resolveNearestCatalogDestination,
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
    const anchor = resolveNearestCatalogDestination(prefs.destinationText)
    if (anchor?.id) return [anchor.id]
  }

  const rankedIds = recommendations.map((item) => item.destinationId).filter((id) => destinationById[id])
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
  const base = planningExtraContext(prefs)
  const destLabel = destinationById[prefs.destinationId]?.name || prefs.destinationText || ''
  const constraints = [
    destLabel ? `Tujuan pilihan user: ${destLabel}` : '',
    prefs.origin ? `Berangkat dari: ${prefs.origin}` : '',
    prefs.budget > 0 ? `Target anggaran total: ${formatRupiah(prefs.budget)}` : '',
    prefs.travellers ? `Jumlah peserta: ${prefs.travellers} orang` : '',
  ].filter(Boolean)

  const directive = constraints.length ? `[KEINGINAN USER] ${constraints.join(' · ')}.` : ''
  const mergedContext = [directive, base.promptContext].filter(Boolean).join('\n')
  return {
    ...base,
    ...(mergedContext ? { promptContext: mergedContext.slice(0, 2000) } : {}),
  }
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
      if (aiErr?.code !== 'UNAUTHORIZED') throw aiErr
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

  onStageChange?.('timeline')
  let plan = null
  try {
    plan = await ai.generateItinerary(
      {
        totalDays: safePrefs.days,
        destinationIds: selectedIds,
        preferences: planningPreferences(safePrefs),
        ...extraContext,
      },
      { signal },
    )
  } catch (aiErr) {
    if (aiErr?.code !== 'UNAUTHORIZED') throw aiErr
  }

  if (signal?.aborted) throw new Error('Penyusunan timeline dibatalkan.')

  const rawItinerary = plan
    ? generatedItinerary(plan, safePrefs, selectedIds)
    : buildItinerary({ prefs: safePrefs, selectIds: selectedIds })
  const itinerary = applyCustomDestinationToItinerary(rawItinerary, safePrefs, customLocation)

  onStageChange?.('saving')
  const saved = await tripService.save(itinerary)
  return { itinerary: saved, selectedIds, recommendations }
}
