import { useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import DestinationCard, { CategoryTag } from '../components/destination/DestinationCard'
import FilterPanel, { defaultFilters } from '../components/destination/FilterPanel'
import Button from '../components/ui/Button'
import Photo from '../components/ui/Photo'
import Notice from '../components/ui/Notice'
import { EmptyState } from '../components/ui/States'
import { SkeletonGrid } from '../components/ui/Skeleton'
import { areasFor, searchDestinations, sortDestinations } from '../services/exploreMock'
import { categories, destinationById, destinationList } from '../data/destinations'
import { NOTICE } from '../lib/config'
import { formatRupiah } from '../lib/format'

export default function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(() => ({
    ...defaultFilters,
    query: params.get('cari') ?? '',
    category: params.get('kategori') ?? 'semua',
    province: params.get('provinsi') ?? 'semua',
  }))
  const [applied, setApplied] = useState(draft)
  const [status, setStatus] = useState('loading')
  const [openId, setOpenId] = useState(params.get('destinasi'))

  // Jeda singkat meniru pemuatan data agar status memuat bisa diuji dan terlihat halus.
  useEffect(() => {
    const timer = window.setTimeout(() => setStatus('ready'), 320)
    return () => window.clearTimeout(timer)
  }, [])

  // Sinkronkan filter ke URL supaya bisa dibagikan.
  useEffect(() => {
    setApplied(draft)
    const next = new URLSearchParams(params)
    if (draft.query) next.set('cari', draft.query)
    else next.delete('cari')
    if (draft.category !== 'semua') next.set('kategori', draft.category)
    else next.delete('kategori')
    if (draft.province !== 'semua') next.set('provinsi', draft.province)
    else next.delete('provinsi')
    setParams(next, { replace: true })
  }, [draft])

  useEffect(() => {
    const id = params.get('destinasi')
    if (id) setOpenId(id)
  }, [params])

  const results = useMemo(() => {
    let list = searchDestinations(destinationList, applied.query)
    if (applied.category !== 'semua') list = list.filter((item) => item.category === applied.category)
    if (applied.province !== 'semua') list = list.filter((item) => item.province === applied.province)
    if (applied.maxBudget) list = list.filter((item) => item.budgetFrom <= Number(applied.maxBudget))
    return sortDestinations(list, applied.sortBy)
  }, [applied])

  const areas = applied.province !== 'semua' ? areasFor(applied.province) : []
  const selected = openId ? destinationById[openId] : null
  const activeCategory = categories.find((item) => item.id === applied.category)
  const hasFilter =
    applied.query ||
    applied.category !== 'semua' ||
    applied.province !== 'semua' ||
    applied.maxBudget

  const update = (patch) => setDraft((current) => ({ ...current, ...patch }))

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)]">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 opacity-60" aria-hidden="true" />
      <div className="amber-radial-3 opacity-60" aria-hidden="true" />

      <section className="relative z-10 border-b border-line bg-ice">
        <div className="shell py-10 sm:py-14">
          <p className="eyebrow">Jelajah Indonesia</p>
          <h1 className="mt-4 max-w-3xl font-display text-[2.2rem] leading-[1.05] tracking-[-0.025em] text-navy sm:text-[3rem]">
            Cari tempat berdasarkan suasana yang Anda inginkan
          </h1>
          <p className="mt-4 max-w-2xl font-sans text-[0.98rem] leading-relaxed text-body">
            Saring berdasarkan kategori, provinsi, dan anggaran. Setiap kartu memuat rentang biaya
            contoh dan durasi yang disarankan.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => update({ category: 'semua' })}
              aria-pressed={applied.category === 'semua'}
              className={`pressable min-h-[40px] rounded-pill border px-3.5 text-[0.82rem] font-semibold transition-all ${
                applied.category === 'semua'
                  ? 'border-action bg-action text-canvas'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              Semua
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => update({ category: category.id })}
                aria-pressed={applied.category === category.id}
                className={`pressable min-h-[40px] rounded-pill border px-3.5 text-[0.82rem] font-semibold transition-all ${
                  applied.category === category.id
                    ? 'border-action bg-action text-canvas'
                    : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="relative z-10 shell grid gap-10 py-10 lg:grid-cols-[17rem_1fr] lg:gap-12">
        <div className="lg:pt-1">
          <FilterPanel filters={draft} onChange={update} resultCount={results.length} areas={areas} />
        </div>

        <section aria-labelledby="judul-hasil">
          <div className="hidden items-baseline justify-between lg:flex">
            <h2 id="judul-hasil" className="font-sans text-[0.95rem] font-bold text-navy">
              {activeCategory ? activeCategory.label : 'Semua destinasi'}
              <span className="ml-2 font-normal text-muted">{results.length} hasil</span>
            </h2>
            {hasFilter ? (
              <button
                type="button"
                onClick={() => setDraft({ ...defaultFilters })}
                className="link-subtle min-h-11 text-[0.78rem] font-semibold text-ocean underline decoration-ocean/40 underline-offset-4 hover:decoration-ocean"
              >
                Bersihkan semua filter
              </button>
            ) : null}
          </div>

          <div className="mt-4">
            {status === 'loading' ? (
              <SkeletonGrid count={6} />
            ) : results.length === 0 ? (
              <EmptyState
                title="Tidak ada destinasi yang cocok"
                message="Coba ubah kata kunci pencarian, longgarkan batas anggaran, atau pilih kategori lain."
                action={
                  <Button
                    variant="outline"
                    onClick={() => setDraft({ ...defaultFilters })}
                  >
                    Setel ulang filter
                  </Button>
                }
              />
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {results.map((destination) => (
                  <li key={destination.id}>
                    <DestinationCard
                      destination={destination}
                      action={
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() => {
                              setOpenId(destination.id)
                              const next = new URLSearchParams(params)
                              next.set('destinasi', destination.id)
                              setParams(next)
                            }}
                          >
                            Lihat detail
                          </Button>
                          <Button
                            to={`/rencana?destinasi=${destination.id}`}
                            state={{ freshPlan: true }}
                            size="sm"
                            variant="primary"
                            className="flex-1"
                          >
                            Rencanakan
                          </Button>
                        </div>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {selected ? (
        <DestinationDetailDialog
          destination={selected}
          onClose={() => {
            setOpenId(null)
            const next = new URLSearchParams(params)
            next.delete('destinasi')
            setParams(next)
          }}
        />
      ) : null}
    </div>
  )
}

function DestinationDetailDialog({ destination, onClose }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Tutup detail destinasi"
        onClick={onClose}
        className="absolute inset-0 h-full w-full animate-overlay-in cursor-default bg-canvas/85"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-detail"
        className="drawer-scroll relative max-h-[94vh] w-full animate-sheet-in overflow-hidden overflow-y-auto rounded-t-hero border border-line bg-paper text-navy shadow-panel sm:max-w-2xl sm:rounded-hero"
      >
        <div className="relative p-2 pb-0">
          <Photo
            src={destination.photo}
            alt={destination.alt}
            sizes="(min-width: 720px) 656px, 96vw"
            ratio="aspect-[16/9]"
            radius="panel"
            priority
          />
          <button
            type="button"
            onClick={onClose}
            className="pressable absolute right-5 top-5 inline-flex h-11 w-11 items-center justify-center rounded-pill border border-line bg-paper text-navy shadow-hair hover:bg-ice"
            aria-label="Tutup"
          >
            <X aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <CategoryTag>{destination.category}</CategoryTag>
          <h2 id="judul-detail" className="mt-3 font-display text-[1.85rem] leading-tight text-navy">
            {destination.name}
          </h2>
          <p className="mt-1.5 text-[0.86rem] font-semibold uppercase tracking-[0.07em] text-ocean">
            {destination.area}, {destination.province}
          </p>
          <p className="mt-5 text-[0.98rem] leading-relaxed text-body">{destination.summary}</p>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-line py-5 text-[0.88rem]">
            <div>
              <dt className="text-muted">Estimasi biaya per orang</dt>
              <dd className="mt-1 font-display text-[1.25rem] text-navy">
                {formatRupiah(destination.budgetFrom)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Durasi ideal</dt>
              <dd className="mt-1 font-display text-[1.25rem] text-navy">{destination.daysIdeal} hari</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted">Musim yang biasanya disarankan</dt>
              <dd className="mt-1 font-semibold text-ocean">{destination.bestMonths.join(', ')}</dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap gap-2">
            {destination.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-pill border border-line bg-ice px-2.5 py-1 text-[0.76rem] text-body"
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="mt-6">
            <Notice>{NOTICE.budget} {NOTICE.season}</Notice>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              to={`/rencana?destinasi=${destination.id}`}
              state={{ freshPlan: true }}
              variant="accent"
              className="flex-1"
            >
              Jadikan destinasi utama
            </Button>
            <Button to="/rencana" state={{ freshPlan: true }} variant="outline" className="flex-1">
              Susun rencana bebas
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
