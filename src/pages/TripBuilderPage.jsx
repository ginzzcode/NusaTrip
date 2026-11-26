import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Edit2, Sparkles } from 'lucide-react'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import { InlineError } from '../components/ui/States'
import InitialPromptGate from '../components/planning/InitialPromptGate'
import PlanningLoadingAnimation from '../components/planning/PlanningLoadingAnimation'
import PromptQuestionCard from '../components/planning/PromptQuestionCard'
import PlanningExtractionStatus from '../components/PlanningExtractionStatus'
import { buildStandardPrefsFromState, useAdaptivePlanning } from '../hooks/useAdaptivePlanning'
import { destinationById, interestOptions, transportModes } from '../data/destinations'
import { NOTICE } from '../lib/config'
import { formatRupiah } from '../lib/format'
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
    if (!currentQuestion || !currentQuestion.required) return true
    const field = currentQuestion.targetField
    if (field === 'origin' && !prefs.origin?.value?.trim()) {
      setStepError('Pilih atau tulis kota keberangkatan Anda.')
      return false
    }
    if (field === 'destination' && prefs.destination?.status !== 'known') {
      setStepError('Pilih salah satu tujuan atau biarkan AI mencarikan rekomendasi.')
      return false
    }
    if (field === 'duration' && !prefs.duration?.value) {
      setStepError('Pilih perkiraan lama perjalanan Anda.')
      return false
    }
    if (field === 'budget' && (!prefs.budget?.value || prefs.budget?.basis === 'unknown')) {
      setStepError('Pilih perkiraan anggaran dan basis perhitungannya.')
      return false
    }
    if (field === 'companions' && (!prefs.travelGroup?.value || !prefs.travellers?.value)) {
      setStepError('Pilih rekan dan jumlah peserta perjalanan.')
      return false
    }
    if (field === 'interests' && !prefs.interests?.value?.length) {
      setStepError('Pilih minimal satu minat agar rekomendasi bisa disusun.')
      return false
    }
    if (field === 'transport' && (prefs.transport?.status !== 'known' || !prefs.transport?.value)) {
      setStepError('Pilih moda transportasi yang ingin digunakan.')
      return false
    }
    if (field === 'custom') {
      const answer = customAnswers[currentQuestion.id]
      const empty = Array.isArray(answer) ? answer.length === 0 : !String(answer || '').trim()
      if (empty) {
        setStepError('Lengkapi jawaban pertanyaan ini terlebih dahulu.')
        return false
      }
    }
    setStepError('')
    return true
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

  const progress = questions.length
    ? ((clampedIndex + 1) / questions.length) * 100
    : 100

  const extractionStatusProp = isRetrying
    ? 'loading'
    : status === 'ready' && aiQuestionBundle?.source === 'ai'
      ? 'ready'
      : status === 'error'
        ? 'error'
        : 'idle'

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] py-10 lg:py-14">
      <div className="amber-radial-1 opacity-60" aria-hidden="true" />
      <div className="amber-radial-2 opacity-50" aria-hidden="true" />

      <div className="shell relative z-10 grid gap-10 lg:grid-cols-[1fr_20rem] lg:gap-14">
        <div>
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
            <>
              <p className="eyebrow">Bangun rencana</p>
              <h1 className="mt-4 font-display text-[2rem] leading-tight tracking-[-0.025em] text-navy sm:text-[2.6rem]">
                {hasNoPendingQuestions
                  ? 'Semua preferensi sudah terbaca dari ceritamu'
                  : 'Pertanyaan lanjutan sesuai ceritamu'}
              </h1>

              <div className="mt-4 rounded-input border border-sky bg-ice px-4 py-3 text-[0.86rem] leading-relaxed text-body">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ocean">Preferensi terisi dari cerita Anda:</p>
                  <button
                    type="button"
                    onClick={() => setIsEditingPrompt(true)}
                    className="pressable inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-line bg-paper px-3 py-1 text-xs font-medium text-navy hover:border-ocean hover:text-ocean"
                  >
                    <Edit2 className="h-3 w-3" />
                    <span>Ubah cerita</span>
                  </button>
                </div>
                <p className="mt-1 italic text-navy">&ldquo;{activePrompt}&rdquo;</p>
                {aiQuestionBundle?.promptSummary ? (
                  <p className="mt-1 text-[0.8rem] text-body">{aiQuestionBundle.promptSummary}</p>
                ) : null}
                {aiQuestionBundle?.detectedHighlights?.length ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {aiQuestionBundle.detectedHighlights.map((highlight) => (
                      <span
                        key={highlight}
                        className="rounded-pill border border-ocean/25 bg-paper px-2.5 py-0.5 text-[0.72rem] font-medium text-navy"
                      >
                        {highlight}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <PlanningExtractionStatus status={extractionStatusProp} error={aiError} retry={retry} />

              {hasNoPendingQuestions ? (
                <div className="mt-6 rounded-panel border border-line bg-paper p-6 shadow-soft sm:p-8 animate-rise">
                  <div className="flex items-center gap-2 text-ocean">
                    <Sparkles className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-wider">Rencana siap disusun</span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-body">
                    Cerita awalmu sudah memuat destinasi, kota keberangkatan, durasi, anggaran, peserta, dan minat yang cukup lengkap. Periksa ringkasan sementara di samping atau ubah cerita jika ada yang ingin ditambah.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <Button variant="ghost" onClick={() => setIsEditingPrompt(true)}>
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      Ubah cerita awal
                    </Button>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={openManualRecommendations}
                        className="pressable min-h-[44px] px-3 text-xs font-medium text-muted underline underline-offset-4 hover:text-ocean"
                      >
                        Pilih destinasi manual
                      </button>
                      <Button variant="accent" onClick={finishAndNavigate}>
                        Susun timeline lengkap
                        <ArrowRight aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                      </Button>
                    </div>
                  </div>
                  {buildError ? (
                    <div className="mt-4">
                      <InlineError>{buildError}</InlineError>
                    </div>
                  ) : null}
                </div>
              ) : (
                <>
                  <nav aria-label="Langkah penyusunan" className="mt-8">
                    <ol className="flex flex-wrap gap-x-5 gap-y-2">
                      {questions.map((item, index) => {
                        const state = index < clampedIndex ? 'done' : index === clampedIndex ? 'current' : 'upcoming'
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
                              className={`inline-flex min-h-[40px] items-center gap-2 rounded-pill pr-3 text-[0.82rem] font-semibold transition-colors duration-180 ${
                                state === 'current'
                                  ? 'text-navy'
                                  : state === 'done'
                                    ? 'text-body hover:text-ocean'
                                    : 'text-muted'
                              }`}
                            >
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-pill border text-[0.7rem] transition-colors duration-180 ${
                                  state === 'done'
                                    ? 'border-action bg-action text-canvas'
                                    : state === 'current'
                                      ? 'border-ocean bg-ice text-ocean'
                                      : 'border-line bg-paper text-muted'
                                }`}
                              >
                                {state === 'done' ? (
                                  <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />
                                ) : (
                                  index + 1
                                )}
                              </span>
                              <span className="max-w-[14rem] truncate">{item.title}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                    <div
                      className="mt-4 h-1.5 w-full overflow-hidden rounded-pill bg-line"
                      role="progressbar"
                      aria-valuenow={Math.round(progress)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Kemajuan pengisian"
                    >
                      <div
                        className="h-full rounded-pill bg-sky transition-all duration-300 ease-natural"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </nav>

                  <form
                    className="mt-8"
                    onSubmit={(event) => {
                      event.preventDefault()
                      goNext()
                    }}
                    noValidate
                  >
                    <div className="rounded-panel border border-line bg-paper p-6 shadow-soft sm:p-8">
                      <p className="mb-3 text-[0.74rem] font-bold uppercase tracking-[0.1em] text-ocean">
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
                    </div>

                    <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                      <Button variant="ghost" onClick={goBack}>
                        <ArrowLeft aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                        {clampedIndex === 0 ? 'Ubah cerita awal' : 'Kembali'}
                      </Button>
                      <div className="flex flex-wrap items-center gap-3">
                        {!currentQuestion.required && clampedIndex < questions.length - 1 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setStepError('')
                              setStepIndex(clampedIndex + 1)
                              window.scrollTo(0, 0)
                            }}
                            className="pressable min-h-[44px] px-3 text-xs font-medium text-muted hover:text-ocean"
                          >
                            Lewati
                          </button>
                        ) : null}
                        <Button type="submit" variant="accent">
                          {clampedIndex === questions.length - 1 ? 'Susun timeline lengkap' : 'Lanjut'}
                          <ArrowRight aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                        </Button>
                      </div>
                    </div>
                    {clampedIndex === questions.length - 1 ? (
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={openManualRecommendations}
                          className="pressable min-h-[44px] px-2 text-xs font-medium text-muted underline underline-offset-4 hover:text-ocean"
                        >
                          Atau pilih destinasi manual dulu di /rekomendasi
                        </button>
                      </div>
                    ) : null}
                    {buildError ? (
                      <div className="mt-4">
                        <InlineError>{buildError}</InlineError>
                      </div>
                    ) : null}
                  </form>
                </>
              )}
            </>
          )}
        </div>

        <aside className="lg:pt-2">
          <div className="rounded-panel border border-line bg-ice p-6 lg:sticky lg:top-24">
            <h2 className="font-sans text-[0.95rem] font-bold text-navy">Ringkasan sementara</h2>
            {!activePrompt ? (
              <p className="mt-3 text-[0.84rem] leading-relaxed text-body">
                Isi prompt awal terlebih dahulu. AI akan mengekstrak preferensi dan menyesuaikan daftar pertanyaan sesuai rencana Anda.
              </p>
            ) : (
              <dl className="mt-4 space-y-3 text-[0.88rem]">
                <Row label="Dari" value={prefs.origin?.value?.trim() || 'Belum dipilih'} />
                <Row
                  label="Destinasi"
                  value={
                    prefs.destination?.status === 'known'
                      ? destinationById[prefs.destination?.destinationId || prefs.destination?.value]?.name ||
                        prefs.destination.destinationText ||
                        prefs.destination.label ||
                        'Rekomendasi AI'
                      : 'Belum ditentukan'
                  }
                />
                <Row
                  label="Anggaran total"
                  value={
                    standardSummary.budgetSpecified
                      ? formatRupiah(standardSummary.budget)
                      : 'Belum ditentukan'
                  }
                />
                <Row
                  label="Setara per orang"
                  value={standardSummary.budgetSpecified ? budgetPerPersonNote : '-'}
                />
                <Row label="Durasi" value={`${standardSummary.days} hari`} />
                <Row label="Peserta" value={`${standardSummary.travellers} orang`} />
                <Row
                  label="Transportasi"
                  value={transportModes.find((item) => item.id === standardSummary.transport)?.label ?? '-'}
                />
                <Row
                  label="Minat"
                  value={
                    prefs.interests?.value?.length
                      ? prefs.interests.value
                          .map((id) => interestOptions.find((item) => item.id === id)?.label ?? id)
                          .join(', ')
                      : 'Belum dipilih'
                  }
                />
              </dl>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <Notice>Draf tersimpan otomatis di peramban ini. {NOTICE.budget}</Notice>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-2">
      <dt className="text-body">{label}</dt>
      <dd className="text-right font-medium text-navy">{value}</dd>
    </div>
  )
}
