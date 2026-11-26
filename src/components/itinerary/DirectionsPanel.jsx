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
    return <Plane aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
  }
  if (value.includes('ship') || value.includes('ferry') || value.includes('sea')) {
    return <Ship aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
  }
  if (value.includes('roundabout') || value.includes('rotary') || value.includes('uturn')) {
    return <RotateCw aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
  }
  if (value.includes('left')) {
    return <CornerUpLeft aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
  }
  if (value.includes('right')) {
    return <CornerUpRight aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
  }
  if (value.includes('arrive')) {
    return <Flag aria-hidden="true" className="h-3.5 w-3.5 text-success" />
  }
  if (value.includes('depart')) {
    return <Navigation aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
  }
  return <ArrowUp aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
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
    <section
      aria-labelledby="judul-petunjuk-jalan"
      className="mt-4 border-t border-line pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="judul-petunjuk-jalan" className="font-sans text-[0.86rem] font-bold text-navy">
          Petunjuk jalan &amp; segmen rute ({legs.length})
        </h3>
        <button
          type="button"
          onClick={() => setStepsExpanded((prev) => !prev)}
          aria-expanded={stepsExpanded}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-control border border-line bg-canvas px-2.5 py-1 text-[0.72rem] font-medium text-ocean hover:border-ocean"
        >
          <span>{stepsExpanded ? 'Ringkas' : 'Lihat langkah'}</span>
          {stepsExpanded ? (
            <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Tab Segmen Horizontal (tidak menumpuk ke bawah) */}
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
                className={`pressable inline-flex min-h-[34px] items-center gap-1.5 rounded-control border px-2.5 py-1 text-[0.72rem] transition-colors ${
                  active
                    ? 'border-ocean bg-ice font-semibold text-navy'
                    : 'border-line bg-canvas text-body hover:border-ocean/50 hover:text-navy'
                }`}
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-pill bg-paper text-[0.65rem] font-bold text-ocean">
                  {idx + 1}
                </span>
                <span className="max-w-[11rem] truncate">
                  {item.from.type === 'origin' ? item.from.label : item.from.area || item.from.label} → {item.to.area || item.to.label}
                </span>
              </button>
            )
          })}
        </div>
      ) : null}

      {/* Kartu Ringkas Segmen Aktif */}
      <div className="mt-2.5 rounded-card border border-ocean/45 bg-subtle/45 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-navy">
              {leg.from.type === 'origin' ? `Dari ${leg.from.label}` : leg.from.label} → {leg.to.label}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.7rem] text-muted">
              <span className="rounded-control border border-ocean/30 bg-paper px-1.5 py-0.5 font-medium text-ocean">
                {sourceLabel}
              </span>
              <span className="font-medium text-navy">
                {formatDistanceLabel(leg.distanceMeters)} · {formatDurationLabel(leg.durationSeconds)}
              </span>
              <span>· {leg.steps.length} langkah</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectLeg?.(safeIndex, true)}
              className="pressable inline-flex min-h-[32px] items-center gap-1 rounded-control border border-line bg-paper px-2 py-1 text-[0.7rem] font-medium text-navy hover:border-ocean hover:text-ocean"
            >
              <MapPin aria-hidden="true" className="h-3 w-3 text-ocean" />
              <span>Fokus peta</span>
            </button>
            {leg.googleMapsUrl ? (
              <a
                href={leg.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pressable inline-flex min-h-[32px] items-center gap-1 rounded-control border border-ocean/40 bg-paper px-2 py-1 text-[0.7rem] font-semibold text-ocean hover:bg-ice"
              >
                <span>Google Maps</span>
                <ExternalLink aria-hidden="true" className="h-3 w-3" />
              </a>
            ) : null}
          </div>
        </div>

        {/* Daftar Langkah Gulir Rapi & Terbatas Tingginya */}
        {stepsExpanded ? (
          <ol
            className="mt-2 max-h-[160px] space-y-1 overflow-y-auto border-t border-line/70 pt-2 pr-1"
            aria-label={`Langkah petunjuk jalan segmen ${safeIndex + 1}`}
          >
            {leg.steps.map((step, sIdx) => {
              const selected = activeStepId === `${leg.id}:${step.id}`
              return (
                <li key={`${leg.id}-${step.id}-${sIdx}`}>
                  <button
                    type="button"
                    onClick={() => onSelectStep?.(safeIndex, step)}
                    className={`flex w-full items-center gap-2 rounded-input px-2 py-1.5 text-left transition-colors ${
                      selected
                        ? 'bg-paper ring-1 ring-ocean text-navy'
                        : 'hover:bg-paper/70 text-body'
                    }`}
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-pill border border-line bg-canvas">
                      <ManeuverIcon maneuver={step.maneuver} />
                    </span>
                    <span className="min-w-0 flex-1 text-[0.76rem] font-medium leading-snug text-navy">
                      {step.instruction}
                    </span>
                    {(step.distanceText || step.durationText) ? (
                      <span className="shrink-0 whitespace-nowrap rounded-control bg-canvas/80 px-1.5 py-0.5 text-[0.66rem] text-muted">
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
