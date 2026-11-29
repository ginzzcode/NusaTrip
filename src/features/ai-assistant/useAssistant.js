import { useEffect, useRef, useState } from 'react'
import { ai } from '../../services/ai'
import { tripService } from '../../services/tripService'
import { buildLocalTripProposalFallback, reviewAIProposal } from '../../services/aiItineraryAdapter'

const WELCOME_MESSAGE = {
  id: 'ai-welcome',
  role: 'assistant',
  text: 'Halo! Mau ubah kegiatan, cari kuliner lokal, pangkas biaya, atau atur ulang jumlah hari? Ceritain aja santai mau ubah bagian mana ya.',
}

const DEFAULT_CLARIFY_REPLIES = [
  'Ganti kegiatan sore hari 1 jadi kafe santai',
  'Tambah sesi kuliner lokal di hari 1',
  'Buat jadwal lebih santai',
]

function makeMsgId(prefix = 'msg') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function toAIHistory(messages) {
  return messages
    .filter((m) => m.id !== 'ai-welcome' && (m.role === 'user' || m.role === 'assistant') && m.text?.trim())
    .slice(-10)
    .map((m) => ({
      role: m.role,
      content: String(m.text).trim().slice(0, 1800),
    }))
}

export function useAssistant(itinerary, setItinerary, onSaved) {
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const [empty, setEmpty] = useState(false)
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [suggestedReplies, setSuggestedReplies] = useState([])
  const [canRetryLast, setCanRetryLast] = useState(false)
  const inFlight = useRef(false)
  const controller = useRef(null)
  const retryAt = useRef(0)
  const lastInstruction = useRef('')

  useEffect(() => () => controller.current?.abort(), [])

  const appendMessage = (msg) => {
    setMessages((prev) => [...prev, { id: makeMsgId(msg.role), ...msg }])
  }

  const ask = async (instruction) => {
    const rawTrimmed = String(instruction || '').trim()
    const trimmed = rawTrimmed || (canRetryLast ? lastInstruction.current : '')
    if (inFlight.current) return
    if (Date.now() < retryAt.current) {
      setError('Batas permintaan tercapai. Tunggu sebentar sebelum mengirim lagi ya.')
      return
    }
    if (!trimmed) {
      setError('Tulis dulu perubahan yang kamu inginkan ya.')
      return
    }

    lastInstruction.current = trimmed
    const historySnapshot = toAIHistory(messages)
    setMessages((prev) => {
      const last = prev[prev.length - 1]
      if (last?.role === 'user' && last.text === trimmed) return prev
      return [...prev, { id: makeMsgId('user'), role: 'user', text: trimmed }]
    })

    setBusy(true)
    inFlight.current = true
    controller.current = new AbortController()
    setPending(null)
    setEmpty(false)
    setError('')
    setCanRetryLast(false)
    setSuggestedReplies([])

    let remote = null
    const tryLocalProposalFallback = (existingProposal = null) => {
      const localFallback = buildLocalTripProposalFallback(itinerary, trimmed)
      if (!localFallback) return false
      const resolvedId = existingProposal?.tripId || remote?.id || itinerary.remoteId || itinerary.id
      const fallbackProposal = {
        ...(existingProposal || {}),
        ...localFallback,
        tripId: resolvedId,
        baseUpdatedAt: existingProposal?.baseUpdatedAt || remote?.updated_at || itinerary.updatedAt || '',
      }
      const result = reviewAIProposal(itinerary, fallbackProposal, trimmed)
      setPending({
        ...result,
        proposal: fallbackProposal,
        instruction: trimmed,
        remoteId: resolvedId,
        summary: fallbackProposal.summary,
      })
      appendMessage({ role: 'assistant', text: fallbackProposal.summary })
      return true
    }

    try {
      remote = await tripService.syncForAI(itinerary)
      let proposal
      try {
        proposal = await ai.modifyItinerary(
          { tripId: remote.id, instruction: trimmed, history: historySnapshot },
          { signal: controller.current.signal },
        )
      } catch (err) {
        if (err?.code === 'INVALID_INPUT') {
          const compactContext = historySnapshot.length
            ? `${trimmed} (Konteks obrolan sebelumnya: ${historySnapshot.slice(-4).map((h) => `${h.role === 'user' ? 'User' : 'AI'}: ${h.content}`).join(' | ')})`.slice(0, 1950)
            : trimmed
          proposal = await ai.modifyItinerary(
            { tripId: remote.id, instruction: compactContext },
            { signal: controller.current.signal },
          )
        } else {
          throw err
        }
      }

      if (controller.current.signal.aborted) return

      const hasServerEdits = Boolean(proposal.changes?.length || proposal.tripUpdates)
      const isClarify = proposal.mode === 'clarify' && !hasServerEdits

      if (isClarify) {
        const questionText = proposal.followUpQuestion || proposal.summary || 'Boleh diperjelas sedikit bagian mana yang mau diubah?'
        const replies = proposal.suggestedReplies?.length ? proposal.suggestedReplies : DEFAULT_CLARIFY_REPLIES
        setSuggestedReplies(replies)
        appendMessage({ role: 'assistant', text: questionText })
        return
      }

      if (!hasServerEdits) {
        if (tryLocalProposalFallback(proposal)) return

        setEmpty(true)
        const customAiMsg =
          proposal.summary && proposal.summary !== 'Usulan penyesuaian itinerary.' ? proposal.summary : ''
        const emptyText = proposal.followUpQuestion
          || (customAiMsg
            ? `Tidak ada perubahan aman yang bisa diterapkan (${customAiMsg}). Coba sebutkan detail yang mau diubah ya!`
            : 'Tidak ada perubahan aman yang diusulkan dari instruksi tersebut. Coba sebutkan bagian yang mau diubah (misal: geser jam sarapan hari 1 ke 09:00, ganti makan siang, atau ubah ke mobil pribadi).')
        setSuggestedReplies(proposal.suggestedReplies?.length ? proposal.suggestedReplies : DEFAULT_CLARIFY_REPLIES)
        appendMessage({ role: 'assistant', text: emptyText, isHint: true })
        return
      }

      const result = reviewAIProposal(itinerary, proposal, trimmed)
      setPending({
        ...result,
        proposal,
        instruction: trimmed,
        remoteId: remote.id,
        summary: proposal.summary || `Ini usulan ${result.changes.length} penyesuaian untuk rencana perjalananmu:`,
      })
      appendMessage({
        role: 'assistant',
        text: proposal.summary || `Sip! Aku sudah siapkan ${result.changes.length} usulan penyesuaian di bawah ini. Silakan dicek dulu ya!`,
      })
    } catch (cause) {
      retryAt.current = Date.now() + (cause.retryAfter || 0)
      if (!controller.current.signal.aborted) {
        const canFallbackLocally =
          cause?.code && !['UNAUTHORIZED', 'CONFIGURATION', 'NOT_FOUND'].includes(cause.code)
        if (canFallbackLocally && tryLocalProposalFallback()) {
          return
        }
        const isFormatGlitch = ['INVALID_OUTPUT', 'EMPTY_RESPONSE', 'INVALID_RESPONSE'].includes(cause?.code)
        const message = isFormatGlitch
          ? 'Asisten belum menangkap detail jadwal yang mau diubah. Coba sebutkan hari atau nama kegiatannya, lalu kirim ulang ya.'
          : (cause.message || 'Usulan AI gagal dimuat. Coba kirim lagi ya.')
        setError(message)
        setCanRetryLast(Boolean((cause.retryable !== false || isFormatGlitch) && !message.includes('Supabase')))
      }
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
    setError('')
    try {
      const committed = await tripService.commitAIProposal(next, pending.proposal)
      const syncedNext = committed?.updated_at ? { ...next, updatedAt: committed.updated_at } : next
      const refreshed = setItinerary(syncedNext)
      const changeCount = checked.changes.length
      onSaved?.(
        refreshed || syncedNext,
        `Perubahan diterapkan: ${changeCount} penyesuaian.`,
        { remote: false, preserveUpdatedAt: true },
      )
      setPending(null)
      setSuggestedReplies([])
      appendMessage({
        role: 'assistant',
        text: `Berhasil diterapkan! ${changeCount} penyesuaian sudah masuk ke linimasa dan estimasi biaya ikut diperbarui. Ada lagi yang mau diubah?`,
      })
    } catch (cause) {
      const message = cause.message || 'Perubahan belum diterapkan. Coba lagi.'
      setError(message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const discard = () => {
    setPending(null)
    appendMessage({
      role: 'assistant',
      text: 'Oke, usulan tadi dibatalkan ya. Tulis aja lagi kalau mau coba penyesuaian yang lain!',
    })
  }

  const retryLast = () => {
    if (lastInstruction.current && !inFlight.current) {
      ask(lastInstruction.current)
    }
  }

  return {
    busy,
    pending,
    error,
    empty,
    messages,
    suggestedReplies,
    canRetryLast,
    setError,
    ask,
    retryLast,
    apply,
    discard,
  }
}
