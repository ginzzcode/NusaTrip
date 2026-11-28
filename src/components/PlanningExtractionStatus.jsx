import Button from './ui/Button'
import { InlineError } from './ui/States'

export default function PlanningExtractionStatus({ status, error, retry }) {
  if (status === 'idle') return null
  return (
    <div className="my-3 text-sm text-coffee" aria-live="polite">
      {status === 'loading' ? <p role="status">AI sedang membaca preferensi perjalanan Anda...</p> : null}
      {status === 'ready' ? <p className="text-xs font-medium text-ebony">Preferensi dari AI siap ditinjau. Periksa dan lengkapi isian di bawah.</p> : null}
      {status === 'error' ? (
        <div className="card-cream flex flex-wrap items-center justify-between gap-2 border-[#C26D53] p-3">
          <InlineError>{error} Anda tetap dapat mengisi rencana secara manual.</InlineError>
          <Button variant="outline" size="sm" onClick={retry}>
            Baca ulang dengan AI
          </Button>
        </div>
      ) : null}
    </div>
  )
}
