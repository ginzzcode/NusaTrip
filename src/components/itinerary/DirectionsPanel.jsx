import { useState } from 'react'
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  CornerUpRight,
  ExternalLink,
  Flag,
  MapPin,
  Navigation,
  Plane,
  RotateCw,
  Ship,
} from 'lucide-react'
import { formatDistanceLabel, formatDurationLabel } from '../../services/routingService'

function ManeuverIcon({ maneuver }) {
  const value = String(maneuver || '').toLowerCase()
  if (value.includes('flight') || value.includes('plane')) {
    return <Plane aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
  }
  if (value.includes('ship') || value.includes('ferry') || value.includes('sea')) {
    return <Ship aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
  }
  if (value.includes('roundabout') || value.includes('rotary') || value.includes('uturn')) {
    return <RotateCw aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
  }
  if (value.includes('left')) {
    return <CornerUpLeft aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
  }
  if (value.includes('right')) {
    return <CornerUpRight aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
  }
  if (value.includes('arrive')) {
    return <Flag aria-hidden="true" className="h-3.5 w-3.5 text-success" />
  }
  if (value.includes('depart')) {
    return <Navigation aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
  }
  return <ArrowUp aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
}

export default function DirectionsPanel({
  legs = [],
  activeLegIndex = 0,
  activeStepId = '',
  onSelectLeg,
  onSelectStep,
}) {
  const [stepsExpanded, setStepsExpanded] = useState(true)

  if (!legs.length) return null

  const safeIndex = Math.min(Math.max(0, activeLegIndex), legs.length - 1)
  const leg = legs[safeIndex]
  const sourceLabel =
    leg.source === 'google-maps'
      ? 'Google Maps'
      : leg.source === 'osrm-osm'
        ? 'Rute Jalan OSRM'
        : leg.legType === 'flight'
          ? 'Udara & Darat'
          : leg.legType === 'sea'
            ? 'Laut & Darat'
            : 'Estimasi Darat'

  return (
    <section aria-labelledby="judul-petunjuk-jalan" className="mt-3.5 border-t border-grullo/35 pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="judul-petunjuk-jalan" className="text-sm font-bold text-cafe-noir">
          Petunjuk jalan &amp; segmen rute ({legs.length})
        </h3>
        <button
          type="button"
          onClick={() => setStepsExpanded((prev) => !prev)}
          aria-expanded={stepsExpanded}
          className="btn btn-outline btn-sm"
        >
          <span>{stepsExpanded ? 'Ringkas' : 'Lihat langkah'}</span>
          {stepsExpanded ? (
            <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {legs.length > 1 ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="tablist" aria-label="Pilih segmen perjalanan">
          {legs.map((item, idx) => {
            const active = idx === safeIndex
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectLeg?.(idx, true)}
                className={`chip ${active ? 'active' : ''}`}
              >
                <span className="font-bold">{idx + 1}.</span>
                <span className="max-w-[9.5rem] truncate">
                  {item.from.type === 'origin' ? item.from.label : item.from.area || item.from.label} →{' '}
                  {item.to.area || item.to.label}
                </span>
              </button>
            )
          })}
        </div>
      ) : null}

      <div className="card-cream mt-2.5 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-cafe-noir">
              {leg.from.type === 'origin' ? `Dari ${leg.from.label}` : leg.from.label} → {leg.to.label}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-coffee">
              <span className="badge text-[10.5px]">{sourceLabel}</span>
              <span className="font-semibold text-cafe-noir">
                {formatDistanceLabel(leg.distanceMeters)} · {formatDurationLabel(leg.durationSeconds)}
              </span>
              <span>· {leg.steps.length} langkah</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectLeg?.(safeIndex, true)}
              className="btn btn-outline btn-sm"
            >
              <MapPin aria-hidden="true" className="h-3 w-3 text-ebony" />
              <span>Fokus peta</span>
            </button>
            {leg.googleMapsUrl ? (
              <a
                href={leg.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ebony btn-sm"
              >
                <span>Google Maps</span>
                <ExternalLink aria-hidden="true" className="h-3 w-3" />
              </a>
            ) : null}
          </div>
        </div>

        {stepsExpanded ? (
          <ol
            className="mt-2.5 max-h-[160px] space-y-1.5 overflow-y-auto border-t border-grullo/35 pt-2.5 pr-1"
            aria-label={`Langkah petunjuk jalan segmen ${safeIndex + 1}`}
          >
            {leg.steps.map((step, sIdx) => {
              const selected = activeStepId === `${leg.id}:${step.id}`
              return (
                <li key={`${leg.id}-${step.id}-${sIdx}`}>
                  <button
                    type="button"
                    onClick={() => onSelectStep?.(safeIndex, step)}
                    className={`flex w-full items-center gap-2 rounded-[12px] border px-2.5 py-2 text-left transition-colors ${
                      selected
                        ? 'border-ebony bg-white text-cafe-noir shadow-hair'
                        : 'border-transparent bg-white/70 text-coffee hover:bg-white hover:text-cafe-noir'
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-grullo/50 bg-old-lace">
                      <ManeuverIcon maneuver={step.maneuver} />
                    </span>
                    <span className="min-w-0 flex-1 text-xs font-medium leading-snug text-cafe-noir">
                      {step.instruction}
                    </span>
                    {(step.distanceText || step.durationText) ? (
                      <span className="shrink-0 whitespace-nowrap rounded-pill bg-old-lace px-2 py-0.5 text-[10.5px] font-medium text-coffee">
                        {step.distanceText || step.durationText}
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ol>
        ) : null}
      </div>
    </section>
  )
}
