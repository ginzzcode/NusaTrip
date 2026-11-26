import { useEffect, useRef, useState } from 'react'
import { ai } from '../../services/ai'
import { tripService } from '../../services/tripService'
import { reviewAIProposal } from '../../services/aiItineraryAdapter'

export function useAssistant(itinerary, setItinerary, onSaved) {
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const [empty, setEmpty] = useState(false)
  const inFlight = useRef(false)
  const controller = useRef(null)
  const retryAt = useRef(0)
  useEffect(() => () => controller.current?.abort(), [])

  const ask = async (instruction) => {
    if (inFlight.current) return
    if (Date.now() < retryAt.current) {
      setError('Batas permintaan tercapai. Tunggu sebelum mengirim lagi.')
      return
    }
    if (!instruction.trim()) {
      setError('Tulis permintaan Anda terlebih dahulu.')
      return
    }
    setBusy(true)
    inFlight.current = true
    controller.current = new AbortController()
    setPending(null)
    setEmpty(false)
    setError('')
    try {
      const remote = await tripService.syncForAI(itinerary)
      const proposal = await ai.modifyItinerary({ tripId: remote.id, instruction }, { signal: controller.current.signal })
      if (controller.current.signal.aborted) return
      if (!proposal.changes.length) {
        setEmpty(true)
        return
      }
      const result = reviewAIProposal(itinerary, proposal, instruction)
      setPending({ ...result, proposal, instruction, remoteId: remote.id })
    } catch (cause) {
      retryAt.current = Date.now() + (cause.retryAfter || 0)
      if (!controller.current.signal.aborted) setError(cause.message || 'Usulan AI gagal dimuat. Coba kirim lagi.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const apply = async () => {
    if (!pending || inFlight.current) return
    let checked
    try {
      checked = reviewAIProposal(itinerary, pending.proposal, pending.instruction)
    } catch (cause) {
      setError(cause.message)
      setPending(null)
      return
    }
    const next = { ...checked.itinerary, remoteId: pending.remoteId }
    inFlight.current = true
    setBusy(true)
    try {
      const committed = await tripService.commitAIProposal(next, pending.proposal)
      const syncedNext = committed?.updated_at ? { ...next, updatedAt: committed.updated_at } : next
      const refreshed = setItinerary(syncedNext)
      onSaved?.(refreshed || syncedNext, `Perubahan diterapkan: ${pending.changes.length} penyesuaian.`, { remote: false })
      setPending(null)
    } catch (cause) {
      setError(cause.message || 'Perubahan belum diterapkan. Coba lagi.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const discard = () => setPending(null)

  return { busy, pending, error, empty, setError, ask, apply, discard }
}
