import { useEffect, useId, useRef, useState } from 'react'
import { ArrowRight, Check, Edit2, Send, Sparkles } from 'lucide-react'
import { InlineError } from '../ui/States'

export default function ConversationalPlanningChat({
  messages = [],
  criteriaStatus,
  isProcessingReply = false,
  buildingTimeline = false,
  buildError = '',
  onSendReply,
  onEditPrompt,
  onComplete,
  onOpenRecommendations,
  showBackToReview = false,
  onShowReview,
}) {
  const [replyText, setReplyText] = useState('')
  const [inputError, setInputError] = useState('')
  const chatScrollRef = useRef(null)
  const textareaRef = useRef(null)
  const inputId = useId()

  useEffect(() => {
    const el = chatScrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages.length, isProcessingReply, criteriaStatus?.isComplete])

  const lastAssistantIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'assistant') return i
    }
    return -1
  })()

  const handleSubmit = (event) => {
    event.preventDefault()
    if (isProcessingReply || buildingTimeline) return
    const trimmed = replyText.trim()
    if (!trimmed) {
      setInputError('Tulis jawabanmu dulu ya sebelum dikirim.')
      textareaRef.current?.focus()
      return
    }
    setInputError('')
    setReplyText('')
    onSendReply?.(trimmed)
  }

  const handleQuickReply = (option) => {
    if (isProcessingReply || buildingTimeline) return
    const textToSend = option?.replyText || option?.label || option?.value
    if (!textToSend) return
    setInputError('')
    setReplyText('')
    onSendReply?.(textToSend)
  }

  const criteriaList = criteriaStatus?.criteria || []
  const completedCount = criteriaStatus?.completedCount || 0
  const totalRequired = criteriaStatus?.totalRequired || 7
  const isComplete = Boolean(criteriaStatus?.isComplete)

  return (
    <div className="flex flex-1 flex-col gap-2.5 sm:gap-3.5">
      {/* Header & Criteria Checklist */}
      <div className="card-cream p-3 sm:p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="badge text-[11px]">
              <Sparkles aria-hidden="true" className="h-3 w-3" />
              <span>Chat Adaptif · {completedCount}/{totalRequired} data lengkap</span>
            </span>
          </div>
          {onEditPrompt ? (
            <button
              type="button"
              onClick={onEditPrompt}
              disabled={isProcessingReply || buildingTimeline}
              className="btn btn-outline btn-sm"
            >
              <Edit2 aria-hidden="true" className="h-3 w-3" />
              <span>Ubah cerita awal</span>
            </button>
          ) : null}
        </div>

        {criteriaList.length > 0 ? (
          <ul
            aria-label="Kriteria data rencana perjalanan"
            className="mt-2.5 flex flex-wrap gap-1.5 border-t border-grullo/30 pt-2.5"
          >
            {criteriaList.map((item) => (
              <li
                key={item.id}
                title={`${item.label}: ${item.valueText}`}
                className={`inline-flex items-center gap-1 rounded-pill border px-2.5 py-1 text-[11px] font-medium ${
                  item.done
                    ? 'border-ebony/35 bg-[#EEF3EA] text-ebony-dark'
                    : 'border-grullo/45 bg-white text-coffee'
                }`}
              >
                {item.done ? <Check aria-hidden="true" className="h-3 w-3 text-ebony" /> : null}
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Chat Conversation Thread */}
      <div
        ref={chatScrollRef}
        role="log"
        aria-live="polite"
        aria-label="Percakapan perencanaan perjalanan"
        className="max-h-[280px] min-h-[190px] flex-1 space-y-2.5 overflow-y-auto rounded-[20px] border border-grullo/40 bg-[#FDFCF7] p-3 sm:max-h-[420px] sm:min-h-[260px] sm:p-4"
      >
        {messages.map((msg, idx) => {
          const isLatestAi = idx === lastAssistantIndex
          const showQuickReplies =
            isLatestAi &&
            !isProcessingReply &&
            !isComplete &&
            Array.isArray(msg.quickReplies) &&
            msg.quickReplies.length > 0

          return (
            <div key={msg.id || idx} className="space-y-2">
              <div
                className={`chat-bubble mb-1 ${
                  msg.role === 'user' ? 'chat-user' : 'chat-ai'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <>
                    <p className="leading-relaxed">
                      <strong className="text-ebony">Asisten NusaTrip:</strong> {msg.text}
                    </p>
                    {Array.isArray(msg.highlights) && msg.highlights.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.highlights.map((highlight) => (
                          <span key={highlight} className="chip py-1 text-[11px]">
                            {highlight}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="leading-relaxed">{msg.text}</p>
                )}
              </div>

              {showQuickReplies ? (
                <div className="pl-1">
                  <p className="mb-1.5 text-[11px] font-semibold text-coffee">
                    Balas cepat (atau ketik langsung di bawah):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.quickReplies.map((opt) => (
                      <button
                        key={`${opt.value}-${opt.label}`}
                        type="button"
                        onClick={() => handleQuickReply(opt)}
                        className="chip text-left text-[12px]"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}

        {isProcessingReply ? (
          <div role="status" className="chat-bubble chat-ai text-xs text-coffee">
            <strong className="text-ebony">Asisten NusaTrip:</strong> Sebentar ya, lagi baca jawabanmu...
          </div>
        ) : null}
      </div>

      {/* Completion Action Banner inside chat once all criteria are filled */}
      {isComplete ? (
        <div className="card-cream space-y-3 border-ebony/50 p-4 animate-rise">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="badge">
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Semua data siap
            </span>
            <span className="text-xs text-coffee">Masih bisa chat di bawah kalau mau ubah detail</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onComplete ? (
              <button
                type="button"
                onClick={onComplete}
                disabled={buildingTimeline || isProcessingReply}
                className="btn btn-dark flex-1 sm:flex-none"
              >
                <span>Susun timeline lengkap</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            ) : null}
            {showBackToReview && onShowReview ? (
              <button
                type="button"
                onClick={onShowReview}
                disabled={buildingTimeline || isProcessingReply}
                className="btn btn-outline btn-sm"
              >
                Lihat ringkasan detail
              </button>
            ) : onOpenRecommendations ? (
              <button
                type="button"
                onClick={onOpenRecommendations}
                disabled={buildingTimeline || isProcessingReply}
                className="btn btn-outline btn-sm"
              >
                Lihat rekomendasi destinasi
              </button>
            ) : null}
          </div>
          {buildError ? <InlineError>{buildError}</InlineError> : null}
        </div>
      ) : buildError ? (
        <InlineError>{buildError}</InlineError>
      ) : null}

      {/* Chat Composer Input */}
      <form onSubmit={handleSubmit} noValidate className="space-y-2 border-t border-grullo/35 pt-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor={inputId} className="sr-only">
              Balas pesan asisten AI
            </label>
            <textarea
              ref={textareaRef}
              id={inputId}
              rows={2}
              maxLength={1200}
              value={replyText}
              aria-invalid={inputError ? 'true' : undefined}
              onChange={(event) => {
                setReplyText(event.target.value)
                if (inputError && event.target.value.trim()) setInputError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  handleSubmit(event)
                }
              }}
              placeholder={
                isComplete
                  ? 'Mau ubah sesuatu? Ketik di sini (mis: ganti jadi 5 hari dong)...'
                  : 'Balas pakai bahasamu sendiri... (mis: dari Bandung berempat, budget 6jt total, naik kereta)'
              }
              className={`textarea min-h-[54px] resize-y py-2.5 text-sm ${inputError ? 'field-error' : ''}`}
            />
          </div>
          <button
            type="submit"
            disabled={isProcessingReply || buildingTimeline}
            className="btn btn-ebony shrink-0 sm:min-h-[54px]"
          >
            <Send aria-hidden="true" className="h-4 w-4" />
            <span>{isProcessingReply ? 'Memproses...' : 'Kirim'}</span>
          </button>
        </div>

        {inputError ? <InlineError>{inputError}</InlineError> : null}
      </form>
    </div>
  )
}
