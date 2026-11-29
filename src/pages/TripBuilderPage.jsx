import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import DepthCard from '../components/ui/DepthCard'
import Notice from '../components/ui/Notice'
import ConversationalPlanningChat from '../components/planning/ConversationalPlanningChat'
import InitialPromptGate from '../components/planning/InitialPromptGate'
import PlanningLoadingAnimation from '../components/planning/PlanningLoadingAnimation'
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
    isProcessingReply,
    aiError,
    aiQuestionBundle,
    messages,
    criteriaStatus,
    customAnswerLabels,
    submitPrompt,
    sendChatReply,
    retry,
  } = useAdaptivePlanning({
    initialPrompt: promptParam,
    destinationId: presetDestination,
    storageType: 'session',
    storageKey: BUILDER_SESSION_KEY,
    freshPlan,
    onSyncDraft: (draft) => tripService.writeDraft(draft),
  })

  const [isEditingPrompt, setIsEditingPrompt] = useState(false)
  const [buildingTimeline, setBuildingTimeline] = useState(false)
  const [timelineStage, setTimelineStage] = useState('recommending')
  const [buildError, setBuildError] = useState('')
  const planControllerRef = useRef(null)

  useEffect(() => () => planControllerRef.current?.abort(), [])

  const needsInitialPrompt = !activePrompt || isEditingPrompt
  const isPlanningLoading = !needsInitialPrompt && (status === 'loading' || buildingTimeline)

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
    setBuildError('')
    submitPrompt(text)
    if (freshPlan) {
      navigate(location.pathname + location.search, { replace: true, state: {} })
    }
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

    if (!criteriaStatus.isComplete) {
      const missingLabels = criteriaStatus.criteria
        .filter((c) => !c.done)
        .map((c) => c.label)
        .join(', ')
      setBuildError(`Lengkapi dulu lewat chat ya: ${missingLabels}.`)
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
        {/* LEFT CARD: Conversational Chat Builder */}
        <DepthCard className="flex min-h-[460px] flex-col justify-between gap-4">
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
              <PlanningExtractionStatus status={extractionStatusProp} error={aiError} retry={retry} />
              <ConversationalPlanningChat
                messages={messages}
                criteriaStatus={criteriaStatus}
                isProcessingReply={isProcessingReply}
                buildingTimeline={buildingTimeline}
                buildError={buildError}
                onSendReply={(text) => {
                  setBuildError('')
                  sendChatReply(text)
                }}
                onEditPrompt={() => setIsEditingPrompt(true)}
                onComplete={finishAndNavigate}
                onOpenRecommendations={openManualRecommendations}
              />
            </>
          )}
        </DepthCard>

        {/* RIGHT CARD: Live Parameter Summary */}
        <DepthCard variant="cream" reveal="soft" className="flex flex-col justify-between gap-5">
          <div>
            <span className="badge">Ringkasan Langsung</span>
            <h2 className="my-3 text-xl font-semibold text-cafe-noir">Parameter Perjalanan</h2>

            {!activePrompt ? (
              <p className="muted">
                Isi prompt awal terlebih dahulu. AI akan mengobrol santai dan melengkapi parameter perjalanan secara otomatis.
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
                    <span className="ml-1.5 text-xs text-coffee">
                      {prefs.budget?.basis === 'unknown'
                        ? '(belum jelas total / per org)'
                        : `(${budgetPerPersonNote} / org)`}
                    </span>
                  ) : null}
                </div>
                <div className="card px-3.5 py-3">
                  <strong>Durasi &amp; Peserta:</strong>{' '}
                  {prefs.duration?.status === 'known' ? `${standardSummary.days} hari` : 'Belum ditentukan'} ·{' '}
                  {prefs.travellers?.status === 'known' ? `${standardSummary.travellers} Orang` : 'Belum ditentukan'}
                </div>
                <div className="card px-3.5 py-3">
                  <strong>Transportasi:</strong>{' '}
                  {prefs.transport?.status === 'known'
                    ? transportModes.find((item) => item.id === standardSummary.transport)?.label ?? '-'
                    : 'Belum dipilih'}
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
                disabled={!activePrompt || buildingTimeline || isProcessingReply}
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
