import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { destinationById } from '../../data/destinations'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'
import { responsivePhoto } from '../../lib/responsivePhoto'

const destinations = [
  { id: 'wayag', name: 'Raja Ampat', subtitle: 'Papua Barat Daya' },
  { id: 'bromo', name: 'Gunung Bromo', subtitle: 'Jawa Timur' },
  { id: 'ubud-sawah', name: 'Bali', subtitle: 'Ubud & Tegallalang' },
  { id: 'labuan-bajo', name: 'Labuan Bajo', subtitle: 'Nusa Tenggara Timur' },
  { id: 'prambanan', name: 'Yogyakarta', subtitle: 'Candi Prambanan' },
  { id: 'danau-toba', name: 'Danau Toba', subtitle: 'Sumatera Utara' },
  { id: 'ijen', name: 'Kawah Ijen', subtitle: 'Jawa Timur' },
].map((item) => ({ ...item, data: destinationById[item.id] })).filter((item) => item.data)

const AUTO_SCROLL_SPEED = 0.026

export default function AmbientMarqueeCarousel() {
  const viewport = useRef(null)
  const track = useRef(null)
  const keyboardFocused = useRef(false)
  const pointerActive = useRef(false)
  const manualUntil = useRef(0)
  const drag = useRef(null)
  const dragged = useRef(false)
  const resumeFromPointer = useRef(false)
  const { reduceMotion } = useMotionPreferences()

  useEffect(() => {
    const releasePointer = () => {
      if (!pointerActive.current) return
      pointerActive.current = false
      drag.current = null
      if (viewport.current) delete viewport.current.dataset.dragging
      manualUntil.current = 0
      resumeFromPointer.current = true
    }
    window.addEventListener('pointerup', releasePointer)
    window.addEventListener('pointercancel', releasePointer)
    window.addEventListener('blur', releasePointer)
    return () => {
      window.removeEventListener('pointerup', releasePointer)
      window.removeEventListener('pointercancel', releasePointer)
      window.removeEventListener('blur', releasePointer)
    }
  }, [])

  useEffect(() => {
    const element = viewport.current
    const content = track.current
    if (reduceMotion || !(element instanceof Element) || !(content instanceof Element)) return
    let frame
    let previousTime = null
    let position = element.scrollLeft
    let inView = false
    let loopWidth = element.scrollWidth / 2

    const advance = (time) => {
      const elapsed = previousTime === null ? 0 : Math.min(time - previousTime, 48)
      previousTime = time
      if (resumeFromPointer.current) {
        position = element.scrollLeft
        resumeFromPointer.current = false
      }
      if (!document.hidden && inView && !keyboardFocused.current && !pointerActive.current && time >= manualUntil.current) {
        position += elapsed * AUTO_SCROLL_SPEED
        if (loopWidth > 0 && position >= loopWidth) position %= loopWidth
        element.scrollLeft = position
        // Render the fractional remainder with a transform instead of rounding every frame.
        content.style.transform = `translate3d(${element.scrollLeft - position}px, 0, 0)`
      } else {
        position = element.scrollLeft
        content.style.transform = ''
      }
      frame = requestAnimationFrame(advance)
    }

    const syncPlayback = () => {
      if (inView && !document.hidden) {
        if (frame === undefined) {
          previousTime = null
          frame = requestAnimationFrame(advance)
        }
      } else {
        cancelAnimationFrame(frame)
        frame = undefined
        previousTime = null
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      syncPlayback()
    })
    const resizeObserver = new ResizeObserver(() => {
      loopWidth = element.scrollWidth / 2
    })
    observer.observe(element)
    resizeObserver.observe(content)
    document.addEventListener('visibilitychange', syncPlayback)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      resizeObserver.disconnect()
      document.removeEventListener('visibilitychange', syncPlayback)
      content.style.transform = ''
    }
  }, [reduceMotion])

  const beginDrag = (event) => {
    if (event.isPrimary) keyboardFocused.current = false
    if (!event.isPrimary || event.button !== 0) return
    pointerActive.current = true
    keyboardFocused.current = false
    dragged.current = false
    drag.current = { x: event.clientX, y: event.clientY, scroll: event.currentTarget.scrollLeft, id: event.pointerId }
    if (track.current) track.current.style.transform = ''
  }

  const moveDrag = (event) => {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    const distance = event.clientX - start.x
    if (!dragged.current) {
      if (Math.abs(distance) < 6 || Math.abs(distance) < Math.abs(event.clientY - start.y)) return
      dragged.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.dataset.dragging = 'true'
    }
    event.preventDefault()
    event.currentTarget.scrollLeft = start.scroll - distance
  }

  return (
    <div aria-label="Koleksi destinasi unggulan Indonesia" role="region" aria-roledescription="carousel">
      <div className="shell mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">Sedikit inspirasi untuk perjalananmu</p>
          <p className="mt-1 text-sm text-navy">Tempat baru, cerita baru.</p>
        </div>
        <p id="carousel-instructions" className="max-w-[45%] text-right text-xs text-muted">Tarik atau usap untuk menggeser<span className="sr-only">. Dengan keyboard, gunakan panah kiri atau kanan saat area carousel terfokus.</span></p>
      </div>
      <div
        ref={viewport}
        className="destination-viewport no-scrollbar"
        tabIndex={0}
        role="group"
        aria-label="Galeri destinasi yang dapat digeser"
        aria-describedby="carousel-instructions"
        onFocusCapture={(event) => { keyboardFocused.current = event.target.matches(':focus-visible') }}
        onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) keyboardFocused.current = false }}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (dragged.current && event.detail > 0) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
          event.preventDefault()
          manualUntil.current = performance.now() + 1800
          event.currentTarget.scrollBy({ left: (event.key === 'ArrowRight' ? 1 : -1) * event.currentTarget.clientWidth * 0.7, behavior: reduceMotion ? 'instant' : 'smooth' })
        }}
        onWheel={(event) => {
          if (Math.abs(event.deltaX) > 0 || event.shiftKey) manualUntil.current = performance.now() + 1800
        }}
      >
        <div ref={track} className="destination-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="destination-group" aria-hidden={copy === 1 ? true : undefined}>
              {destinations.map((item, index) => (
                <article key={item.id} className={`destination-postcard group ${index % 2 ? 'postcard-lowered' : ''}`}>
                  <Link to={`/rencana?destinasi=${item.id}`} state={{ freshPlan: true }} className="postcard-link" aria-label={`Rencanakan liburan ke ${item.name}`} tabIndex={copy === 1 ? -1 : undefined}>
                    <img
                      src={item.data.photo}
                      {...responsivePhoto(item.data.photo, '(min-width: 1430px) 286px, (min-width: 1100px) 20vw, 220px', 350 / 286)}
                      alt={item.data.alt || item.name}
                      width="286"
                      height="350"
                      draggable={false}
                      loading={copy === 0 && index < 2 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="postcard-photo"
                    />
                    <div className="postcard-shade" />
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                      <p className="text-xs text-white">{item.subtitle}</p>
                      <h2 className="mt-1.5 font-display text-2xl leading-tight text-white">{item.name}</h2>
                      <span className="postcard-action mt-3 inline-flex items-center text-xs font-medium text-white">Rencanakan perjalanan</span>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
