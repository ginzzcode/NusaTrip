import { Link } from 'react-router-dom'
import { NOTICE } from '../../lib/config'

const columns = [
  {
    title: 'Produk',
    links: [
      { to: '/jelajah', label: 'Jelajah Indonesia' },
      { to: '/rencana', label: 'Bangun rencana' },
      { to: '/perjalanan', label: 'Perjalanan saya' },
    ],
  },
  {
    title: 'Cara kerja',
    links: [
      { to: '/rencana', label: 'Susun rencana bertahap' },
      { to: '/rencana', label: 'Tanpa menentukan destinasi' },
      { to: '/jelajah', label: 'Menyaring sesuai anggaran' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="relative border-t border-line bg-subtle text-body">
      <div className="shell grid gap-10 py-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="flex items-baseline gap-2">
            <span className="font-display text-[1.35rem] tracking-tight text-ivory">NusaTrip</span>
            <span className="rounded-control border border-action/40 bg-action/10 px-1.5 py-0.5 text-[0.6rem] font-bold tracking-[0.08em] text-ocean">
              AI
            </span>
          </p>
          <p className="mt-4 max-w-sm text-[0.92rem] leading-relaxed text-body">
            Perencana perjalanan Indonesia yang menyusun rute dari anggaran, waktu, dan minat Anda,
            bukan dari daftar paket siap jual.
          </p>
          <p className="mt-5 max-w-sm text-[0.78rem] leading-relaxed text-body">
            Prototipe kompetisi. Harga, jam buka, dan rute adalah data contoh. {NOTICE.ai}
          </p>
          <Link to="/tentang-kami" className="link-subtle mt-3 inline-flex min-h-11 items-center text-sm text-ocean underline decoration-ocean/40 underline-offset-4 hover:text-navy">Kenali tim pembuat</Link>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title} className="lg:col-span-3">
            <h2 className="font-sans text-[0.8rem] font-bold uppercase tracking-[0.1em] text-navy">
              {column.title}
            </h2>
            <ul className="mt-3 flex flex-col">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    state={link.to === '/rencana' ? { freshPlan: true } : undefined}
                    className="link-subtle inline-flex min-h-[44px] items-center text-[0.9rem] text-body hover:text-ocean"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="shell flex flex-col gap-2 border-t border-line py-5 text-[0.78rem] text-body sm:flex-row sm:items-center sm:justify-between">
        <p>NusaTrip AI, 2026. AI Travel Planner Indonesia.</p>
        <p>{NOTICE.photo}</p>
      </div>
    </footer>
  )
}
