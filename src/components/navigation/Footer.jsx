import { Link } from 'react-router-dom'
import { NOTICE } from '../../lib/config'

export default function Footer() {
  return (
    <footer
      data-scroll-reveal="soft"
      className="border-t border-grullo/35 bg-[#F2EFD9]/70 px-6 py-7 text-coffee sm:px-9"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2">
            <span className="text-base font-extrabold tracking-[0.12em] text-cafe-noir">NUSATRIP</span>
            <span className="badge text-[11px]">AI Travel Planner</span>
          </p>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-coffee">
            {NOTICE.ai}
          </p>
        </div>

        <nav aria-label="Navigasi kaki" className="flex flex-wrap items-center gap-4 text-[13px] font-medium">
          <Link to="/jelajah" className="inline-flex min-h-[44px] items-center text-cafe-noir hover:text-ebony hover:underline">
            Jelajah Indonesia
          </Link>
          <Link
            to="/rencana"
            state={{ freshPlan: true }}
            className="inline-flex min-h-[44px] items-center text-cafe-noir hover:text-ebony hover:underline"
          >
            Rencana AI
          </Link>
          <Link to="/perjalanan" className="inline-flex min-h-[44px] items-center text-cafe-noir hover:text-ebony hover:underline">
            Perjalanan saya
          </Link>
          <Link to="/tentang-kami" className="inline-flex min-h-[44px] items-center text-ebony underline decoration-ebony/40 underline-offset-4 hover:text-cafe-noir">
            Kenali tim pembuat
          </Link>
        </nav>
      </div>

      <div className="mt-4 flex flex-col gap-1 border-t border-grullo/30 pt-4 text-[11.5px] text-coffee sm:flex-row sm:items-center sm:justify-between">
        <p>NusaTrip AI, 2026 · Perencana Perjalanan Kepulauan Nusantara.</p>
        <p>{NOTICE.photo}</p>
      </div>
    </footer>
  )
}
