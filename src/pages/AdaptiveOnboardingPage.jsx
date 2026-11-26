import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Car,
  Compass,
  Edit2,
  Heart,
  MapPin,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import InitialPromptGate from '../components/planning/InitialPromptGate'
import PlanningLoadingAnimation from '../components/planning/PlanningLoadingAnimation'
import PromptQuestionCard from '../components/planning/PromptQuestionCard'
import PlanningExtractionStatus from '../components/PlanningExtractionStatus'
import { InlineError } from '../components/ui/States'
import { useAdaptivePlanning } from '../hooks/useAdaptivePlanning'
import { buildAndSaveCompletePlan } from '../services/directPlanService'
import { tripService } from '../services/tripService'
import { destinationById, interestOptions, transportModes } from '../data/destinations'
import { formatRupiah } from '../lib/format'

const STORAGE_ONBOARDING_KEY = 'nusatrip:onboarding-prefs'

const FALLBACK_REVIEW_QUESTIONS = {
  destination: {
    id: 'review-edit-destination',
    targetField: 'destination',
    title: 'Ubah tujuan perjalananmu',
    subtitle: 'Pilih destinasi yang paling cocok dengan rencanamu atau biarkan AI mencarikan rekomendasi.',
    contextReason: 'Menyunting destinasi dari ringkasan akhir',
    inputType: 'single',
    required: true,
    options: [
      { value: 'open', label: 'Belum menentukan, carikan rekomendasi AI', description: 'AI akan memilihkan destinasi terbaik' },
      { value: 'ubud-sawah', label: 'Bali (Ubud & Sekitarnya)' },
      { value: 'labuan-bajo', label: 'Labuan Bajo & Komodo' },
      { value: 'wayag', label: 'Raja Ampat' },
      { value: 'bromo', label: 'Gunung Bromo' },
      { value: 'prambanan', label: 'Yogyakarta' },
      { value: 'danau-toba', label: 'Danau Toba' },
    ],
  },
  origin: {
    id: 'review-edit-origin',
    targetField: 'origin',
    title: 'Ubah kota keberangkatanmu',
    subtitle: 'Kota asal digunakan untuk menghitung rute dan estimasi perjalanan.',
    contextReason: 'Menyunting kota asal dari ringkasan akhir',
    inputType: 'origin',
    required: true,
    options: ['Jakarta', 'Surabaya', 'Bandung', 'Denpasar', 'Yogyakarta', 'Medan', 'Makassar', 'Semarang'].map((c) => ({ value: c, label: c })),
  },
  duration: {
    id: 'review-edit-duration',
    targetField: 'duration',
    title: 'Ubah durasi perjalanan',
    subtitle: 'Sesuaikan lama hari agar linimasa kegiatan tetap nyaman.',
    contextReason: 'Menyunting durasi dari ringkasan akhir',
    inputType: 'duration',
    required: true,
    options: [
      { value: '1', label: 'One Day Trip', description: '1 hari tanpa menginap' },
      { value: '3', label: '2–3 Hari', description: 'Liburan singkat akhir pekan' },
      { value: '5', label: '4–5 Hari', description: 'Eksplorasi lebih mendalam' },
      { value: '7', label: '1 Minggu', description: 'Petualangan lengkap' },
    ],
  },
  budget: {
    id: 'review-edit-budget',
    targetField: 'budget',
    title: 'Ubah anggaran perjalanan',
    subtitle: 'Sesuaikan batas anggaran dan cara perhitungannya.',
    contextReason: 'Menyunting anggaran dari ringkasan akhir',
    inputType: 'budget',
    required: true,
    options: [
      { value: '1500000', label: '< Rp 2 Juta', description: 'Hemat & ramah kantong' },
      { value: '3500000', label: 'Rp 2 – 5 Juta', description: 'Standar liburan nyaman' },
      { value: '7500000', label: 'Rp 5 – 10 Juta', description: 'Premium & fleksibel' },
      { value: '15000000', label: '> Rp 10 Juta', description: 'Eksklusif & resort nyaman' },
    ],
  },
  companions: {
    id: 'review-edit-companions',
    targetField: 'companions',
    title: 'Ubah rekan & jumlah peserta',
    subtitle: 'Tentukan siapa saja yang ikut dalam perjalanan ini.',
    contextReason: 'Menyunting peserta dari ringkasan akhir',
    inputType: 'companions',
    required: true,
    options: [],
  },
  interests: {
    id: 'review-edit-interests',
    targetField: 'interests',
    title: 'Ubah minat wisata utama',
    subtitle: 'Pilih satu atau lebih minat untuk menyaring rekomendasi terbaik.',
    contextReason: 'Menyunting minat dari ringkasan akhir',
    inputType: 'multi',
    required: true,
    options: interestOptions.map((item) => ({ value: item.id, label: item.label })),
  },
  transport: {
    id: 'review-edit-transport',
    targetField: 'transport',
    title: 'Ubah moda transportasi',
    subtitle: 'Moda transportasi menentukan estimasi rute dan mobilitas antartitik.',
    contextReason: 'Menyunting transportasi dari ringkasan akhir',
    inputType: 'single',
    required: true,
    options: transportModes.map((mode) => ({ value: mode.id, label: mode.label, description: mode.note })),
  },
}

export default function AdaptiveOnboardingPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(location.search)
  const initialPrompt = searchParams.get('prompt') || ''
  const presetDestination = searchParams.get('destinasi') || ''
  const freshPlan = Boolean(location.state?.freshPlan) && !initialPrompt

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
    buildStandardPrefs,
  } = useAdaptivePlanning({
    initialPrompt,
    destinationId: presetDestination,
    storageType: 'session',
    storageKey: STORAGE_ONBOARDING_KEY,
    freshPlan,
  })

  const [isEditingPrompt, setIsEditingPrompt] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [stepError, setStepError] = useState('')
  const [editingReviewQuestion, setEditingReviewQuestion] = useState(null)
  const [buildingTimeline, setBuildingTimeline] = useState(false)
  const [timelineStage, setTimelineStage] = useState('recommending')
  const [buildError, setBuildError] = useState('')
  const mainRef = useRef(null)
  const planControllerRef = useRef(null)

  useEffect(() => () => planControllerRef.current?.abort(), [])

  const questions = aiQuestionBundle?.questions || []
  const needsInitialPrompt = !activePrompt || isEditingPrompt
  const isPlanningLoading = !needsInitialPrompt && (status === 'loading' || buildingTimeline)
  const clampedStep = Math.min(currentStep, questions.length)
  const isReviewScreen = !editingReviewQuestion && clampedStep >= questions.length
  const currentQuestion = editingReviewQuestion || (!isReviewScreen ? questions[clampedStep] : null)

  useEffect(() => {
    if (freshPlan && activePrompt) {
      navigate(location.pathname + location.search, { replace: true, state: {} })
    }
  }, [freshPlan, activePrompt, location.pathname, location.search, navigate])

  const handlePromptSubmit = (text) => {
    setIsEditingPrompt(false)
    setEditingReviewQuestion(null)
    setCurrentStep(0)
    setStepError('')
    submitPrompt(text)
    if (freshPlan) {
      navigate(location.pathname + location.search, { replace: true, state: {} })
    }
  }

  const validateCurrentQuestion = () => {
    if (!currentQuestion || !currentQuestion.required) return true
    const field = currentQuestion.targetField
    if (field === 'origin' && !prefs.origin?.value?.trim()) {
      setStepError('Pilih atau tulis kota keberangkatanmu terlebih dahulu.')
      return false
    }
    if (field === 'destination' && prefs.destination?.status !== 'known') {
      setStepError('Pilih salah satu opsi destinasi atau pilih carikan rekomendasi AI.')
      return false
    }
    if (field === 'duration' && !prefs.duration?.value) {
      setStepError('Pilih perkiraan lama perjalananmu.')
      return false
    }
    if (field === 'budget' && (!prefs.budget?.value || prefs.budget?.basis === 'unknown')) {
      setStepError('Pilih kisaran anggaran serta basis perhitungannya.')
      return false
    }
    if (field === 'companions' && (!prefs.travelGroup?.value || !prefs.travellers?.value)) {
      setStepError('Pilih jenis rombongan dan jumlah peserta yang berangkat.')
      return false
    }
    if (field === 'interests' && !prefs.interests?.value?.length) {
      setStepError('Pilih minimal satu minat wisata yang paling kamu sukai.')
      return false
    }
    if (field === 'transport' && (prefs.transport?.status !== 'known' || !prefs.transport?.value)) {
      setStepError('Pilih moda transportasi yang ingin digunakan terlebih dahulu.')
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

  const handleNext = () => {
    if (!validateCurrentQuestion()) return
    if (editingReviewQuestion) {
      setEditingReviewQuestion(null)
      setStepError('')
      return
    }
    if (clampedStep < questions.length) {
      setCurrentStep(clampedStep + 1)
      setStepError('')
      window.scrollTo(0, 0)
    }
  }

  const handleBack = () => {
    setStepError('')
    if (editingReviewQuestion) {
      setEditingReviewQuestion(null)
      return
    }
    if (isEditingPrompt && activePrompt) {
      setIsEditingPrompt(false)
      return
    }
    if (clampedStep > 0) {
      setCurrentStep(clampedStep - 1)
      window.scrollTo(0, 0)
    } else if (activePrompt) {
      setIsEditingPrompt(true)
    } else {
      navigate('/')
    }
  }

  const handleEditFromReview = (field) => {
    const existing = questions.find((q) => q.targetField === field)
    setStepError('')
    setEditingReviewQuestion(existing || FALLBACK_REVIEW_QUESTIONS[field] || null)
    window.scrollTo(0, 0)
  }

  const openManualRecommendations = () => {
    const standardPrefs = buildStandardPrefs()
    tripService.writeDraft(standardPrefs)
    navigate('/rekomendasi')
  }

  const handleFinalSubmit = async () => {
    if (buildingTimeline) return
    const standardPrefs = buildStandardPrefs()

    if (prefs.destination?.status !== 'known') {
      handleEditFromReview('destination')
      setStepError('Tentukan destinasi tujuan atau pilih carikan rekomendasi AI.')
      return
    }
    if (!standardPrefs.origin) {
      handleEditFromReview('origin')
      setStepError('Tentukan kota keberangkatanmu terlebih dahulu.')
      return
    }
    if (!prefs.budget?.value || prefs.budget?.basis === 'unknown') {
      handleEditFromReview('budget')
      setStepError('Tentukan nominal anggaran serta basis perhitungannya.')
      return
    }

    tripService.writeDraft(standardPrefs)

    planControllerRef.current?.abort()
    const controller = new AbortController()
    planControllerRef.current = controller

    setBuildError('')
    setTimelineStage('recommending')
    setBuildingTimeline(true)

    try {
      const { itinerary } = await buildAndSaveCompletePlan(standardPrefs, {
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

  const totalSteps = Math.max(1, questions.length + 1)
  const progressPercent = needsInitialPrompt
    ? 8
    : isPlanningLoading
      ? 24
      : Math.min(100, Math.round(((clampedStep + 1) / totalSteps) * 100))

  const extractionStatusProp = isRetrying
    ? 'loading'
    : status === 'ready' && aiQuestionBundle?.source === 'ai'
      ? 'ready'
      : status === 'error'
        ? 'error'
        : 'idle'

  const destinationLabel =
    prefs.destination?.status === 'known'
      ? destinationById[prefs.destination?.destinationId || prefs.destination?.value]?.name ||
        prefs.destination?.destinationText ||
        prefs.destination?.label ||
        'Terbuka untuk Rekomendasi AI'
      : 'Belum ditentukan'

  const customAnswerItems = Object.values(customAnswerLabels).filter((item) => item?.answer?.trim())

  return (
    <div className="amber-glow-container relative flex min-h-[calc(100dvh-65px)] flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
      <div className="amber-radial-1 animate-glow-pulse" aria-hidden="true" />
      <div className="amber-radial-2 animate-glow-pulse" aria-hidden="true" />
      <div className="amber-radial-3" aria-hidden="true" />

      <header className="relative z-20 mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between gap-4 py-2">
          <button
            type="button"
            onClick={handleBack}
            disabled={isPlanningLoading}
            className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-btn border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-body hover:bg-ice hover:text-navy disabled:opacity-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{!activePrompt && !isEditingPrompt ? 'Beranda' : 'Kembali'}</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="font-sans text-xs font-semibold uppercase tracking-wider text-ocean">
              {needsInitialPrompt
                ? 'Prompt Awal Wajib'
                : isPlanningLoading
                  ? 'Menyusun Rencana'
                  : editingReviewQuestion
                    ? 'Sunting Jawaban'
                    : isReviewScreen
                      ? 'Tinjauan Akhir'
                      : `Pertanyaan ${clampedStep + 1} dari ${questions.length}`}
            </span>
          </div>

          <Link
            to="/"
            className="pressable inline-flex min-h-11 items-center rounded-btn border border-line bg-paper px-3 py-1.5 text-xs text-muted hover:text-ocean"
          >
            Keluar
          </Link>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-sky transition-[width] duration-300 ease-natural"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      <div ref={mainRef} className="relative z-10 mx-auto my-auto w-full max-w-2xl py-8">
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
            <div className="mb-6 rounded-btn border border-line bg-ice p-3.5 text-xs text-body animate-rise">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-ocean" />
                  <span className="truncate">
                    Rencana awal: <span className="italic text-navy">&ldquo;{activePrompt}&rdquo;</span>
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                  <span className="text-[0.7rem] font-medium uppercase tracking-wider text-ocean">
                    Adaptif
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingPrompt(true)}
                    className="pressable inline-flex min-h-[36px] items-center gap-1 rounded-control border border-line bg-paper px-2.5 py-1 text-[0.7rem] font-medium text-navy hover:border-ocean hover:text-ocean"
                  >
                    <Edit2 className="h-3 w-3" />
                    <span>Ubah cerita</span>
                  </button>
                </div>
              </div>
              {aiQuestionBundle?.promptSummary ? (
                <p className="mt-2 border-t border-line/70 pt-2 text-[0.78rem] text-body">
                  {aiQuestionBundle.promptSummary}
                </p>
              ) : null}
              {aiQuestionBundle?.detectedHighlights?.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {aiQuestionBundle.detectedHighlights.map((item) => (
                    <span
                      key={item}
                      className="rounded-pill border border-ocean/25 bg-paper px-2.5 py-0.5 text-[0.7rem] text-navy"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <PlanningExtractionStatus status={extractionStatusProp} error={aiError} retry={retry} />

            {isReviewScreen ? (
              <div className="space-y-6 animate-rise">
                <div className="text-center">
                  <span className="eyebrow mx-auto">Siap untuk petualangan</span>
                  <h1 className="mt-2 font-display text-3xl font-normal text-navy sm:text-4xl">
                    Periksa rencana perjalananmu
                  </h1>
                  <p className="mt-2 text-sm text-body">
                    Pastikan seluruh preferensi hasil analisis ceritamu sudah sesuai sebelum kami menyusun rekomendasi terbaik.
                  </p>
                </div>

                <div className="space-y-4 overflow-hidden rounded-panel border border-line bg-paper p-5 shadow-soft sm:p-7">
                  <ReviewRow
                    icon={Compass}
                    label="Destinasi Pilihan"
                    value={destinationLabel}
                    onEdit={() => handleEditFromReview('destination')}
                    editLabel="Ubah destinasi"
                  />
                  <ReviewRow
                    icon={MapPin}
                    label="Kota Keberangkatan"
                    value={prefs.origin?.value?.trim() || 'Belum dipilih'}
                    onEdit={() => handleEditFromReview('origin')}
                    editLabel="Ubah kota keberangkatan"
                  />
                  <ReviewRow
                    icon={Calendar}
                    label="Durasi Perjalanan"
                    value={`${prefs.duration?.value || 3} Hari`}
                    onEdit={() => handleEditFromReview('duration')}
                    editLabel="Ubah durasi"
                  />
                  <ReviewRow
                    icon={Wallet}
                    label="Estimasi Anggaran"
                    value={
                      prefs.budget?.value ? (
                        <>
                          {formatRupiah(prefs.budget.value)}
                          <span className="ml-1.5 text-xs text-muted">
                            (
                            {prefs.budget.basis === 'per_person'
                              ? `per orang · total ${formatRupiah(buildStandardPrefs().budget)}`
                              : prefs.budget.basis === 'unknown'
                                ? 'pilih basis total / per orang'
                                : 'total perjalanan'}
                            )
                          </span>
                        </>
                      ) : (
                        'Belum ditentukan'
                      )
                    }
                    onEdit={() => handleEditFromReview('budget')}
                    editLabel="Ubah anggaran"
                  />
                  <ReviewRow
                    icon={Users}
                    label="Rekan & Jumlah Peserta"
                    value={`${prefs.travellers?.value || 1} orang${prefs.travelGroup?.value ? ` (${prefs.travelGroup.value})` : ''}`}
                    onEdit={() => handleEditFromReview('companions')}
                    editLabel="Ubah peserta"
                  />
                  <ReviewRow
                    icon={Car}
                    label="Moda Transportasi"
                    value={
                      transportModes.find((mode) => mode.id === prefs.transport?.value)?.label ||
                      'Belum dipilih'
                    }
                    onEdit={() => handleEditFromReview('transport')}
                    editLabel="Ubah transportasi"
                  />

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
                        <Heart className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs text-muted">Minat Wisata</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {prefs.interests?.value?.length ? (
                            prefs.interests.value.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-control border border-line bg-ice px-2.5 py-0.5 text-[0.7rem] font-medium capitalize text-ocean"
                              >
                                {interestOptions.find((o) => o.id === tag)?.label || tag}
                              </span>
                            ))
                          ) : (
                            <span className="text-sm text-navy">Pantai & Alam</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleEditFromReview('interests')}
                      className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
                      aria-label="Ubah minat"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  </div>

                  {customAnswerItems.length > 0 ? (
                    <div className="border-t border-line pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">
                        Preferensi Tambahan dari Ceritamu
                      </p>
                      <ul className="space-y-1.5 text-xs text-body">
                        {customAnswerItems.map((item) => (
                          <li key={item.question}>
                            <span className="text-muted">{item.question}:</span>{' '}
                            <span className="font-medium text-navy">{item.answer}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={handleFinalSubmit}
                    className="pressable flex min-h-[52px] w-full items-center justify-center gap-2 rounded-btn bg-action px-6 py-3.5 text-base font-semibold text-canvas hover:bg-action-hover"
                  >
                    <span>Susun timeline lengkap</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
                  </button>
                  <button
                    type="button"
                    onClick={openManualRecommendations}
                    className="pressable flex min-h-11 w-full items-center justify-center rounded-btn border border-line bg-paper px-4 py-2 text-xs font-medium text-body hover:border-ocean hover:text-ocean"
                  >
                    Atau pilih destinasi manual di /rekomendasi
                  </button>
                  {buildError ? <InlineError>{buildError}</InlineError> : null}
                </div>
              </div>
            ) : currentQuestion ? (
              <div className="rounded-panel border border-line bg-paper p-5 shadow-soft sm:p-7">
                <PromptQuestionCard
                  key={currentQuestion.id}
                  question={currentQuestion}
                  prefs={prefs}
                  customAnswers={customAnswers}
                  headingLevel="h1"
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
            ) : null}
          </>
        )}
      </div>

      {!needsInitialPrompt && !isPlanningLoading && !isReviewScreen ? (
        <footer className="relative z-20 mx-auto w-full max-w-2xl pt-4">
          <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
            {!currentQuestion?.required && !editingReviewQuestion ? (
              <button
                type="button"
                onClick={() => {
                  setStepError('')
                  setCurrentStep(clampedStep + 1)
                  window.scrollTo(0, 0)
                }}
                className="pressable min-h-11 text-xs font-medium text-muted hover:text-ocean sm:text-sm"
              >
                Lewati pertanyaan ini
              </button>
            ) : (
              <span className="text-xs text-muted">
                {editingReviewQuestion ? 'Perbarui pilihan lalu simpan' : '* Pertanyaan wajib'}
              </span>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-btn bg-action px-6 py-3 text-sm font-semibold text-canvas hover:bg-action-hover"
            >
              <span>
                {editingReviewQuestion
                  ? 'Simpan perubahan'
                  : clampedStep >= questions.length - 1
                    ? 'Lihat ringkasan'
                    : 'Lanjut'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </footer>
      ) : null}
    </div>
  )
}

function ReviewRow({ icon: Icon, label, value, onEdit, editLabel }) {
  return (
    <div className="flex items-center justify-between border-b border-line pb-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs text-muted">{label}</p>
          <p className="text-sm font-medium text-navy">{value}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
        aria-label={editLabel}
      >
        <Edit2 className="h-4 w-4" />
      </button>
    </div>
  )
}
