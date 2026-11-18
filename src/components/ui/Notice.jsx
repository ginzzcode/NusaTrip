import { Info } from 'lucide-react'

/** Keep prototype-data limitations visible beside the content they qualify. */
export default function Notice({ children, tone = 'quiet' }) {
  const tones = {
    quiet: 'border-line bg-subtle text-body',
    strong: 'border-sky/60 bg-ice text-navy',
  }
  return (
    <p
      className={`flex gap-2.5 rounded-input border px-3.5 py-3 text-[0.8rem] leading-relaxed ${tones[tone]}`}
      role="note"
    >
      <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ocean" strokeWidth={1.75} />
      <span>{children}</span>
    </p>
  )
}
