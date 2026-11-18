import { AlertCircle, Compass, TriangleAlert } from 'lucide-react'

export function EmptyState({ title, body, message, action, icon: Icon = Compass }) {
  const content = message || body
  return (
    <div className="flex flex-col items-center rounded-panel border border-dashed border-line bg-paper px-6 py-14 text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-pill bg-ice">
        <Icon aria-hidden="true" className="h-7 w-7 text-ocean" strokeWidth={1.5} />
      </span>
      <h3 className="mt-5 font-display text-xl leading-snug text-navy">{title}</h3>
      {content ? <p className="mt-2 max-w-sm text-sm leading-relaxed text-body">{content}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  )
}

export function ErrorState({ title = 'Ada yang gagal dimuat', body, message, action }) {
  const content = message || body
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-4 rounded-panel border border-danger/30 bg-danger-soft px-6 py-8 text-navy"
    >
      <div className="flex items-center gap-3 text-danger">
        <AlertCircle aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
        <h3 className="font-sans text-base font-bold text-danger">{title}</h3>
      </div>
      {content ? <p className="max-w-lg text-sm leading-relaxed text-body">{content}</p> : null}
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
