import { Minus, Navigation, Plus } from 'lucide-react'
import { useState } from 'react'
import Notice from '../ui/Notice'

/** Coordinates and connecting lines are illustrative, not navigable routes. */
const BOUNDS = { minLat: -11, maxLat: 6.5, minLng: 94, maxLng: 141.5 }

export default function ItineraryMap({ stops }) {
  const [selectedId, setSelectedId] = useState(null)
  const [zoom, setZoom] = useState(1)
  const locations = stops.map((stop, index) => {
    const destination = stop.destination ?? {}
    const coords = destination.coordinates ?? { lat: 0, lng: 120 }
    return {
      id: stop.id,
      label: destination.name ?? stop.name,
      index,
      x: ((coords.lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 100,
      y: ((BOUNDS.maxLat - coords.lat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 100,
    }
  })
  // Fit the existing illustrative points into the panel, leaving room for targets.
  const xs = locations.map((point) => point.x)
  const ys = locations.map((point) => point.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY, 1)
  const centerX = (Math.max(...xs) + minX) / 2
  const centerY = (Math.max(...ys) + minY) / 2
  const points = locations.map((point) => ({ ...point, x: 50 + ((point.x - centerX) / span) * 68, y: 50 + ((point.y - centerY) / span) * 68 }))

  const path = points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ')
  const selected = points.find((point) => point.id === selectedId)

  return (
    <section
      className="rounded-panel border border-line bg-paper p-5 shadow-soft sm:p-6"
      aria-labelledby="judul-peta"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="judul-peta" className="font-sans text-[0.95rem] font-bold text-navy">
          Peta rute
        </h2>
        <span className="inline-flex items-center gap-1.5 text-[0.76rem] text-ocean">
          <Navigation aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          Peta skematis
        </span>
      </div>

      <div className="relative mt-4 aspect-[16/10] w-full overflow-hidden rounded-card border border-line bg-ice">
        <div className="absolute inset-0 transition-transform duration-180" style={{ transform: `scale(${zoom})`, transformOrigin: selected ? `${selected.x}% ${selected.y}%` : 'center' }}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={`Rute melewati ${points.map((point) => point.label).join(', ')}`}
        >
          <polyline
            points={path}
            fill="none"
            stroke="rgb(var(--color-ocean))"
            strokeWidth="2"
            strokeDasharray="2 1.6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {points.map((point) => (
          <button
            type="button"
            key={point.id}
            aria-label={`Pilih ${point.index + 1}. ${point.label}`}
            aria-pressed={selectedId === point.id}
            onClick={() => setSelectedId(point.id)}
            className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
          >
            <span className={`flex h-7 w-7 items-center justify-center rounded-pill border-2 text-xs font-bold shadow-soft transition-colors duration-180 ${selectedId === point.id ? 'border-canvas bg-action text-canvas ring-2 ring-action/25' : 'border-line bg-ice text-ocean'}`}>
              {point.index + 1}
            </span>
          </button>
        ))}
        </div>
      </div>

      <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.8rem] text-body">
        {points.map((point) => (
          <li key={point.id}>
            <button type="button" onClick={() => setSelectedId(point.id)} aria-pressed={selectedId === point.id} className={`inline-flex min-h-11 items-center gap-1.5 rounded-control text-left ${selectedId === point.id ? 'font-bold text-ocean underline underline-offset-4' : 'hover:text-ocean'}`}>
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-ice text-[0.65rem] text-ocean">
              {point.index + 1}
            </span>
            {point.label}
            </button>
          </li>
        ))}
      </ol>

      <p role="status" className="mt-2 text-xs text-body">{selected ? `Dipilih: ${selected.index + 1}. ${selected.label}` : 'Pilih nomor untuk menyorot destinasi.'}</p>
      <div className="mt-5 flex items-center gap-3 border-t border-line pt-4 text-[0.76rem] text-body">
        <button type="button" aria-label="Perbesar peta skematis" disabled={zoom >= 2} onClick={() => setZoom((value) => Math.min(2, value + 0.25))} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line bg-paper text-ocean hover:bg-ice disabled:opacity-40">
          <Plus aria-hidden="true" className="h-3 w-3" strokeWidth={2} />
        </button>
        <button type="button" aria-label="Perkecil peta skematis" disabled={zoom <= 1} onClick={() => setZoom((value) => Math.max(1, value - 0.25))} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line bg-paper text-ocean hover:bg-ice disabled:opacity-40">
          <Minus aria-hidden="true" className="h-3 w-3" strokeWidth={2} />
        </button>
        <span>Zoom {Math.round(zoom * 100)}%. Tampilan skematis, bukan navigasi.</span>
      </div>

      <div className="mt-4">
        <Notice>
          Peta ini skematis, dibuat dari koordinat contoh untuk keperluan purwarupa. Bukan peta
          navigasi dan tidak menunjukkan jalan yang sebenarnya.
        </Notice>
      </div>
    </section>
  )
}
