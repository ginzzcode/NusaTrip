import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Sparkles, X } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import Photo, { PhotoPlaceholder } from '../components/ui/Photo'
import { EmptyState } from '../components/ui/States'
import { SkeletonGrid } from '../components/ui/Skeleton'
import { defaultFilters } from '../components/destination/filterDefaults'
import { categories, destinationById, destinationList, provinces } from '../data/destinations'
import { areasFor, searchDestinations, sortDestinations, sortOptions } from '../services/exploreMock'
import { NOTICE } from '../lib/config'
import { formatRupiah } from '../lib/format'
import { categoryLabel } from '../lib/labels'
import { responsivePhoto } from '../lib/responsivePhoto'

const BUDGET_RANGES = [
  { id: 'all', label: 'Semua Budget', min: 0, max: '' },
  { id: 'low', label: '< Rp 1,5jt', min: 0, max: '1499999' },
  { id: 'mid', label: 'Rp 1,5jt – 3jt', min: 1500000, max: '3000000' },
  { id: 'high', label: '> Rp 3jt', min: 3000001, max: '' },
]

export default function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(() => ({
    ...defaultFilters,
    query: params.get('cari') ?? '',
    category: params.get('kategori') ?? 'semua',
    province: params.get('provinsi') ?? 'semua',
    budgetBand: 'all',
  }))
  const [status, setStatus] = useState('loading')
  const openId = params.get('destinasi')

  useEffect(() => {
    const timer = window.setTimeout(() => setStatus('ready'), 260)
    return () => window.clearTimeout(timer)
  }, [])

  const syncUrl = (nextFilters) => {
    const next = new URLSearchParams(params)
    if (nextFilters.query) next.set('cari', nextFilters.query)
    else next.delete('cari')
    if (nextFilters.category !== 'semua') next.set('kategori', nextFilters.category)
    else next.delete('kategori')
    if (nextFilters.province !== 'semua') next.set('provinsi', nextFilters.province)
    else next.delete('provinsi')
    setParams(next, { replace: true })
  }

  const update = (patch) => {
    const nextFilters = { ...draft, ...patch }
    setDraft(nextFilters)
    syncUrl(nextFilters)
  }

  const resetFilters = () => {
    const fresh = { ...defaultFilters, budgetBand: 'all' }
    setDraft(fresh)
    syncUrl(fresh)
  }

  const results = useMemo(() => {
    let list = searchDestinations(destinationList, draft.query)
    if (draft.category !== 'semua') list = list.filter((item) => item.category === draft.category)
    if (draft.province !== 'semua') list = list.filter((item) => item.province === draft.province)
    const band = BUDGET_RANGES.find((b) => b.id === draft.budgetBand)
    if (band && band.id !== 'all') {
      if (band.min) list = list.filter((item) => item.budgetFrom >= band.min)
      if (band.max) list = list.filter((item) => item.budgetFrom <= Number(band.max))
    }
    return sortDestinations(list, draft.sortBy)
  }, [draft])

  const areas = draft.province !== 'semua' ? areasFor(draft.province) : []
  const selected = openId ? destinationById[openId] : null
  const hasFilter =
    Boolean(draft.query) ||
    draft.category !== 'semua' ||
    draft.province !== 'semua' ||
    draft.budgetBand !== 'all'

  return (
    <section className="page-view active" data-route="/jelajah" data-access="public" data-page-name="ExplorePage">
      <div className="section-header">
        <div>
          <span className="badge">Katalog Wisata Indonesia</span>
          <h1 className="section-title mt-2">
            Jelajah Destinasi <span>Nusantara</span>
          </h1>
        </div>
        <Button to="/rencana" state={{ freshPlan: true }} variant="dark">
          <Sparkles aria-hidden="true" className="h-[15px] w-[15px]" />
          <span>Buat Rencana dengan AI</span>
        </Button>
      </div>

      {/* Filter Card */}
      <DepthCard className="mb-6">
        <search>
          <form onSubmit={(e) => e.preventDefault()} className="grid-4">
            <div>
              <label htmlFor="filter-query" className="sr-only">
                Kata kunci
              </label>
              <input
                id="filter-query"
                className="input"
                type="search"
                value={draft.query}
                onChange={(e) => update({ query: e.target.value })}
                placeholder="Cari kota atau destinasi..."
              />
            </div>

            <div>
              <label htmlFor="filter-category" className="sr-only">
                Kategori
              </label>
              <select
                id="filter-category"
                className="select"
                value={draft.category}
                onChange={(e) => update({ category: e.target.value })}
              >
                <option value="semua">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-province" className="sr-only">
                Provinsi
              </label>
              <select
                id="filter-province"
                className="select"
                value={draft.province}
                onChange={(e) => update({ province: e.target.value })}
              >
                <option value="semua">Semua Provinsi</option>
                {provinces.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-sort" className="sr-only">
                Urutkan
              </label>
              <select
                id="filter-sort"
                className="select"
                value={draft.sortBy}
                onChange={(e) => update({ sortBy: e.target.value })}
              >
                {sortOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    Urutkan: {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </form>
        </search>

        <div className="ai-prompt-chips items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {BUDGET_RANGES.map((band) => {
              const active = draft.budgetBand === band.id
              return (
                <button
                  key={band.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ budgetBand: band.id })}
                  className={`chip ${active ? 'active' : ''}`}
                >
                  {band.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-3 text-xs font-medium text-coffee">
            <span>{results.length} destinasi ditemukan</span>
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-ebony underline underline-offset-4 hover:text-cafe-noir"
              >
                Setel ulang filter
              </button>
            ) : null}
          </div>
        </div>

        {areas.length ? (
          <p className="mt-2.5 text-xs text-coffee">
            Daerah tersedia di {draft.province}: {areas.join(', ')}
          </p>
        ) : null}
      </DepthCard>

      {status === 'loading' ? (
        <SkeletonGrid count={6} />
      ) : results.length === 0 ? (
        <EmptyState
          title="Tidak ada destinasi yang cocok"
          message="Coba ubah kata kunci pencarian, longgarkan batas anggaran, atau pilih kategori lain."
          action={
            <Button variant="outline" onClick={resetFilters}>
              Setel ulang filter
            </Button>
          }
        />
      ) : (
        <div className="grid-3">
          {results.map((destination) => (
            <DepthCard key={destination.id} as="article" reveal className="flex flex-col">
              <div className="dest-photo">
                {destination.photo ? (
                  <img
                    src={destination.photo}
                    {...responsivePhoto(destination.photo, '(min-width: 980px) 360px, 92vw')}
                    alt={destination.alt}
                    loading="lazy"
                  />
                ) : (
                  <PhotoPlaceholder
                    label={`${destination.name}: gambar belum tersedia`}
                    className="bg-transparent text-old-lace"
                  />
                )}
                <span className="badge">
                  {destination.province} · {categoryLabel(destination.category)}
                </span>
              </div>

              <h2 className="text-[18px] font-bold leading-snug text-cafe-noir">
                {destination.name}
              </h2>
              <p className="muted mt-1.5 mb-4 flex-1">{destination.tagline}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-grullo/30 pt-3">
                <div>
                  <small className="block text-[11px] font-medium text-coffee">Mulai dari</small>
                  <strong className="text-[15px] text-cafe-noir">
                    {formatRupiah(destination.budgetFrom)}
                  </strong>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = new URLSearchParams(params)
                      next.set('destinasi', destination.id)
                      setParams(next)
                    }}
                    className="btn btn-outline btn-sm"
                  >
                    Detail
                  </button>
                  <Link
                    to={`/rencana?destinasi=${destination.id}`}
                    state={{ freshPlan: true }}
                    className="btn btn-ebony btn-sm"
                  >
                    Rencanakan →
                  </Link>
                </div>
              </div>
            </DepthCard>
          ))}
        </div>
      )}

      {selected ? (
        <DestinationDetailDialog
          destination={selected}
          onClose={() => {
            const next = new URLSearchParams(params)
            next.delete('destinasi')
            setParams(next)
          }}
        />
      ) : null}
    </section>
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
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Tutup detail destinasi"
        onClick={onClose}
        className="absolute inset-0 h-full w-full animate-overlay-in cursor-default bg-cafe-noir/55 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-detail"
        className="relative max-h-[92dvh] w-full animate-sheet-in overflow-y-auto rounded-t-[28px] border border-grullo/60 bg-old-lace text-cafe-noir shadow-panel sm:max-w-2xl sm:rounded-[28px]"
      >
        <div className="relative p-3 pb-0">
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
            className="icon-circle-btn absolute right-6 top-6"
            aria-label="Tutup"
          >
            <X aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <span className="badge">{categoryLabel(destination.category)}</span>
          <h2 id="judul-detail" className="mt-3 text-2xl font-bold leading-tight text-cafe-noir sm:text-3xl">
            {destination.name}
          </h2>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-ebony">
            {destination.area}, {destination.province}
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-coffee">{destination.summary}</p>

          <dl className="mt-5 grid grid-cols-2 gap-4 rounded-[18px] border border-grullo/45 bg-white p-4 text-sm">
            <div>
              <dt className="text-xs text-coffee">Estimasi biaya per orang</dt>
              <dd className="mt-1 text-lg font-bold text-cafe-noir">
                {formatRupiah(destination.budgetFrom)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-coffee">Durasi ideal</dt>
              <dd className="mt-1 text-lg font-bold text-cafe-noir">{destination.daysIdeal} hari</dd>
            </div>
            <div className="col-span-2 border-t border-grullo/30 pt-3">
              <dt className="text-xs text-coffee">Musim yang biasanya disarankan</dt>
              <dd className="mt-1 font-semibold text-ebony">{destination.bestMonths.join(', ')}</dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            {destination.tags.map((tag) => (
              <span key={tag} className="chip">
                {tag}
              </span>
            ))}
          </div>

          <div className="mt-5">
            <Notice>
              {NOTICE.budget} {NOTICE.season}
            </Notice>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              to={`/rencana?destinasi=${destination.id}`}
              state={{ freshPlan: true }}
              variant="dark"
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
