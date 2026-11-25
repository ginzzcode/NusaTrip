import { ai } from './ai'
import { destinationById } from '../data/destinations'
import { scoreDestinations } from './recommendMock'
import { buildItinerary } from './itineraryMock'
import { generatedItinerary, planningExtraContext, planningPreferences } from './aiPlanningAdapter'
import { tripService } from './tripService'

function pickSelectedDestinationIds(prefs, recommendations) {
  const days = Math.max(1, Number(prefs.days) || 3)
  const maxStops = Math.min(3, days)
  const explicit = prefs.destinationId && destinationById[prefs.destinationId] ? prefs.destinationId : ''
  const rankedIds = recommendations.map((item) => item.destinationId).filter((id) => destinationById[id])

  if (explicit) {
    const primary = destinationById[explicit]
    const list = [explicit]
    if (days >= (primary.daysIdeal || 2) + 2) {
      for (const candidateId of rankedIds) {
        if (list.length >= maxStops) break
        const candidate = destinationById[candidateId]
        if (!list.includes(candidateId) && candidate?.province === primary.province) {
          list.push(candidateId)
        }
      }
    }
    return list
  }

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

/**
 * Menyusun rencana perjalanan utuh (rekomendasi -> timeline harian berjadwal -> simpan)
 * secara langsung setelah user menyelesaikan pertanyaan perencanaan.
 */
export async function buildAndSaveCompletePlan(prefs, { signal, onStageChange } = {}) {
  const safePrefs = {
    ...prefs,
    days: Math.max(1, Number(prefs?.days) || 3),
    travellers: Math.max(1, Number(prefs?.travellers) || 1),
    budget: Math.max(0, Number(prefs?.budget) || 3000000),
    interests: Array.isArray(prefs?.interests) && prefs.interests.length ? prefs.interests : ['alam', 'budaya'],
    transport: prefs?.transport || 'pesawat',
  }

  onStageChange?.('recommending')
  let recommendations = []
  try {
    const aiRecs = await ai.recommendDestinations(
      { preferences: planningPreferences(safePrefs), ...planningExtraContext(safePrefs) },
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
        ...planningExtraContext(safePrefs),
      },
      { signal },
    )
  } catch (aiErr) {
    if (aiErr?.code !== 'UNAUTHORIZED') throw aiErr
  }

  if (signal?.aborted) throw new Error('Penyusunan timeline dibatalkan.')

  const itinerary = plan
    ? generatedItinerary(plan, safePrefs, selectedIds)
    : buildItinerary({ prefs: safePrefs, selectIds: selectedIds })

  onStageChange?.('saving')
  const saved = await tripService.save(itinerary)
  return { itinerary: saved, selectedIds, recommendations }
}
