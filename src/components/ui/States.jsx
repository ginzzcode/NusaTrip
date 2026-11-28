import { AlertCircle, Compass, TriangleAlert } from 'lucide-react'
import DepthCard from './DepthCard'

export function EmptyState({ title, body, message, action, icon: Icon = Compass }) {
  const content = message || body
  return (
    <DepthCard className="flex flex-col items-center px-6 py-14 text-center" style={{ borderStyle: 'dashed' }}>
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-pill bg-ebony/15 text-ebony">
        <Icon aria-hidden="true" className="h-7 w-7" strokeWidth={1.6} />
      </span>
      <h3 className="mt-5 text-xl font-semibold leading-snug text-cafe-noir">{title}</h3>
      {content ? <p className="mt-2 max-w-sm text-sm leading-relaxed text-coffee">{content}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </DepthCard>
  )
}

export function ErrorState({ title = 'Ada yang gagal dimuat', body, message, action }) {
  const content = message || body
  return (
    <div
      role="alert"
      className="card-cream flex flex-col items-start gap-4 border-[#C26D53] px-6 py-8 text-cafe-noir"
    >
      <div className="flex items-center gap-3 text-danger">
        <AlertCircle aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
        <h3 className="text-base font-bold text-danger">{title}</h3>
      </div>
      {content ? <p className="max-w-lg text-sm leading-relaxed text-coffee">{content}</p> : null}
      {action}
    </div>
  )
}

export function InlineError({ children }) {
  return (
    <p className="flex items-start gap-2 text-[0.82rem] font-medium text-danger" role="alert">
      <TriangleAlert aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      <span>{children}</span>
    </p>
  )
}
