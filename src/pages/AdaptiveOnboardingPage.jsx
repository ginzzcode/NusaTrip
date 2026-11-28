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
import DepthCard from '../components/ui/DepthCard'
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
import { validatePlanningQuestion } from '../lib/planningValidation'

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
    const message = validatePlanningQuestion(currentQuestion, prefs, customAnswers)
    setStepError(message)
    return !message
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
  const stepText = needsInitialPrompt
    ? 'Prompt Awal Wajib'
    : isPlanningLoading
      ? 'Menyusun Rencana'
      : editingReviewQuestion
        ? 'Sunting Jawaban'
        : isReviewScreen
          ? `Tinjauan Akhir (${totalSteps} dari ${totalSteps})`
          : `Langkah ${clampedStep + 1} dari ${totalSteps}`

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

  const standardSummary = buildStandardPrefs()
  const customAnswerItems = Object.values(customAnswerLabels).filter((item) => item?.answer?.trim())

  return (
    <section
      className="page-view active"
      data-route="/onboarding"
      data-access="protected"
      data-page-name="OnboardingPage"
    >
      <div className="section-header">
        <div>
          <span className="badge">Protected · {stepText}</span>
          <h1 className="section-title mt-2">
            Preferensi Liburan <span>Adaptif AI</span>
          </h1>
        </div>
        <Link to="/rencana" className="btn btn-outline btn-sm">
          Lewati ke Trip Builder
        </Link>
      </div>

      {/* Progress Bar */}
      <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-grullo/30">
        <div
          className="h-full rounded-full bg-ebony transition-[width] duration-300 ease-natural"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="grid-2 items-start">
        {/* LEFT CARD: Interactive Adaptive Flow */}
        <DepthCard className="flex flex-col gap-4">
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
              <div className="card-cream min-w-0 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0 text-ebony" />
                    <span className="truncate font-medium text-cafe-noir">
                      Rencana awal: <em className="not-italic font-semibold">&ldquo;{activePrompt}&rdquo;</em>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="badge text-[11px]">Adaptif</span>
                    <button
                      type="button"
                      onClick={() => setIsEditingPrompt(true)}
                      className="btn btn-outline btn-sm"
                    >
                      <Edit2 aria-hidden="true" className="h-3 w-3" />
                      <span>Ubah cerita</span>
                    </button>
                  </div>
                </div>
                {aiQuestionBundle?.promptSummary ? (
                  <p className="mt-2 border-t border-grullo/35 pt-2 text-xs text-coffee">
                    {aiQuestionBundle.promptSummary}
                  </p>
                ) : null}
                {aiQuestionBundle?.detectedHighlights?.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {aiQuestionBundle.detectedHighlights.map((item) => (
                      <span key={item} className="chip py-1 text-[11px]">
                        {item}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <PlanningExtractionStatus status={extractionStatusProp} error={aiError} retry={retry} />

              {isReviewScreen ? (
                <div className="space-y-4 animate-rise">
                  <div>
                    <span className="badge">Siap untuk petualangan</span>
                    <h2 className="mt-2 text-2xl font-bold text-cafe-noir">Periksa rencana perjalananmu</h2>
                    <p className="muted mt-1">
                      Pastikan seluruh preferensi sudah sesuai, atau klik tombol ubah di tiap baris sebelum menyusun timeline.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <ReviewEditRow
                      icon={Compass}
                      label="Destinasi Pilihan"
                      value={destinationLabel}
                      onEdit={() => handleEditFromReview('destination')}
                      editLabel="Ubah destinasi"
                    />
                    <ReviewEditRow
                      icon={MapPin}
                      label="Kota Keberangkatan"
                      value={prefs.origin?.value?.trim() || 'Belum dipilih'}
                      onEdit={() => handleEditFromReview('origin')}
                      editLabel="Ubah kota keberangkatan"
                    />
                    <ReviewEditRow
                      icon={Calendar}
                      label="Durasi Perjalanan"
                      value={`${prefs.duration?.value || 3} Hari`}
                      onEdit={() => handleEditFromReview('duration')}
                      editLabel="Ubah durasi"
                    />
                    <ReviewEditRow
                      icon={Wallet}
                      label="Estimasi Anggaran"
                      value={
                        prefs.budget?.value
                          ? `${formatRupiah(prefs.budget.value)} (${
                              prefs.budget.basis === 'per_person'
                                ? `per orang · total ${formatRupiah(standardSummary.budget)}`
                                : prefs.budget.basis === 'unknown'
                                  ? 'pilih basis'
                                  : 'total'
                            })`
                          : 'Belum ditentukan'
                      }
                      onEdit={() => handleEditFromReview('budget')}
                      editLabel="Ubah anggaran"
                    />
                    <ReviewEditRow
                      icon={Users}
                      label="Rekan & Jumlah Peserta"
                      value={`${prefs.travellers?.value || 1} orang${prefs.travelGroup?.value ? ` (${prefs.travelGroup.value})` : ''}`}
                      onEdit={() => handleEditFromReview('companions')}
                      editLabel="Ubah peserta"
                    />
                    <ReviewEditRow
                      icon={Car}
                      label="Moda Transportasi"
                      value={
                        transportModes.find((mode) => mode.id === prefs.transport?.value)?.label || 'Belum dipilih'
                      }
                      onEdit={() => handleEditFromReview('transport')}
                      editLabel="Ubah transportasi"
                    />
                    <ReviewEditRow
                      icon={Heart}
                      label="Minat Wisata"
                      value={
                        prefs.interests?.value?.length
                          ? prefs.interests.value
                              .map((tag) => interestOptions.find((o) => o.id === tag)?.label || tag)
                              .join(', ')
                          : 'Pantai & Alam'
                      }
                      onEdit={() => handleEditFromReview('interests')}
                      editLabel="Ubah minat"
                    />
                  </div>

                  {customAnswerItems.length > 0 ? (
                    <div className="card-cream p-3.5">
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-coffee">
                        Preferensi Tambahan dari Ceritamu
                      </p>
                      <ul className="space-y-1 text-xs text-coffee">
                        {customAnswerItems.map((item) => (
                          <li key={item.question}>
                            <span>{item.question}:</span>{' '}
                            <strong className="text-cafe-noir">{item.answer}</strong>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-grullo/35 pt-4">
                    <button type="button" onClick={handleBack} className="btn btn-outline btn-sm">
                      <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>Kembali</span>
                    </button>
                    <button type="button" onClick={handleFinalSubmit} className="btn btn-dark">
                      <span>Susun timeline lengkap</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                  {buildError ? <InlineError>{buildError}</InlineError> : null}
                </div>
              ) : currentQuestion ? (
                <div>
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
                    <button type="button" onClick={handleBack} className="btn btn-outline btn-sm">
                      <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>Kembali</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {!currentQuestion.required && !editingReviewQuestion ? (
                        <button
                          type="button"
                          onClick={() => {
                            setStepError('')
                            setCurrentStep(clampedStep + 1)
                            window.scrollTo(0, 0)
                          }}
                          className="btn btn-outline btn-sm"
                        >
                          Lewati pertanyaan ini
                        </button>
                      ) : null}
                      <button type="button" onClick={handleNext} className="btn btn-ebony">
                        <span>
                          {editingReviewQuestion
                            ? 'Simpan perubahan'
                            : clampedStep >= questions.length - 1
                              ? 'Lihat ringkasan'
                              : 'Lanjut'}
                        </span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </DepthCard>

        {/* RIGHT CARD: Cream Summary Card matching Reference HTML */}
        <DepthCard variant="cream" reveal="soft" className="flex flex-col justify-between gap-6">
          <div>
            <span className="badge">Tinjauan Preferensi</span>
            <h2 className="my-3 text-xl font-semibold text-cafe-noir">
              Ringkasan Sebelum Membuat Itinerary
            </h2>
            <ul className="space-y-2.5 text-sm text-cafe-noir">
              <li>
                <strong>Asal → Tujuan:</strong>{' '}
                {prefs.origin?.value?.trim() || 'Belum dipilih'} → {destinationLabel}
              </li>
              <li>
                <strong>Durasi:</strong> {standardSummary.days} Hari
              </li>
              <li>
                <strong>Anggaran:</strong>{' '}
                {standardSummary.budgetSpecified
                  ? `${formatRupiah(standardSummary.budget)} (${standardSummary.travellers} Orang)`
                  : 'Belum ditentukan'}
              </li>
              <li>
                <strong>Transportasi:</strong>{' '}
                {transportModes.find((m) => m.id === standardSummary.transport)?.label || 'Belum dipilih'}
              </li>
              <li>
                <strong>Minat:</strong>{' '}
                {prefs.interests?.value?.length
                  ? prefs.interests.value
                      .map((id) => interestOptions.find((item) => item.id === id)?.label ?? id)
                      .join(', ')
                  : 'Belum dipilih'}
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={openManualRecommendations}
              disabled={!activePrompt}
              className="btn btn-ebony flex-1"
            >
              Lihat Rekomendasi AI →
            </button>
            <button
              type="button"
              onClick={handleFinalSubmit}
              disabled={!activePrompt || buildingTimeline}
              className="btn btn-dark flex-1"
            >
              Langsung Itinerary
            </button>
          </div>
        </DepthCard>
      </div>
    </section>
  )
}

function ReviewEditRow({ icon: Icon, label, value, onEdit, editLabel }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[14px] border border-grullo/40 bg-[#FAF9EC] px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-white text-ebony shadow-hair">
          <Icon aria-hidden="true" className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-coffee">{label}</p>
          <p className="truncate text-sm font-semibold text-cafe-noir">{value}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="btn btn-outline btn-sm shrink-0"
        aria-label={editLabel}
      >
        <Edit2 aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
