import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Edit2, Sparkles } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import { InlineError } from '../components/ui/States'
import Notice from '../components/ui/Notice'
import InitialPromptGate from '../components/planning/InitialPromptGate'
import PlanningLoadingAnimation from '../components/planning/PlanningLoadingAnimation'
import PromptQuestionCard from '../components/planning/PromptQuestionCard'
import PlanningExtractionStatus from '../components/PlanningExtractionStatus'
import { buildStandardPrefsFromState, useAdaptivePlanning } from '../hooks/useAdaptivePlanning'
import { destinationById, interestOptions, transportModes } from '../data/destinations'
import { NOTICE } from '../lib/config'
import { formatRupiah } from '../lib/format'
import { validatePlanningQuestion } from '../lib/planningValidation'
import { buildAndSaveCompletePlan } from '../services/directPlanService'
import { tripService } from '../services/tripService'

const BUILDER_SESSION_KEY = 'nusatrip:builder-session'

export default function TripBuilderPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()

  const presetDestination = params.get('destinasi') || ''
  const promptParam =
    params.get('prompt') ||
    params.get('cerita') ||
    (() => {
      try {
        return window.sessionStorage.getItem('nusatrip:initial-prompt')
      } catch {
        return ''
      }
    })() ||
    ''

  const freshPlan = Boolean(location.state?.freshPlan) && !promptParam

  const {
    activePrompt,
    prefs,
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
  } = useAdaptivePlanning({
    initialPrompt: promptParam,
    destinationId: presetDestination,
    storageType: 'session',
    storageKey: BUILDER_SESSION_KEY,
    freshPlan,
    onSyncDraft: (draft) => tripService.writeDraft(draft),
  })

  const [isEditingPrompt, setIsEditingPrompt] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [stepError, setStepError] = useState('')
  const [buildingTimeline, setBuildingTimeline] = useState(false)
  const [timelineStage, setTimelineStage] = useState('recommending')
  const [buildError, setBuildError] = useState('')
  const planControllerRef = useRef(null)

  useEffect(() => () => planControllerRef.current?.abort(), [])

  const questions = aiQuestionBundle?.questions || []
  const needsInitialPrompt = !activePrompt || isEditingPrompt
  const isPlanningLoading = !needsInitialPrompt && (status === 'loading' || buildingTimeline)
  const clampedIndex = Math.min(stepIndex, Math.max(0, questions.length - 1))
  const currentQuestion = questions[clampedIndex] || null
  const hasNoPendingQuestions = !needsInitialPrompt && !isPlanningLoading && questions.length === 0

  useEffect(() => {
    if (promptParam) {
      try {
        window.sessionStorage.removeItem('nusatrip:initial-prompt')
      } catch {
        // Abaikan
      }
    }
  }, [promptParam])

  useEffect(() => {
    if (freshPlan && activePrompt) {
      navigate(location.pathname + location.search, { replace: true, state: {} })
    }
  }, [freshPlan, activePrompt, location.pathname, location.search, navigate])

  const standardSummary = useMemo(
    () => buildStandardPrefsFromState({ prefs, activePrompt, customAnswerLabels, aiQuestionBundle }),
    [prefs, activePrompt, customAnswerLabels, aiQuestionBundle],
  )

  const budgetPerPersonNote = useMemo(
    () => formatRupiah(Math.round(standardSummary.budget / Math.max(1, standardSummary.travellers))),
    [standardSummary.budget, standardSummary.travellers],
  )

  const handlePromptSubmit = (text) => {
    setIsEditingPrompt(false)
    setStepIndex(0)
    setStepError('')
    submitPrompt(text)
    if (freshPlan) {
      navigate(location.pathname + location.search, { replace: true, state: {} })
    }
  }

  const validateCurrentStep = () => {
    const message = validatePlanningQuestion(currentQuestion, prefs, customAnswers)
    setStepError(message)
    return !message
  }

  const openManualRecommendations = () => {
    const finalPrefs = buildStandardPrefsFromState({
      prefs,
      activePrompt,
      customAnswerLabels,
      aiQuestionBundle,
    })
    tripService.writeDraft(finalPrefs)
    const query = new URLSearchParams({
      asal: finalPrefs.origin,
      anggaran: String(finalPrefs.budget),
      hari: String(finalPrefs.days),
      orang: String(finalPrefs.travellers),
      transport: finalPrefs.transport,
      minat: finalPrefs.interests.join(','),
    })
    if (finalPrefs.destinationId) query.set('destinasi', finalPrefs.destinationId)
    else if (finalPrefs.destinationText) query.set('tujuan', finalPrefs.destinationText)
    navigate(`/rekomendasi?${query.toString()}`)
  }

  const finishAndNavigate = async () => {
    if (buildingTimeline) return
    const finalPrefs = buildStandardPrefsFromState({
      prefs,
      activePrompt,
      customAnswerLabels,
      aiQuestionBundle,
    })

    if (prefs.destination?.status !== 'known') {
      const idx = questions.findIndex((q) => q.targetField === 'destination')
      if (idx >= 0) setStepIndex(idx)
      setBuildError('Tentukan kota/destinasi tujuan atau pilih rekomendasi AI terlebih dahulu.')
      return
    }
    if (!finalPrefs.origin) {
      const idx = questions.findIndex((q) => q.targetField === 'origin')
      if (idx >= 0) setStepIndex(idx)
      setBuildError('Tentukan kota keberangkatan Anda terlebih dahulu.')
      return
    }

    tripService.writeDraft(finalPrefs)

    planControllerRef.current?.abort()
    const controller = new AbortController()
    planControllerRef.current = controller

    setBuildError('')
    setTimelineStage('recommending')
    setBuildingTimeline(true)

    try {
      const { itinerary } = await buildAndSaveCompletePlan(finalPrefs, {
        signal: controller.signal,
        onStageChange: (nextStage) => {
          if (!controller.signal.aborted) setTimelineStage(nextStage)
        },
      })
      if (!controller.signal.aborted) {
        navigate(`/itinerary/${itinerary.id}`)
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setBuildError(cause?.message || 'Timeline perjalanan belum dapat disusun. Silakan coba lagi.')
        setBuildingTimeline(false)
      }
    }
  }

  const goNext = () => {
    if (!validateCurrentStep()) return
    if (clampedIndex < questions.length - 1) {
      setStepIndex(clampedIndex + 1)
      setStepError('')
      window.scrollTo(0, 0)
      return
    }
    finishAndNavigate()
  }

  const goBack = () => {
    setStepError('')
    if (clampedIndex > 0) {
      setStepIndex(clampedIndex - 1)
      window.scrollTo(0, 0)
    } else {
      setIsEditingPrompt(true)
    }
  }

  const progress = questions.length ? ((clampedIndex + 1) / questions.length) * 100 : 100

  const extractionStatusProp = isRetrying
    ? 'loading'
    : status === 'ready' && aiQuestionBundle?.source === 'ai'
      ? 'ready'
      : status === 'error'
        ? 'error'
        : 'idle'

  const destinationSummaryValue =
    prefs.destination?.status === 'known'
      ? destinationById[prefs.destination?.destinationId || prefs.destination?.value]?.name ||
        prefs.destination.destinationText ||
        prefs.destination.label ||
        'Rekomendasi AI'
      : 'Belum ditentukan'

  return (
    <section
      className="page-view active"
      data-route="/rencana"
      data-access="protected"
      data-page-name="TripBuilderPage"
    >
      <div className="section-header">
        <div>
          <span className="badge">Protected · AI Trip Builder</span>
          <h1 className="section-title mt-2">
            Susun Rencana <span>Bersama AI</span>
          </h1>
        </div>
      </div>

      <div className="grid gap-[22px] lg:grid-cols-[1.5fr_1fr] items-start">
        {/* LEFT CARD: Chat & Adaptive Builder */}
        <DepthCard className="flex min-h-[420px] flex-col justify-between gap-4">
          {needsInitialPrompt ? (
            <InitialPromptGate
              initialValue={activePrompt}
              destinationId={presetDestination}
              isSubmitting={status === 'loading'}
              canCancel={Boolean(activePrompt)}
              onCancel={() => setIsEditingPrompt(false)}
              onSubmit={handlePromptSubmit}
            />
          ) : isPlanningLoading ? (
            <PlanningLoadingAnimation
              promptText={activePrompt}
              mode={buildingTimeline ? 'timeline' : 'questions'}
              liveStage={buildingTimeline ? timelineStage : ''}
            />
          ) : (
            <div className="flex flex-1 flex-col justify-between gap-4">
              <div>
                {/* User Prompt Bubble */}
                <div className="chat-bubble chat-user">
                  <div className="flex items-start justify-between gap-3">
                    <span>&ldquo;{activePrompt}&rdquo;</span>
                    <button
                      type="button"
                      onClick={() => setIsEditingPrompt(true)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-old-lace/40 bg-old-lace/15 px-2.5 py-1 text-[11px] font-semibold text-old-lace hover:bg-old-lace/25"
                    >
                      <Edit2 aria-hidden="true" className="h-3 w-3" />
                      <span>Ubah cerita</span>
                    </button>
                  </div>
                </div>

                {/* AI Summary Bubble */}
                <div className="chat-bubble chat-ai">
                  <p>
                    <strong>Asisten NusaTrip:</strong>{' '}
                    {aiQuestionBundle?.promptSummary ||
                      'Preferensi ceritamu sudah saya baca. Lengkapi detail di bawah untuk menyusun rute dan anggaran.'}
                  </p>
                  {aiQuestionBundle?.detectedHighlights?.length ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {aiQuestionBundle.detectedHighlights.map((highlight) => (
                        <span key={highlight} className="chip py-1 text-[11px]">
                          {highlight}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <PlanningExtractionStatus status={extractionStatusProp} error={aiError} retry={retry} />

                {hasNoPendingQuestions ? (
                  <div className="card-cream mt-4 space-y-4 p-5 animate-rise">
                    <div className="flex items-center gap-2 text-ebony">
                      <Sparkles aria-hidden="true" className="h-4 w-4" />
                      <span className="text-xs font-bold uppercase tracking-wider">Rencana siap disusun</span>
                    </div>
                    <p className="text-sm leading-relaxed text-coffee">
                      Cerita awalmu sudah memuat destinasi, kota keberangkatan, durasi, anggaran, peserta, dan minat yang cukup lengkap. Periksa parameter di sebelah kanan atau langsung susun timeline lengkap.
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button type="button" onClick={() => setIsEditingPrompt(true)} className="btn btn-outline btn-sm">
                        <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Ubah cerita awal</span>
                      </button>
                      <button type="button" onClick={finishAndNavigate} className="btn btn-dark">
                        <span>Susun timeline lengkap</span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                    {buildError ? <InlineError>{buildError}</InlineError> : null}
                  </div>
                ) : (
                  <div className="mt-4">
                    {/* Step Pills */}
                    <nav aria-label="Langkah penyusunan" className="mb-4">
                      <ol className="flex flex-wrap gap-2">
                        {questions.map((item, index) => {
                          const state =
                            index < clampedIndex ? 'done' : index === clampedIndex ? 'current' : 'upcoming'
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  if (index <= clampedIndex) {
                                    setStepError('')
                                    setStepIndex(index)
                                  }
                                }}
                                disabled={index > clampedIndex}
                                aria-current={state === 'current' ? 'step' : undefined}
                                className={`chip ${state === 'current' ? 'active' : ''}`}
                              >
                                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold">
                                  {state === 'done' ? <Check aria-hidden="true" className="h-3 w-3" /> : index + 1}
                                </span>
                                <span className="max-w-[12rem] truncate">{item.title}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ol>
                      <div
                        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-grullo/30"
                        role="progressbar"
                        aria-valuenow={Math.round(progress)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Kemajuan pengisian"
                      >
                        <div
                          className="h-full rounded-full bg-ebony transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </nav>

                    <form
                      onSubmit={(event) => {
                        event.preventDefault()
                        goNext()
                      }}
                      noValidate
                    >
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ebony">
                        Pertanyaan {clampedIndex + 1} dari {questions.length}
                      </p>

                      <PromptQuestionCard
                        key={currentQuestion.id}
                        question={currentQuestion}
                        prefs={prefs}
                        customAnswers={customAnswers}
                        onUpdateField={(field, updates) => {
                          setStepError('')
                          updateField(field, updates)
                        }}
                        onCustomAnswer={(qId, qTitle, val, lbl) => {
                          setStepError('')
                          updateCustomAnswer(qId, qTitle, val, lbl)
                        }}
                        error={stepError}
                      />

                      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-grullo/35 pt-4">
                        <button type="button" onClick={goBack} className="btn btn-outline btn-sm">
                          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>{clampedIndex === 0 ? 'Ubah cerita awal' : 'Kembali'}</span>
                        </button>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {!currentQuestion.required && clampedIndex < questions.length - 1 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setStepError('')
                                setStepIndex(clampedIndex + 1)
                                window.scrollTo(0, 0)
                              }}
                              className="btn btn-outline btn-sm"
                            >
                              Lewati
                            </button>
                          ) : null}
                          <button type="submit" className="btn btn-dark">
                            <span>
                              {clampedIndex === questions.length - 1 ? 'Susun timeline lengkap' : 'Lanjut'}
                            </span>
                            <ArrowRight aria-hidden="true" className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {buildError ? (
                        <div className="mt-4">
                          <InlineError>{buildError}</InlineError>
                        </div>
                      ) : null}
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </DepthCard>

        {/* RIGHT CARD: Live Parameter Summary */}
        <DepthCard variant="cream" reveal="soft" className="flex flex-col justify-between gap-5">
          <div>
            <span className="badge">Ringkasan Langsung</span>
            <h2 className="my-3 text-xl font-semibold text-cafe-noir">Parameter Perjalanan</h2>

            {!activePrompt ? (
              <p className="muted">
                Isi prompt awal terlebih dahulu. AI akan mengekstrak preferensi dan menyesuaikan parameter secara otomatis.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5 text-sm">
                <div className="card px-3.5 py-3">
                  <strong>Destinasi:</strong> {destinationSummaryValue}
                </div>
                <div className="card px-3.5 py-3">
                  <strong>Dari:</strong> {prefs.origin?.value?.trim() || 'Belum dipilih'}
                </div>
                <div className="card px-3.5 py-3">
                  <strong>Anggaran:</strong>{' '}
                  {standardSummary.budgetSpecified ? formatRupiah(standardSummary.budget) : 'Belum ditentukan'}
                  {standardSummary.budgetSpecified ? (
                    <span className="ml-1.5 text-xs text-coffee">({budgetPerPersonNote} / org)</span>
                  ) : null}
                </div>
                <div className="card px-3.5 py-3">
                  <strong>Durasi &amp; Peserta:</strong> {standardSummary.days} hari · {standardSummary.travellers} Orang
                </div>
                <div className="card px-3.5 py-3">
                  <strong>Transportasi:</strong>{' '}
                  {transportModes.find((item) => item.id === standardSummary.transport)?.label ?? '-'}
                </div>
                <div className="card px-3.5 py-3">
                  <strong>Minat:</strong>{' '}
                  {prefs.interests?.value?.length
                    ? prefs.interests.value
                        .map((id) => interestOptions.find((item) => item.id === id)?.label ?? id)
                        .join(', ')
                    : 'Belum dipilih'}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <Notice>{NOTICE.budget}</Notice>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={openManualRecommendations}
                disabled={!activePrompt}
                className="btn btn-ebony w-full"
              >
                Dapatkan Rekomendasi Destinasi →
              </button>
              <button
                type="button"
                onClick={finishAndNavigate}
                disabled={!activePrompt || buildingTimeline}
                className="btn btn-dark w-full"
              >
                Generate Itinerary Sekarang
              </button>
            </div>
          </div>
        </DepthCard>
      </div>
    </section>
  )
}
