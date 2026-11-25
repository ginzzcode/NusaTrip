import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Clock, MapPin, Sparkles, Wallet } from 'lucide-react'
import Photo from '../ui/Photo'
import { CategoryTag } from './DestinationCard'
import { destinationById } from '../../data/destinations'
import { formatRupiah } from '../../lib/format'

const DEFAULT_CAROUSEL_IDS = [
  'wayag', // Raja Ampat
  'labuan-bajo', // Labuan Bajo & Komodo
  'bromo', // Bromo & Tengger
  'ubud-sawah', // Bali
  'prambanan', // Yogyakarta
  'danau-toba', // Sumatera Utara
  'nusa-penida', // Bali
  'belitung', // Bangka Belitung
]

export default function DestinationCarousel({ ids = DEFAULT_CAROUSEL_IDS, onSelect }) {
  const containerRef = useRef(null)
  const isDraggingRef = useRef(false)
  const startXRef = useRef(0)
  const scrollLeftRef = useRef(0)
  const hasMovedRef = useRef(false)

  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)

  const destinations = ids.map((id) => destinationById[id]).filter(Boolean)

  const checkScroll = () => {
    const el = containerRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 10)
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10)
  }

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    checkScroll()
    el.addEventListener('scroll', checkScroll, { passive: true })
    window.addEventListener('resize', checkScroll)
    return () => {
      el.removeEventListener('scroll', checkScroll)
      window.removeEventListener('resize', checkScroll)
    }
  }, [])

  const scrollByAmount = (direction) => {
    const el = containerRef.current
    if (!el) return
    const cardWidth = el.querySelector('article')?.clientWidth || 320
    const scrollAmount = (cardWidth + 16) * direction
    el.scrollBy({ left: scrollAmount, behavior: 'smooth' })
  }

  // Mouse Drag handlers for desktop
  const handleMouseDown = (e) => {
    const el = containerRef.current
    if (!el) return
    isDraggingRef.current = true
    hasMovedRef.current = false
    startXRef.current = e.pageX - el.offsetLeft
    scrollLeftRef.current = el.scrollLeft
  }

  const handleMouseMove = (e) => {
    if (!isDraggingRef.current) return
    const el = containerRef.current
    if (!el) return
    e.preventDefault()
    const x = e.pageX - el.offsetLeft
    const walk = (x - startXRef.current) * 1.4
    if (Math.abs(walk) > 6) hasMovedRef.current = true
    el.scrollLeft = scrollLeftRef.current - walk
  }

  const handleMouseUp = () => {
    isDraggingRef.current = false
  }

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      scrollByAmount(-1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      scrollByAmount(1)
    }
  }

  return (
    <section
      aria-label="Koleksi destinasi unggulan Indonesia"
      className="relative w-full"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[0.76rem] font-bold uppercase tracking-[0.1em] text-muted">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-clay" strokeWidth={2} />
          <span>Destinasi Populer untuk Rencana AI</span>
        </div>

        {/* Desktop Carousel Controls */}
        <div className="hidden sm:flex sm:items-center sm:gap-2">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            disabled={!canScrollLeft}
            aria-label="Geser ke kiri"
            className="pressable inline-flex h-8 w-8 items-center justify-center rounded-pill border border-line bg-shell text-ink shadow-hair hover:border-ink/30 hover:bg-sand disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            disabled={!canScrollRight}
            aria-label="Geser ke kanan"
            className="pressable inline-flex h-8 w-8 items-center justify-center rounded-pill border border-line bg-shell text-ink shadow-hair hover:border-ink/30 hover:bg-sand disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronRight aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>
      </div>

      {/* Scroll / Swipe Strip */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="no-scrollbar flex cursor-grab snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-1 active:cursor-grabbing"
        style={{ scrollPaddingLeft: '0.25rem', scrollPaddingRight: '1rem' }}
      >
        {destinations.map((destination) => (
          <article
            key={destination.id}
            className="group relative flex w-[78vw] shrink-0 snap-start flex-col overflow-hidden rounded-card border border-line bg-shell shadow-soft transition-[transform,box-shadow,border-color] duration-220 ease-natural hover:-translate-y-1 hover:border-ink/25 hover:shadow-lift sm:w-[46vw] md:w-[32vw] lg:w-[19.5rem]"
          >
            {/* Foto Destinasi */}
            <div className="relative p-2 pb-0">
              <Photo
                src={destination.photo}
                alt={destination.alt}
                sizes="(min-width: 1024px) 296px, (min-width: 768px) 32vw, (min-width: 640px) 46vw, 78vw"
                ratio="aspect-[16/10]"
                radius="card"
                zoom
              />
              <div className="absolute left-4 top-4">
                <CategoryTag>{destination.category}</CategoryTag>
              </div>
            </div>

            {/* Info Destinasi */}
            <div className="flex flex-1 flex-col p-4 sm:p-5">
              <p className="flex items-center gap-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-muted">
                <MapPin aria-hidden="true" className="h-3 w-3 text-clay" strokeWidth={2} />
                {destination.area}, {destination.province}
              </p>
              <h3 className="mt-1.5 font-display text-[1.25rem] leading-snug">
                {destination.name}
              </h3>
              <p className="mt-1.5 line-clamp-2 text-[0.85rem] leading-relaxed text-muted">
                {destination.tagline}
              </p>

              <dl className="mt-4 flex items-center justify-between border-t border-line/80 pt-3 text-[0.8rem]">
                <div className="flex items-center gap-1">
                  <dt className="sr-only">Estimasi biaya</dt>
                  <Wallet aria-hidden="true" className="h-3.5 w-3.5 text-clay" strokeWidth={2} />
                  <dd className="font-semibold text-ink">
                    {formatRupiah(destination.budgetFrom, { compact: true })}
                  </dd>
                </div>
                <div className="flex items-center gap-1 text-muted">
                  <dt className="sr-only">Durasi ideal</dt>
                  <Clock aria-hidden="true" className="h-3.5 w-3.5 text-muted" strokeWidth={2} />
                  <dd>{destination.daysIdeal} hari ideal</dd>
                </div>
              </dl>

              {/* Action Buttons */}
              <div className="mt-4 flex items-center gap-2 pt-1">
                <Link
                  to={`/rencana?destinasi=${destination.id}`}
                  state={{ freshPlan: true }}
                  onClick={(e) => {
                    if (hasMovedRef.current) e.preventDefault()
                    else onSelect?.(destination)
                  }}
                  className="pressable flex-1 rounded-btn bg-action px-3 py-2 text-center text-[0.82rem] font-semibold text-canvas shadow-hair hover:bg-action-hover"
                >
                  Rencanakan
                </Link>
                <Link
                  to={`/jelajah?destinasi=${destination.id}`}
                  onClick={(e) => {
                    if (hasMovedRef.current) e.preventDefault()
                  }}
                  className="pressable rounded-btn border border-line bg-sand/60 px-3 py-2 text-center text-[0.82rem] font-medium text-graphite hover:border-ink/40 hover:text-ink"
                >
                  Detail
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-1 text-right text-[0.72rem] text-muted sm:hidden">
        ← Geser untuk melihat destinasi lainnya →
      </p>
    </section>
  )
}
