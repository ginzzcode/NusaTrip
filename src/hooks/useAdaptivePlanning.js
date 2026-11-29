import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ai } from '../services/ai'
import {
  buildConversationalAssistantTurn,
  evaluateFormCriteria,
  extractConversationalReply,
  extractPreferences,
  isPlausiblePlaceValue,
} from '../services/adaptiveExtractor'
import { adaptivePreferences } from '../services/aiPlanningAdapter'
import { buildPlanningPromptPayload, buildPromptAlignedQuestions } from '../lib/aiPromptTemplates'
import { destinationById } from '../data/destinations'

const NEVER_INFER_FIELDS = new Set(['destination', 'origin', 'duration', 'budget', 'budgetType', 'dates', 'transport'])

function makeMsgId(prefix = 'plan-msg') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function makeEmptyPrefs(promptText = '', destinationId = '') {
  const base = extractPreferences(promptText)
  if (destinationId && base.destination.status !== 'known' && destinationById[destinationId]) {
    base.destination = {
      status: 'known',
      value: destinationId,
      destinationId,
      destinationText: destinationById[destinationId].name,
      label: destinationById[destinationId].name,
    }
  }
  return {
    ...base,
    rawPrompt: promptText,
    customAnswers: {},
  }
}

function toBackendPreferences(prefs = {}) {
  const fieldOrUnknown = (entry, fallbackStatus = 'known') => {
    if (!entry || entry.status === 'unknown' || entry.value === null || entry.value === undefined || entry.value === '') {
      return { value: null, status: 'unknown' }
    }
    return { value: entry.value, status: entry.status === 'inferred' ? 'inferred' : fallbackStatus }
  }

  const destKnown = prefs.destination?.status === 'known'
  const destVal = destKnown
    ? (destinationById[prefs.destination?.destinationId || prefs.destination?.value]?.name
      || prefs.destination?.destinationText
      || (!prefs.destination?.destinationId && !prefs.destination?.destinationText ? 'open' : prefs.destination?.label)
      || 'open')
    : null

  const budgetVal = Number(prefs.budget?.value)
  const hasBudget = prefs.budget?.status === 'known' && Number.isFinite(budgetVal) && budgetVal >= 0
  const paxNum = Number(prefs.travellers?.value)
  const hasTravellers = prefs.travellers?.status === 'known' && Number.isFinite(paxNum) && paxNum >= 1 && paxNum <= 100
  const validBasis = ['total', 'per_person', 'per_day', 'per_person_per_day'].includes(prefs.budget?.basis)
    ? prefs.budget.basis
    : hasBudget && hasTravellers && paxNum === 1
      ? 'total'
      : null

  const interestsVal = Array.isArray(prefs.interests?.value) && prefs.interests.value.length
    ? prefs.interests.value.slice(0, 20)
    : null

  const companionsEntry = prefs.travelGroup?.status === 'known' && prefs.travelGroup?.value
    ? fieldOrUnknown(prefs.travelGroup)
    : hasTravellers
      ? { value: paxNum === 1 ? 'sendiri' : paxNum === 2 ? 'berdua' : 'grup', status: 'known' }
      : { value: null, status: 'unknown' }

  const validOrigin = prefs.origin?.status === 'known' && isPlausiblePlaceValue(prefs.origin?.value)
    ? { value: String(prefs.origin.value).trim(), status: 'known' }
    : { value: null, status: 'unknown' }

  return {
    destination: destVal ? { value: String(destVal).slice(0, 200), status: 'known' } : { value: null, status: 'unknown' },
    origin: validOrigin,
    dates: prefs.dates?.value && (prefs.dates.value.start || prefs.dates.value.end)
      ? { value: prefs.dates.value, status: prefs.dates.status || 'known' }
      : { value: null, status: 'unknown' },
    duration: prefs.duration?.status === 'known' && Number(prefs.duration.value) >= 1 && Number(prefs.duration.value) <= 30
      ? { value: Math.round(Number(prefs.duration.value)), status: 'known' }
      : { value: null, status: 'unknown' },
    budget: hasBudget ? { value: Math.round(budgetVal), status: 'known' } : { value: null, status: 'unknown' },
    budgetType: validBasis ? { value: validBasis, status: 'known' } : { value: null, status: 'unknown' },
    travellers: hasTravellers ? { value: Math.round(paxNum), status: 'known' } : { value: null, status: 'unknown' },
    companions: companionsEntry,
    interests: interestsVal ? { value: interestsVal, status: prefs.interests.status || 'known' } : { value: null, status: 'unknown' },
    transport: fieldOrUnknown(prefs.transport),
    travelStyle: fieldOrUnknown(prefs.travelStyle),
    accommodation: fieldOrUnknown(prefs.accommodation),
  }
}

function buildInitialMessagesFromSession(startPrompt, prefs, bundle) {
  if (!startPrompt) return []
  const turn = buildConversationalAssistantTurn({
    prefs,
    aiResult: bundle,
    isInitial: true,
  })
  return [
    { id: 'user-init', role: 'user', text: startPrompt },
    {
      id: 'ai-init',
      role: 'assistant',
      text: turn.text,
      highlights: bundle?.detectedHighlights || [],
      quickReplies: turn.quickReplies,
      askedFields: turn.askedFields,
      validationNotes: turn.validationNotes,
    },
  ]
}

export function buildStandardPrefsFromState({ prefs, activePrompt = '', customAnswerLabels = {}, aiQuestionBundle = null }) {
  const travellers = Math.max(1, prefs.travellers?.value || (prefs.travelGroup?.value === 'pasangan' ? 2 : 1))
  const days = Math.max(1, prefs.duration?.value || 3)
  const basis = prefs.budget?.basis && prefs.budget.basis !== 'unknown' ? prefs.budget.basis : 'total'
  const rawBudget = Number(prefs.budget?.value)
  const hasExplicitBudget = Number.isFinite(rawBudget) && rawBudget > 0
  const baseBudget = hasExplicitBudget ? rawBudget : 0
  const totalBudget = hasExplicitBudget
    ? Math.round(
        baseBudget *
          (basis.includes('per_person') ? travellers : 1) *
          (basis.includes('per_day') ? days : 1),
      )
    : 3000000

  const formattedCustomAnswers = Object.values(customAnswerLabels).filter((item) => item?.answer?.trim())
  const destId =
    prefs.destination?.destinationId ||
    (prefs.destination?.value && prefs.destination.value !== 'custom' ? prefs.destination.value : '')
  const isExplicitOpen =
    prefs.destination?.status === 'known' &&
    prefs.destination?.value === null &&
    !prefs.destination?.destinationId &&
    !prefs.destination?.destinationText
  const destText = isExplicitOpen
    ? ''
    : prefs.destination?.destinationText || (prefs.destination?.value ? prefs.destination?.label || '' : '')

  return {
    origin: prefs.origin?.value?.trim() || '',
    destinationId: destId,
    destinationText: destText,
    days,
    budget: totalBudget,
    budgetSpecified: hasExplicitBudget,
    budgetBasis: basis,
    travellers,
    interests: prefs.interests?.value?.length ? prefs.interests.value : ['pantai', 'alam'],
    travelStyle: prefs.travelStyle?.value || 'seimbang',
    transport: prefs.transport?.value || 'pesawat',
    dates: prefs.dates?.value || null,
    companions: prefs.travelGroup?.value || null,
    accommodation: prefs.accommodation?.value || null,
    promptText: activePrompt || prefs.rawPrompt || '',
    promptSummary: aiQuestionBundle?.promptSummary || '',
    customAnswers: formattedCustomAnswers,
  }
}

export function useAdaptivePlanning({
  initialPrompt = '',
  destinationId = '',
  storageType = 'session',
  storageKey = 'nusatrip:onboarding-prefs',
  freshPlan = false,
  minLoadingMs = 1150,
  onSyncDraft = null,
}) {
  const storage = storageType === 'local' ? window.localStorage : window.sessionStorage

  const [initialSession] = useState(() => {
    if (!freshPlan) {
      try {
        const raw = storage.getItem(storageKey)
        if (raw) {
          const parsed = JSON.parse(raw)
          const savedPrompt = parsed?.rawPrompt || parsed?.promptText || ''
          if (savedPrompt && (!initialPrompt || savedPrompt === initialPrompt)) {
            return parsed
          }
        }
      } catch {
        // Abaikan storage invalid
      }
    }
    return null
  })

  const startPrompt = initialPrompt || initialSession?.rawPrompt || ''
  const [activePrompt, setActivePrompt] = useState(startPrompt)
  const [prefs, setPrefs] = useState(() => {
    if (initialSession) return initialSession
    // AI-First: jangan mendahului analisis AI dengan tebakan regex sebelum AI merespons
    return makeEmptyPrefs(initialPrompt ? '' : startPrompt, destinationId)
  })
  const [customAnswers, setCustomAnswers] = useState(() => initialSession?.customAnswers || {})
  const [customAnswerLabels, setCustomAnswerLabels] = useState(() => initialSession?.customAnswerLabels || {})
  const [analysisRequest, setAnalysisRequest] = useState(() =>
    initialPrompt && !initialSession ? { text: initialPrompt, attempt: 0, isRetry: false, minDelayMs: minLoadingMs } : null,
  )
  const [status, setStatus] = useState(() => {
    if (initialPrompt && !initialSession) return 'loading'
    if (startPrompt) return 'ready'
    return 'idle'
  })
  const [isRetrying, setIsRetrying] = useState(false)
  const [isProcessingReply, setIsProcessingReply] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiQuestionBundle, setAiQuestionBundle] = useState(() =>
    initialSession?.aiQuestionBundle ||
    (!initialPrompt && startPrompt ? buildPromptAlignedQuestions({ promptText: startPrompt, prefs: initialSession || makeEmptyPrefs(startPrompt, destinationId) }) : null),
  )
  const [messages, setMessages] = useState(() => {
    if (Array.isArray(initialSession?.messages) && initialSession.messages.length > 0) {
      return initialSession.messages
    }
    if (initialPrompt && !initialSession) {
      return [{ id: 'user-init', role: 'user', text: initialPrompt }]
    }
    if (startPrompt) {
      const p = initialSession || makeEmptyPrefs(startPrompt, destinationId)
      const b = initialSession?.aiQuestionBundle || buildPromptAlignedQuestions({ promptText: startPrompt, prefs: p })
      return buildInitialMessagesFromSession(startPrompt, p, b)
    }
    return []
  })

  const editedFieldsRef = useRef(new Set())
  const retryAtRef = useRef(0)
  const prefsRef = useRef(prefs)
  const messagesRef = useRef(messages)
  const customAnswerLabelsRef = useRef(customAnswerLabels)
  const replyControllerRef = useRef(null)
  const activeReplyPromiseRef = useRef(null)

  useEffect(() => {
    prefsRef.current = prefs
  }, [prefs])
  useEffect(() => {
    messagesRef.current = messages
  }, [messages])
  useEffect(() => {
    customAnswerLabelsRef.current = customAnswerLabels
  }, [customAnswerLabels])
  useEffect(() => () => replyControllerRef.current?.abort(), [])

  const onSyncDraftRef = useRef(onSyncDraft)
  useEffect(() => {
    onSyncDraftRef.current = onSyncDraft
  }, [onSyncDraft])

  const hasMutatedRef = useRef(false)

  // Simpan progres sesi agar refresh tidak menghilangkan rencana maupun riwayat chat
  useEffect(() => {
    if (!activePrompt || !hasMutatedRef.current) return
    try {
      storage.setItem(
        storageKey,
        JSON.stringify({
          ...prefs,
          rawPrompt: activePrompt,
          customAnswers,
          customAnswerLabels,
          aiQuestionBundle,
          messages,
        }),
      )
    } catch {
      // Abaikan kegagalan storage
    }
  }, [storage, storageKey, activePrompt, prefs, customAnswers, customAnswerLabels, aiQuestionBundle, messages])

  useEffect(() => {
    if (!analysisRequest?.text) return
    const controller = new AbortController()
    const { text, isRetry, minDelayMs } = analysisRequest

    const run = async () => {
      const startedAt = Date.now()
      const payload = buildPlanningPromptPayload({ promptText: text, destinationId })

      const waitMinDuration = async () => {
        if (!minDelayMs || isRetry) return
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        const targetMs = reduced ? Math.min(450, minDelayMs) : minDelayMs
        const elapsed = Date.now() - startedAt
        if (elapsed < targetMs) {
          await new Promise((resolve) => window.setTimeout(resolve, targetMs - elapsed))
        }
      }

      try {
        let remoteResult
        try {
          remoteResult = await ai.generateQuestions(payload, { signal: controller.signal })
        } catch (err) {
          if (err.code === 'INVALID_INPUT') {
            const legacyPrefs = await ai.extractPreferences({ text: payload.text }, { signal: controller.signal })
            remoteResult = { preferences: legacyPrefs, questions: null }
          } else {
            throw err
          }
        }

        await waitMinDuration()
        if (controller.signal.aborted) return
        if (activeReplyPromiseRef.current) {
          await activeReplyPromiseRef.current
          if (controller.signal.aborted) return
        }

        const baseEmpty = makeEmptyPrefs('', destinationId)
        const adapted = adaptivePreferences(remoteResult.preferences, baseEmpty)
        const localFallback = extractPreferences(text)
        const merged = { ...baseEmpty, rawPrompt: text }

        // Keep explicit user replies entered during retry before AI finished
        for (const editedKey of editedFieldsRef.current) {
          if (prefsRef.current[editedKey]?.status === 'known') {
            merged[editedKey] = prefsRef.current[editedKey]
          }
        }

        // AI semantic analysis is primary and authoritative for all known preferences
        for (const [key, val] of Object.entries(adapted)) {
          if (editedFieldsRef.current.has(key) && merged[key]?.status === 'known') continue
          if (!val?.status || val.status === 'unknown') continue
          if (NEVER_INFER_FIELDS.has(key) && val.status !== 'known') continue
          merged[key] = val
        }

        // Secondary fallback only if AI omitted a field (e.g. minimal mock stubs)
        for (const key of ['destination', 'origin', 'duration', 'budget', 'travelGroup', 'travellers', 'interests', 'travelStyle', 'transport', 'accommodation']) {
          if (merged[key]?.status === 'known') continue
          if (localFallback[key]?.status === 'known') {
            merged[key] = localFallback[key]
          }
        }

        const bundle = buildPromptAlignedQuestions({
          promptText: text,
          prefs: merged,
          aiResult: remoteResult.questions ? remoteResult : null,
        })
        const turn = buildConversationalAssistantTurn({
          prefs: merged,
          aiResult: remoteResult,
          isInitial: true,
        })

        hasMutatedRef.current = true
        prefsRef.current = merged
        setPrefs(merged)
        setAiQuestionBundle(bundle)
        setMessages((prev) => {
          const userInit = prev.find((m) => m.id === 'user-init') || { id: 'user-init', role: 'user', text }
          const aiInitMsg = {
            id: 'ai-init',
            role: 'assistant',
            text: turn.text,
            highlights: bundle.detectedHighlights || [],
            quickReplies: turn.quickReplies,
            askedFields: turn.askedFields,
            validationNotes: turn.validationNotes,
          }
          const extraTurns = prev.filter((m) => m.id !== 'user-init' && m.id !== 'ai-init')
          return [userInit, aiInitMsg, ...extraTurns]
        })
        setAiError('')
        setStatus('ready')
        setIsRetrying(false)
        onSyncDraftRef.current?.(
          buildStandardPrefsFromState({
            prefs: merged,
            activePrompt: text,
            customAnswerLabels: customAnswerLabelsRef.current,
            aiQuestionBundle: bundle,
          }),
        )
      } catch (err) {
        if (controller.signal.aborted) return
        await waitMinDuration()
        if (controller.signal.aborted) return

        // Offline/demo fallback only when remote AI is unavailable (UNAUTHORIZED / error)
        const baseFallback = makeEmptyPrefs(text, destinationId)
        for (const editedKey of editedFieldsRef.current) {
          if (prefsRef.current[editedKey]?.status === 'known') {
            baseFallback[editedKey] = prefsRef.current[editedKey]
          }
        }
        const currentPrefs = err.code === 'UNAUTHORIZED' ? baseFallback : { ...baseFallback, ...prefsRef.current, rawPrompt: text }
        const bundle = buildPromptAlignedQuestions({ promptText: text, prefs: currentPrefs })
        const turn = buildConversationalAssistantTurn({
          prefs: currentPrefs,
          aiResult: null,
          isInitial: true,
        })

        prefsRef.current = currentPrefs
        setPrefs(currentPrefs)
        setAiQuestionBundle(bundle)
        setMessages((prev) => {
          const userInit = prev.find((m) => m.id === 'user-init') || { id: 'user-init', role: 'user', text }
          const hasAssistant = prev.some((m) => m.role === 'assistant')
          if (hasAssistant) return prev
          return [
            userInit,
            {
              id: 'ai-init',
              role: 'assistant',
              text: turn.text,
              highlights: bundle.detectedHighlights || [],
              quickReplies: turn.quickReplies,
              askedFields: turn.askedFields,
              validationNotes: turn.validationNotes,
            },
          ]
        })

        if (err.code === 'UNAUTHORIZED') {
          setAiError('')
          setStatus('ready')
          setIsRetrying(false)
          return
        }

        retryAtRef.current = Date.now() + (err.retryAfter || 0)
        setAiError(err.message || 'Server AI belum dapat dihubungi.')
        setStatus('error')
        setIsRetrying(false)
      }
    }

    run()
    return () => controller.abort()
  }, [analysisRequest, destinationId])

  const submitPrompt = useCallback(
    (promptText) => {
      const trimmed = (promptText || '').trim()
      if (!trimmed) return
      hasMutatedRef.current = true
      editedFieldsRef.current = new Set()
      replyControllerRef.current?.abort()
      setIsProcessingReply(false)

      // AI-First: serahkan analisis prompt awal ke AI sebelum mengisi parameter atau membalas
      const cleanStart = makeEmptyPrefs('', destinationId)
      setActivePrompt(trimmed)
      setPrefs({ ...cleanStart, rawPrompt: trimmed })
      setCustomAnswers({})
      setCustomAnswerLabels({})
      setAiError('')
      setIsRetrying(false)
      setStatus('loading')
      setAiQuestionBundle(null)
      setMessages([{ id: 'user-init', role: 'user', text: trimmed }])
      setAnalysisRequest((prev) => ({
        text: trimmed,
        attempt: (prev?.attempt || 0) + 1,
        isRetry: false,
        minDelayMs: minLoadingMs,
      }))
    },
    [destinationId, minLoadingMs],
  )

  const sendChatReply = useCallback(
    async (replyText) => {
      const trimmed = String(replyText || '').trim()
      if (!trimmed || isProcessingReply) return

      hasMutatedRef.current = true
      const currentPrefs = prefsRef.current
      const prevMessages = messagesRef.current
      const lastAssistant = [...prevMessages].reverse().find((m) => m.role === 'assistant')
      const lastAskedFields = lastAssistant?.askedFields?.length
        ? lastAssistant.askedFields
        : evaluateFormCriteria(currentPrefs).missingFields.slice(0, 2)

      const userMsg = { id: makeMsgId('user'), role: 'user', text: trimmed }
      const historyForAI = prevMessages
        .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.text?.trim())
        .slice(-12)
        .map((m) => ({ role: m.role, content: String(m.text).trim().slice(0, 1800) }))

      setMessages((prev) => [...prev, userMsg])
      setIsProcessingReply(true)
      setAiError('')

      const combinedPromptNote = [activePrompt, trimmed].filter(Boolean).join('\n• ')

      replyControllerRef.current?.abort()
      const controller = new AbortController()
      replyControllerRef.current = controller

      let resolveReply
      const replyPromise = new Promise((resolve) => {
        resolveReply = resolve
      })
      activeReplyPromiseRef.current = replyPromise

      try {
        let remoteResult = null
        let remoteError = null
        try {
          remoteResult = await ai.generateQuestions(
            {
              text: trimmed,
              history: historyForAI,
              preferences: toBackendPreferences(currentPrefs),
            },
            { signal: controller.signal },
          )
        } catch (err) {
          if (controller.signal.aborted) return
          remoteError = err
          if (err?.code && err.code !== 'UNAUTHORIZED') {
            retryAtRef.current = Date.now() + (err.retryAfter || 0)
          }
        }

        if (controller.signal.aborted) return

        const finalPrefs = { ...currentPrefs, rawPrompt: activePrompt || currentPrefs.rawPrompt }
        const updatedFields = []

        // 1. Primary path: AI analyzes the user's message and delivers structured preferences
        if (remoteResult?.preferences) {
          const adapted = adaptivePreferences(remoteResult.preferences, makeEmptyPrefs('', destinationId))
          for (const [key, val] of Object.entries(adapted)) {
            if (!val?.status || val.status === 'unknown') continue
            if (NEVER_INFER_FIELDS.has(key) && val.status !== 'known') continue
            if (JSON.stringify(val) !== JSON.stringify(finalPrefs[key])) {
              finalPrefs[key] = val
              updatedFields.push(key)
              editedFieldsRef.current.add(key)
            }
          }
        }

        // 2. Fallback only when remote AI did not resolve a field (offline demo / minimal stubs)
        const fallbackResult = extractConversationalReply(trimmed, finalPrefs, lastAskedFields)
        for (const [key, patchVal] of Object.entries(fallbackResult.patch)) {
          if (updatedFields.includes(key)) continue
          const isBudgetClarification =
            key === 'budget' && finalPrefs.budget?.basis === 'unknown' && patchVal?.basis && patchVal.basis !== 'unknown'
          if (finalPrefs[key]?.status !== 'known' || isBudgetClarification) {
            finalPrefs[key] = patchVal
            updatedFields.push(key)
            editedFieldsRef.current.add(key)
          }
        }

        const activeIssues = (fallbackResult.validationIssues || []).filter(
          (issue) => !updatedFields.includes(issue.field) || finalPrefs[issue.field]?.status !== 'known',
        )

        const nextBundle = buildPromptAlignedQuestions({
          promptText: activePrompt || trimmed,
          prefs: finalPrefs,
          aiResult: remoteResult?.questions ? remoteResult : null,
        })

        const shouldWarnRemoteFailure =
          Boolean(remoteError && remoteError.code !== 'UNAUTHORIZED') &&
          !remoteResult &&
          updatedFields.length === 0 &&
          activeIssues.length === 0

        const turn = buildConversationalAssistantTurn({
          prefs: finalPrefs,
          updatedFields: Array.from(new Set(updatedFields)),
          validationIssues: activeIssues,
          aiResult: remoteResult,
          isInitial: false,
        })
        const finalTurnText = shouldWarnRemoteFailure
          ? `Maaf, AI sempat terkendala (${remoteError.message || 'coba kirim ulang'}). Coba tulis ulang sedikit lebih jelas ya — ${turn.text}`
          : turn.text

        prefsRef.current = finalPrefs
        setPrefs(finalPrefs)
        setAiQuestionBundle(nextBundle)
        const aiReplyMsg = {
          id: makeMsgId('ai'),
          role: 'assistant',
          text: finalTurnText,
          quickReplies: turn.quickReplies,
          askedFields: turn.askedFields,
          validationNotes: turn.validationNotes,
        }
        setMessages((prev) => {
          const next = [...prev, aiReplyMsg]
          messagesRef.current = next
          return next
        })
        setIsProcessingReply(false)

        onSyncDraftRef.current?.(
          buildStandardPrefsFromState({
            prefs: finalPrefs,
            activePrompt: combinedPromptNote,
            customAnswerLabels: customAnswerLabelsRef.current,
            aiQuestionBundle: nextBundle,
          }),
        )
      } finally {
        resolveReply?.()
        if (activeReplyPromiseRef.current === replyPromise) {
          activeReplyPromiseRef.current = null
        }
      }
    },
    [activePrompt, destinationId, isProcessingReply],
  )

  const retry = useCallback(() => {
    if (!activePrompt || Date.now() < retryAtRef.current) return
    setAiError('')
    setIsRetrying(true)
    setAnalysisRequest((prev) => ({
      text: activePrompt,
      attempt: (prev?.attempt || 0) + 1,
      isRetry: true,
      minDelayMs: 0,
    }))
  }, [activePrompt])

  const updateField = useCallback(
    (field, updates) => {
      hasMutatedRef.current = true
      editedFieldsRef.current.add(field)
      setPrefs((prev) => {
        const next = {
          ...prev,
          [field]: {
            ...(prev[field] || {}),
            ...updates,
            status: updates && 'status' in updates ? updates.status : 'known',
          },
        }
        prefsRef.current = next
        onSyncDraftRef.current?.(
          buildStandardPrefsFromState({
            prefs: next,
            activePrompt,
            customAnswerLabels,
            aiQuestionBundle,
          }),
        )
        return next
      })
    },
    [activePrompt, customAnswerLabels, aiQuestionBundle],
  )

  const updateCustomAnswer = useCallback((questionId, questionTitle, value, label = null) => {
    hasMutatedRef.current = true
    setCustomAnswers((prev) => ({ ...prev, [questionId]: value }))
    setCustomAnswerLabels((prev) => {
      const nextLabels = {
        ...prev,
        [questionId]: {
          question: questionTitle,
          answer: Array.isArray(value) ? value.join(', ') : label || String(value || ''),
        },
      }
      onSyncDraftRef.current?.(
        buildStandardPrefsFromState({
          prefs: prefsRef.current,
          activePrompt,
          customAnswerLabels: nextLabels,
          aiQuestionBundle,
        }),
      )
      return nextLabels
    })
  }, [activePrompt, aiQuestionBundle])

  const resetPrompt = useCallback(() => {
    replyControllerRef.current?.abort()
    setActivePrompt('')
    setStatus('idle')
    setIsProcessingReply(false)
    setAiError('')
    setIsRetrying(false)
    setAnalysisRequest(null)
    setMessages([])
    try {
      storage.removeItem(storageKey)
    } catch {
      // Abaikan
    }
  }, [storage, storageKey])

  const buildStandardPrefs = useCallback(
    () =>
      buildStandardPrefsFromState({
        prefs,
        activePrompt,
        customAnswerLabels,
        aiQuestionBundle,
      }),
    [prefs, activePrompt, customAnswerLabels, aiQuestionBundle],
  )

  const criteriaStatus = useMemo(() => evaluateFormCriteria(prefs), [prefs])

  return {
    activePrompt,
    prefs,
    setPrefs,
    status,
    isRetrying,
    isProcessingReply,
    aiError,
    aiQuestionBundle,
    messages,
    criteriaStatus,
    customAnswers,
    customAnswerLabels,
    submitPrompt,
    sendChatReply,
    retry,
    updateField,
    updateCustomAnswer,
    resetPrompt,
    buildStandardPrefs,
  }
}
