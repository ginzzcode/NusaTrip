import { useEffect, useRef, useState } from 'react'
import { Check, CornerDownRight, Send, Sparkles, X } from 'lucide-react'
import Notice from '../../components/ui/Notice'
import { InlineError } from '../../components/ui/States'
import { appendCustomStop, appendStop, quickInstructions, removeStop } from '../../services/aiMock'
import { recalcCosts } from '../../services/itineraryMock'
import { addDays } from '../../lib/format'
import { estimateLeg } from '../../data/routes'
import { destinationList } from '../../data/destinations'

const BADGE_STYLE = {
  add: 'bg-[#EEF3EA] text-ebony border-ebony/35',
  remove: 'bg-[#FAEDEA] text-danger border-danger/30',
  update: 'bg-[#FAF9EC] text-cafe-noir border-grullo/50',
  trip: 'bg-ebony/10 text-ebony-dark border-ebony/25',
}

export default function AssistantPanel({ itinerary, onChange, assistant, onNotice }) {
  const [instruction, setInstruction] = useState('')
  const [addId, setAddId] = useState('')
  const [customCity, setCustomCity] = useState('')
  const chatScrollRef = useRef(null)

  const messages = assistant.messages || []
  const suggestedReplies = assistant.suggestedReplies || []

  useEffect(() => {
    const el = chatScrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages.length, assistant.busy, assistant.pending])

  const available = destinationList.filter(
    (destination) => !itinerary.stops.some((stop) => stop.destinationId === destination.id),
  )

  const submitMessage = (textToSend) => {
    if (assistant.busy) return
    const clean = String(textToSend || '').trim()
    if (!clean) {
      if (assistant.canRetryLast) {
        assistant.retryLast?.()
        return
      }
      assistant.ask('')
      return
    }
    setInstruction('')
    assistant.ask(clean)
  }

  return (
    <div className="space-y-4">
      <section data-ai-component="ItineraryAIEditor">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-cafe-noir">
            <Sparkles aria-hidden="true" className="h-4 w-4 text-ebony" strokeWidth={2} />
            <span>Edit Itinerary via Asisten AI</span>
          </h2>
          <span className="text-[11px] font-medium text-coffee">Ditinjau dulu sebelum diterapkan</span>
        </div>

        <p className="muted mt-1 mb-2.5 text-xs">
          Ngobrol santai aja buat ganti aktivitas, hemat biaya, tambah kuliner, atau ubah hari.
        </p>

        {/* Quick instruction chips */}
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {quickInstructions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => submitMessage(item.prompt)}
              disabled={assistant.busy}
              className="chip text-left"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Conversational Chat Feed */}
        <div
          ref={chatScrollRef}
          aria-label="Percakapan dengan Asisten AI"
          className="mb-2.5 max-h-[210px] space-y-2 overflow-y-auto rounded-[16px] border border-grullo/40 bg-white/80 p-2.5 sm:max-h-[300px] sm:p-3"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-bubble mb-1.5 px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user' ? 'chat-user max-w-[85%]' : 'chat-ai max-w-[94%]'
              }`}
            >
              {msg.role === 'assistant' ? (
                <p>
                  <strong className="text-ebony">Asisten:</strong> {msg.text}
                </p>
              ) : (
                <p>{msg.text}</p>
              )}
            </div>
          ))}

          {assistant.busy ? (
            <div role="status" className="chat-bubble chat-ai max-w-[85%] px-3.5 py-2.5 text-xs text-coffee">
              Asisten lagi cek jadwal dan nyiapin usulan buat kamu...
            </div>
          ) : null}

          {!assistant.busy && suggestedReplies.length > 0 && !assistant.pending ? (
            <div className="pt-1">
              <p className="mb-1.5 text-[11px] font-semibold text-coffee">Pilih cepat atau ketik balasanmu sendiri:</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestedReplies.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => submitMessage(reply)}
                    className="chip py-1 text-left text-[11px]"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {assistant.pending ? (
            <div className="card mt-2 animate-menu-in border-ebony bg-[#FAF9EC] p-3.5" role="status">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-ebony">Usulan perubahan</p>
                <span className="badge text-[10.5px]">{assistant.pending.changes.length} penyesuaian</span>
              </div>

              <ul className="mt-2.5 space-y-2 text-xs text-cafe-noir">
                {assistant.pending.changes.map((change, index) => (
                  <li
                    key={`${change.target}-${index}`}
                    className="rounded-[12px] border border-grullo/35 bg-white p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5 font-bold text-cafe-noir">
                        <CornerDownRight
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 text-ebony"
                          strokeWidth={2}
                        />
                        <span>{change.target}</span>
                      </span>
                      {change.actionLabel ? (
                        <span
                          className={`rounded-pill border px-2 py-0.5 text-[10px] font-semibold ${
                            BADGE_STYLE[change.action] || BADGE_STYLE.update
                          }`}
                        >
                          {change.actionLabel}
                        </span>
                      ) : null}
                    </div>
                    {(change.before || change.after) ? (
                      <div className="mt-1 space-y-0.5 pl-5 text-[11px] text-coffee">
                        {change.before && change.action !== 'add' ? (
                          <p className="line-through opacity-75">Sebelum: {change.before}</p>
                        ) : null}
                        {change.after ? (
                          <p className="font-medium text-ebony-dark">Sesudah: {change.after}</p>
                        ) : null}
                      </div>
                    ) : null}
                    <p className="mt-1 pl-5 text-[11.5px] text-coffee">{change.text}</p>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={assistant.apply}
                  disabled={assistant.busy}
                  className="btn btn-ebony btn-sm flex-1"
                >
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Terapkan</span>
                </button>
                <button
                  type="button"
                  onClick={assistant.discard}
                  disabled={assistant.busy}
                  className="btn btn-outline btn-sm flex-1"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Batalkan</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Chat Input Composer */}
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            submitMessage(instruction)
          }}
        >
          <div>
            <label htmlFor="instruksi" className="sr-only">
              Permintaan perubahan
            </label>
            <textarea
              id="instruksi"
              rows={2}
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  submitMessage(instruction)
                }
              }}
              placeholder="Contoh: Ganti aktivitas sore hari 1 jadi kafe santai..."
              className="textarea min-h-[54px] resize-y py-2 text-xs"
            />
          </div>
          <button type="submit" className="btn btn-ebony btn-sm w-full" disabled={assistant.busy}>
            <Send aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{assistant.busy ? 'Menghitung usulan...' : 'Usulkan perubahan'}</span>
          </button>
        </form>

        {assistant.error ? (
          <div className="mt-2.5 space-y-1.5">
            <InlineError>{assistant.error}</InlineError>
            {assistant.canRetryLast && !assistant.error.includes('Supabase') ? (
              <button
                type="button"
                onClick={() => assistant.retryLast?.()}
                disabled={assistant.busy}
                className="btn btn-outline btn-sm"
              >
                Coba kirim ulang
              </button>
            ) : null}
            {assistant.error.includes('Supabase') ? (
              <p className="text-[11.5px] text-coffee">
                Fitur edit AI aktif jika kamu masuk dengan akun email atau Google.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3">
          <Notice>
            Usulan AI memerlukan sesi Supabase yang aktif. Tinjau perubahan sebelum klik Terapkan.
          </Notice>
        </div>
      </section>

      <section className="border-t border-grullo/35 pt-3.5">
        <h2 className="text-sm font-bold text-cafe-noir">Tambah destinasi ke rute</h2>
        <p className="muted mt-0.5 text-xs">Waktu tempuh dihitung dari destinasi terakhir di rute.</p>

        <div className="mt-2.5 flex flex-col gap-2">
          <label htmlFor="tambah-destinasi" className="sr-only">
            Pilih destinasi
          </label>
          <select
            id="tambah-destinasi"
            value={addId}
            onChange={(event) => setAddId(event.target.value)}
            className="select min-h-[40px] py-1.5 text-xs"
          >
            <option value="">Pilih destinasi katalog</option>
            {available.map((destination) => (
              <option key={destination.id} value={destination.id}>
                {destination.name}, {destination.province}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!addId}
            onClick={() => {
              const next = appendStop(itinerary, addId)
              onChange(next)
              setAddId('')
              onNotice?.('Destinasi ditambahkan ke rute.')
            }}
            className="btn btn-outline btn-sm w-full"
          >
            Tambahkan ke rute
          </button>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!customCity.trim()) return
            const next = appendCustomStop(itinerary, customCity)
            onChange(next)
            setCustomCity('')
            onNotice?.(`Destinasi ${customCity.trim()} ditambahkan ke rute.`)
          }}
          className="mt-2.5 flex flex-col gap-2 border-t border-grullo/30 pt-2.5"
        >
          <label htmlFor="tambah-kota-custom" className="sr-only">
            Tulis kota tujuan lainnya
          </label>
          <input
            id="tambah-kota-custom"
            type="text"
            value={customCity}
            onChange={(event) => setCustomCity(event.target.value)}
            placeholder="Kota tujuan lain (mis: Bandung)"
            className="input min-h-[38px] py-1.5 text-xs"
          />
          <button type="submit" disabled={!customCity.trim()} className="btn btn-outline btn-sm w-full">
            Tambah kota
          </button>
        </form>
      </section>

      <section className="border-t border-grullo/35 pt-3.5">
        <h2 className="text-sm font-bold text-cafe-noir">Sunting urutan destinasi</h2>
        <p className="muted mt-0.5 text-xs">Geser posisi destinasi; waktu &amp; biaya dihitung otomatis.</p>

        <ol className="mt-2.5 max-h-[160px] space-y-1.5 overflow-y-auto pr-1">
          {itinerary.stops.map((stop, index) => (
            <li
              key={stop.id}
              className="flex items-center justify-between gap-2 rounded-[12px] border border-grullo/40 bg-white px-2.5 py-2 text-xs"
            >
              <span className="min-w-0 truncate font-medium text-cafe-noir" title={stop.name}>
                <strong className="text-ebony">{index + 1}.</strong> {stop.name}
              </span>
              <span className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => onChange(move(itinerary, index, -1))}
                  disabled={index === 0}
                  className="btn btn-outline btn-sm min-h-[30px] px-2 py-0.5"
                  aria-label={`Naikkan ${stop.name}`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(move(itinerary, index, 1))}
                  disabled={index === itinerary.stops.length - 1}
                  className="btn btn-outline btn-sm min-h-[30px] px-2 py-0.5"
                  aria-label={`Turunkan ${stop.name}`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange(removeStop(itinerary, stop.id))
                    onNotice?.('Destinasi dihapus dari rute.')
                  }}
                  disabled={itinerary.stops.length <= 1}
                  className="btn btn-outline btn-sm min-h-[30px] px-2.5 py-0.5 text-danger"
                  aria-label={`Hapus ${stop.name}`}
                >
                  Hapus
                </button>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function move(itinerary, index, direction) {
  const target = index + direction
  if (target < 0 || target >= itinerary.stops.length) return itinerary
  const next = structuredClone(itinerary)
  const [item] = next.stops.splice(index, 1)
  next.stops.splice(target, 0, item)
  return renumber(next)
}

function renumber(itinerary) {
  let cursor = 0
  itinerary.stops = itinerary.stops.map((stop, index) => {
    const length = Math.max(1, (stop.endDay || 1) - (stop.startDay || 1) + 1)
    const startDay = cursor + 1
    cursor += length
    const previous = index > 0 ? itinerary.stops[index - 1] : null
    const travelIn = previous
      ? { ...estimateLeg(previous.destinationId, stop.destinationId) }
      : {
          hours: 2.5,
          mode: `Dari ${itinerary.prefs?.origin || 'titik awal'}, ${itinerary.prefs?.transport || 'pesawat'}`,
        }
    return {
      ...stop,
      startDay,
      endDay: cursor,
      date: itinerary.startDate ? addDays(itinerary.startDate, startDay - 1) : stop.date,
      travelIn,
    }
  })
  itinerary.costs = recalcCosts(itinerary)
  return itinerary
}
