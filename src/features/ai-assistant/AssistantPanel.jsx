import { useEffect, useRef, useState } from 'react'
import { CornerDownRight, Sparkles } from 'lucide-react'
import Button from '../../components/ui/Button'
import Notice from '../../components/ui/Notice'
import { InlineError } from '../../components/ui/States'
import { appendStop, quickInstructions, removeStop } from '../../services/aiMock'
import { ai } from '../../services/ai'
import { tripService } from '../../services/tripService'
import { reviewAIProposal } from '../../services/aiItineraryAdapter'
import { recalcCosts } from '../../services/itineraryMock'
import { addDays } from '../../lib/format'
import { estimateLeg } from '../../data/routes'
import { destinationList } from '../../data/destinations'

export function useAssistant(itinerary, setItinerary, onSaved) {
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const [empty, setEmpty] = useState(false)
  const inFlight = useRef(false)
  const controller = useRef(null)
  const retryAt = useRef(0)
  useEffect(() => () => controller.current?.abort(), [])

  const ask = async (instruction) => {
    if (inFlight.current) return
    if (Date.now() < retryAt.current) {
      setError('Batas permintaan tercapai. Tunggu sebelum mengirim lagi.')
      return
    }
    if (!instruction.trim()) {
      setError('Tulis permintaan Anda terlebih dahulu.')
      return
    }
    setBusy(true)
    inFlight.current = true
    controller.current = new AbortController()
    setPending(null)
    setEmpty(false)
    setError('')
    try {
      const remote = await tripService.syncForAI(itinerary)
      const proposal = await ai.modifyItinerary({ tripId: remote.id, instruction }, { signal: controller.current.signal })
      if (controller.current.signal.aborted) return
      if (!proposal.changes.length) { setEmpty(true); return }
      const result = reviewAIProposal(itinerary, proposal, instruction)
      setPending({ ...result, proposal, instruction, remoteId: remote.id })
    } catch (cause) {
      retryAt.current = Date.now() + (cause.retryAfter || 0)
      if (!controller.current.signal.aborted) setError(cause.message || 'Usulan AI gagal dimuat. Coba kirim lagi.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const apply = async () => {
    if (!pending || inFlight.current) return
    let checked
    try { checked = reviewAIProposal(itinerary, pending.proposal, pending.instruction) } catch (cause) { setError(cause.message); setPending(null); return }
    const next = { ...checked.itinerary, remoteId: pending.remoteId }
    inFlight.current = true
    setBusy(true)
    try {
      await tripService.commitAIProposal(next, pending.proposal)
      setItinerary(next)
      // The conditional remote commit already succeeded; do not follow it with an unconditional upsert.
      onSaved?.(next, `Perubahan diterapkan: ${pending.changes.length} penyesuaian.`, { remote: false })
      setPending(null)
    } catch (cause) {
      setError(cause.message || 'Perubahan belum diterapkan. Coba lagi.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const discard = () => setPending(null)

  return { busy, pending, error, empty, setError, ask, apply, discard }
}

export default function AssistantPanel({ itinerary, onChange, assistant, onNotice }) {
  const [instruction, setInstruction] = useState('')
  const [addId, setAddId] = useState('')

  const available = destinationList.filter(
    (destination) => !itinerary.stops.some((stop) => stop.destinationId === destination.id),
  )

  return (
    <div className="space-y-5">
      <section className="rounded-panel border border-line bg-paper p-5 shadow-soft">
        <h2 className="flex items-center gap-2 font-sans text-[0.95rem] font-bold text-navy">
          <Sparkles aria-hidden="true" className="h-4 w-4 text-ocean" strokeWidth={2} />
          Ubah dengan bahasa sehari-hari
        </h2>
        <p className="mt-2 text-[0.84rem] leading-relaxed text-muted">
          Tulis permintaan seperti kepada perencana perjalanan. Perubahan selalu ditinjau dulu.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {quickInstructions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setInstruction(item.prompt)
                assistant.ask(item.prompt)
              }}
              disabled={assistant.busy}
              className="pressable min-h-[44px] rounded-btn border border-line bg-paper px-3 text-left text-[0.8rem] font-semibold text-body hover:border-ocean hover:bg-ice hover:text-navy disabled:opacity-60"
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault()
            assistant.ask(instruction)
          }}
        >
          <label htmlFor="instruksi" className="sr-only">
            Permintaan perubahan
          </label>
          <textarea
            id="instruksi"
            rows={3}
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            placeholder="Contoh: buat dua hari terakhir lebih santai dan tambah satu sesi kuliner"
            className="field resize-y"
          />
          <Button type="submit" variant="amber" className="mt-3 w-full" disabled={assistant.busy}>
            {assistant.busy ? 'Menghitung usulan...' : 'Usulkan perubahan'}
          </Button>
        </form>

        {assistant.error ? (
          <div className="mt-3">
            <InlineError>{assistant.error}</InlineError>
          </div>
        ) : null}

        {assistant.empty ? <p role="status" className="mt-3 text-sm text-body">Tidak ada perubahan aman yang diusulkan. Perjelas kegiatan yang ingin diubah lalu kirim lagi.</p> : null}

        {assistant.pending ? (
          <div
            className="mt-5 animate-menu-in rounded-card border border-sky bg-ice p-4"
            role="status"
          >
            <p className="text-[0.82rem] font-bold uppercase tracking-[0.08em] text-ocean">
              Usulan perubahan
            </p>
            <ul className="mt-3 space-y-2 text-[0.86rem] text-navy">
              {assistant.pending.changes.map((change, index) => (
                <li key={index} className="flex gap-2">
                  <CornerDownRight
                    aria-hidden="true"
                    className="mt-1 h-3.5 w-3.5 shrink-0 text-ocean"
                    strokeWidth={2}
                  />
                  <span>
                    <span className="font-semibold text-ocean">{change.target}:</span> {change.text}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-3">
              <Button variant="amber" size="sm" onClick={assistant.apply} disabled={assistant.busy} className="flex-1">
                Terapkan
              </Button>
              <Button variant="outline" size="sm" onClick={assistant.discard} disabled={assistant.busy} className="flex-1">
                Batalkan
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-5 border-t border-line pt-4">
          <Notice>Usulan AI memerlukan sesi Supabase yang aktif. Tinjau setiap perubahan sebelum menerapkan. Estimasi biaya dan waktu tempuh tetap bersifat perencanaan hingga pemesanan dilakukan.</Notice>
        </div>
      </section>

      <section className="rounded-panel border border-line bg-paper p-5 shadow-soft">
        <h2 className="font-sans text-[0.95rem] font-bold text-navy">Tambah destinasi ke rute</h2>
        <p className="mt-2 text-[0.84rem] leading-relaxed text-muted">
          Waktu tempuh dihitung dari destinasi terakhir di rute Anda.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="tambah-destinasi" className="sr-only">
            Pilih destinasi
          </label>
          <select
            id="tambah-destinasi"
            value={addId}
            onChange={(event) => setAddId(event.target.value)}
            className="field flex-1"
          >
            <option value="">Pilih destinasi</option>
            {available.map((destination) => (
              <option key={destination.id} value={destination.id}>
                {destination.name}, {destination.province}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            disabled={!addId}
            onClick={() => {
              const next = appendStop(itinerary, addId)
              onChange(next)
              setAddId('')
              onNotice?.('Destinasi ditambahkan ke rute.')
            }}
          >
            Tambahkan
          </Button>
        </div>
        {!available.length ? (
          <p className="mt-3 text-[0.82rem] text-muted">
            Semua destinasi di katalog sudah masuk ke rute ini.
          </p>
        ) : null}
      </section>

      <section className="rounded-panel border border-line bg-paper p-5 shadow-soft">
        <h2 className="font-sans text-[0.95rem] font-bold text-navy">Sunting urutan</h2>
        <p className="mt-2 text-[0.84rem] leading-relaxed text-muted">
          Geser satu destinasi ke atas atau ke bawah. Waktu tempuh dan biaya dihitung ulang otomatis.
        </p>
        <ol className="mt-4 space-y-2">
          {itinerary.stops.map((stop, index) => (
            <li
              key={stop.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2 text-[0.86rem]"
            >
              <span className="text-navy">
                <span className="font-display text-ocean">{index + 1}. </span>
                {stop.name}
              </span>
              <span className="flex gap-1">
                <button
                  type="button"
                  onClick={() => onChange(move(itinerary, index, -1))}
                  disabled={index === 0}
                  className="pressable inline-flex h-11 w-11 items-center justify-center rounded-control border border-line bg-paper text-[0.8rem] text-body hover:border-ocean hover:text-ocean disabled:opacity-30"
                  aria-label={`Naikkan ${stop.name}`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(move(itinerary, index, 1))}
                  disabled={index === itinerary.stops.length - 1}
                  className="pressable inline-flex h-11 w-11 items-center justify-center rounded-control border border-line bg-paper text-[0.8rem] text-body hover:border-ocean hover:text-ocean disabled:opacity-30"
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
                  className="pressable inline-flex h-11 items-center rounded-control border border-line bg-paper px-2 text-[0.76rem] font-semibold text-body hover:border-ocean hover:bg-ice disabled:opacity-30"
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
    const travelIn = previous
      ? { ...estimateLeg(previous.destinationId, stop.destinationId) }
      : stop.travelIn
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
