import Button from './ui/Button'
import { InlineError } from './ui/States'

export default function PlanningExtractionStatus({ status, error, retry }) {
  if (status === 'idle') return null
  return <div className="my-4 text-sm text-body" aria-live="polite">
    {status === 'loading' ? <p role="status">AI sedang membaca preferensi perjalanan Anda...</p> : null}
    {status === 'ready' ? <p>Preferensi dari AI siap ditinjau. Periksa dan lengkapi isian di bawah.</p> : null}
    {status === 'error' ? <><InlineError>{error} Anda tetap dapat mengisi rencana secara manual.</InlineError><Button variant="ghost" onClick={retry}>Baca ulang dengan AI</Button></> : null}
  </div>
}
