import { useState } from 'react'
import { CornerDownRight, Sparkles } from 'lucide-react'
import Notice from '../../components/ui/Notice'
import { InlineError } from '../../components/ui/States'
import { appendCustomStop, appendStop, quickInstructions, removeStop } from '../../services/aiMock'
import { recalcCosts } from '../../services/itineraryMock'
import { addDays } from '../../lib/format'
import { estimateLeg } from '../../data/routes'
import { destinationList } from '../../data/destinations'

export default function AssistantPanel({ itinerary, onChange, assistant, onNotice }) {
  const [instruction, setInstruction] = useState('')
  const [addId, setAddId] = useState('')
  const [customCity, setCustomCity] = useState('')

  const available = destinationList.filter(
    (destination) => !itinerary.stops.some((stop) => stop.destinationId === destination.id),
  )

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
          Minta AI mengganti aktivitas, menghemat biaya, atau menambah tempat makan.
        </p>

        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {quickInstructions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setInstruction(item.prompt)
                assistant.ask(item.prompt)
              }}
              disabled={assistant.busy}
              className="chip text-left"
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            assistant.ask(instruction)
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
              placeholder="Ganti aktivitas sore jadi kafe..."
              className="textarea min-h-[54px] resize-y py-2 text-xs"
            />
          </div>
          <button type="submit" className="btn btn-ebony btn-sm w-full" disabled={assistant.busy}>
            {assistant.busy ? 'Menghitung usulan...' : 'Usulkan perubahan'}
          </button>
        </form>

        {assistant.error ? (
          <div className="mt-2.5">
            <InlineError>{assistant.error}</InlineError>
          </div>
        ) : null}

        {assistant.empty ? (
          <p role="status" className="mt-2.5 text-xs text-coffee">
            Tidak ada perubahan aman yang diusulkan. Perjelas kegiatan yang ingin diubah lalu kirim lagi.
          </p>
        ) : null}

        {assistant.pending ? (
          <div className="card mt-3 animate-menu-in border-ebony p-3.5" role="status">
            <p className="text-xs font-bold uppercase tracking-wider text-ebony">Usulan perubahan</p>
            <ul className="mt-2 space-y-1.5 text-xs text-cafe-noir">
              {assistant.pending.changes.map((change, index) => (
                <li key={index} className="flex gap-2">
                  <CornerDownRight
                    aria-hidden="true"
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ebony"
                    strokeWidth={2}
                  />
                  <span>
                    <strong className="text-ebony">{change.target}:</strong> {change.text}
                  </span>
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
                Terapkan
              </button>
              <button
                type="button"
                onClick={assistant.discard}
                disabled={assistant.busy}
                className="btn btn-outline btn-sm flex-1"
              >
                Batalkan
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-3">
          <Notice>
            Usulan AI memerlukan sesi Supabase yang aktif. Tinjau sebelum menerapkan.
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
    const length = stop.endDay - stop.startDay + 1
    const startDay = cursor + 1
    cursor += length
    const previous = index > 0 ? itinerary.stops[index - 1] : null
    const travelIn = previous ? { ...estimateLeg(previous.destinationId, stop.destinationId) } : stop.travelIn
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
