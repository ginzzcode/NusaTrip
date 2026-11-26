import { useCallback, useEffect, useRef, useState } from 'react'
import { ai } from '../services/ai'
import { extractPreferences } from '../services/adaptiveExtractor'
import { adaptivePreferences } from '../services/aiPlanningAdapter'
import { buildPlanningPromptPayload, buildPromptAlignedQuestions } from '../lib/aiPromptTemplates'
import { destinationById } from '../data/destinations'

const NEVER_INFER_FIELDS = new Set(['destination', 'origin', 'duration', 'budget', 'budgetType', 'dates', 'transport'])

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
    return makeEmptyPrefs(startPrompt, destinationId)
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
  const [aiError, setAiError] = useState('')
  const [aiQuestionBundle, setAiQuestionBundle] = useState(() =>
    initialSession?.aiQuestionBundle ||
    (startPrompt ? buildPromptAlignedQuestions({ promptText: startPrompt, prefs: initialSession || makeEmptyPrefs(startPrompt, destinationId) }) : null),
  )

  const editedFieldsRef = useRef(new Set())
  const retryAtRef = useRef(0)
  const prefsRef = useRef(prefs)
  const customAnswerLabelsRef = useRef(customAnswerLabels)
  useEffect(() => {
    prefsRef.current = prefs
  }, [prefs])
  useEffect(() => {
    customAnswerLabelsRef.current = customAnswerLabels
  }, [customAnswerLabels])

  const onSyncDraftRef = useRef(onSyncDraft)
  useEffect(() => {
    onSyncDraftRef.current = onSyncDraft
  }, [onSyncDraft])

  const hasMutatedRef = useRef(false)

  // Simpan progres sesi agar refresh tidak menghilangkan rencana yang sedang diisi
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
        }),
      )
    } catch {
      // Abaikan kegagalan storage
    }
  }, [storage, storageKey, activePrompt, prefs, customAnswers, customAnswerLabels, aiQuestionBundle])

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

        const baseEmpty = makeEmptyPrefs('', destinationId)
        const adapted = adaptivePreferences(remoteResult.preferences, baseEmpty)
        const merged = { ...prefsRef.current, rawPrompt: text }
        for (const [key, val] of Object.entries(adapted)) {
          if (editedFieldsRef.current.has(key) || !val?.status || val.status === 'unknown') continue
          if (NEVER_INFER_FIELDS.has(key) && val.status !== 'known') continue
          merged[key] = val
        }
        const bundle = buildPromptAlignedQuestions({
          promptText: text,
          prefs: merged,
          aiResult: remoteResult.questions ? remoteResult : null,
        })

        hasMutatedRef.current = true
        setPrefs(merged)
        setAiQuestionBundle(bundle)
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

        const currentPrefs = prefsRef.current
        const bundle = buildPromptAlignedQuestions({ promptText: text, prefs: currentPrefs })
        setAiQuestionBundle(bundle)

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
      const localInitial = makeEmptyPrefs(trimmed, destinationId)
      const localBundle = buildPromptAlignedQuestions({ promptText: trimmed, prefs: localInitial })
      setActivePrompt(trimmed)
      setPrefs(localInitial)
      setCustomAnswers({})
      setCustomAnswerLabels({})
      setAiError('')
      setIsRetrying(false)
      setStatus('loading')
      setAiQuestionBundle(localBundle)
      onSyncDraftRef.current?.(
        buildStandardPrefsFromState({
          prefs: localInitial,
          activePrompt: trimmed,
          customAnswerLabels: {},
          aiQuestionBundle: localBundle,
        }),
      )
      setAnalysisRequest((prev) => ({
        text: trimmed,
        attempt: (prev?.attempt || 0) + 1,
        isRetry: false,
        minDelayMs: minLoadingMs,
      }))
    },
    [destinationId, minLoadingMs],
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
    setActivePrompt('')
    setStatus('idle')
    setAiError('')
    setIsRetrying(false)
    setAnalysisRequest(null)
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

  return {
    activePrompt,
    prefs,
    setPrefs,
    status,
    isRetrying,
    aiError,
    aiQuestionBundle,
    customAnswers,
    customAnswerLabels,
    submitPrompt,
    retry,
    updateField,
    updateCustomAnswer,
    resetPrompt,
    buildStandardPrefs,
  }
}
