import {
  ArrowUp,
  ChevronRight,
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
  if (!legs.length) return null

  return (
    <section
      aria-labelledby="judul-petunjuk-jalan"
      className="mt-5 border-t border-line pt-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="judul-petunjuk-jalan" className="font-sans text-[0.88rem] font-bold text-navy">
          Petunjuk jalan &amp; segmen rute ({legs.length})
        </h3>
        <span className="text-[0.72rem] text-muted">
          Klik segmen untuk melihat detail belokan &amp; sorot di peta
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        {legs.map((leg, idx) => {
          const isActiveLeg = idx === activeLegIndex
          const sourceLabel =
            leg.source === 'google-maps'
              ? 'Google Maps Directions'
              : leg.source === 'osrm-osm'
                ? 'Rute Jalan OSRM'
                : leg.legType === 'flight'
                  ? 'Rute Udara & Darat'
                  : leg.legType === 'sea'
                    ? 'Rute Laut & Darat'
                    : 'Estimasi Darat'

          return (
            <details
              key={leg.id}
              open={isActiveLeg}
              className={`directions-disclosure rounded-card border transition-colors ${
                isActiveLeg ? 'border-ocean/60 bg-ice/80' : 'border-line bg-subtle/40'
              }`}
            >
              <summary
                onClick={() => onSelectLeg?.(idx)}
                className="flex min-h-[48px] cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-xs sm:text-[0.82rem]"
              >
                <ChevronRight
                  aria-hidden="true"
                  className="disclosure-chevron h-4 w-4 shrink-0 text-ocean"
                />
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-paper text-[0.68rem] font-bold text-ocean border border-line">
                  {idx + 1}
                </span>
                <span className="min-w-0 flex-1 font-semibold text-navy truncate">
                  {leg.from.type === 'origin' ? `Dari ${leg.from.label}` : leg.from.label} → {leg.to.label}
                </span>
                <span className="shrink-0 rounded-pill border border-line bg-paper px-2 py-0.5 text-[0.7rem] font-medium text-ocean">
                  {formatDistanceLabel(leg.distanceMeters)} · {formatDurationLabel(leg.durationSeconds)}
                </span>
              </summary>

              <div className="border-t border-line/80 px-3.5 py-3 text-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[0.72rem] text-body">
                    <span className="rounded-control border border-ocean/25 bg-paper px-2 py-0.5 font-medium text-ocean">
                      {sourceLabel}
                    </span>
                    <span>{leg.summary}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectLeg?.(idx, true)}
                      className="pressable inline-flex min-h-[36px] items-center gap-1 rounded-control border border-line bg-paper px-2.5 py-1 text-[0.72rem] font-medium text-navy hover:border-ocean hover:text-ocean"
                    >
                      <MapPin aria-hidden="true" className="h-3 w-3 text-ocean" />
                      <span>Fokus peta</span>
                    </button>
                    {leg.googleMapsUrl ? (
                      <a
                        href={leg.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pressable inline-flex min-h-[36px] items-center gap-1 rounded-control border border-ocean/40 bg-paper px-2.5 py-1 text-[0.72rem] font-semibold text-ocean hover:bg-ice"
                      >
                        <span>Google Maps</span>
                        <ExternalLink aria-hidden="true" className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                </div>

                <ol className="space-y-1.5" aria-label={`Langkah petunjuk jalan segmen ${idx + 1}`}>
                  {leg.steps.map((step, sIdx) => {
                    const selected = activeStepId === `${leg.id}:${step.id}`
                    return (
                      <li key={`${leg.id}-${step.id}-${sIdx}`}>
                        <button
                          type="button"
                          onClick={() => onSelectStep?.(idx, step)}
                          className={`flex w-full items-start gap-2.5 rounded-input px-2.5 py-2 text-left transition-colors ${
                            selected
                              ? 'bg-paper ring-1 ring-ocean text-navy'
                              : 'hover:bg-paper/70 text-body'
                          }`}
                        >
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-pill border border-line bg-canvas">
                            <ManeuverIcon maneuver={step.maneuver} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium leading-snug text-navy">
                              {step.instruction}
                            </span>
                            <span className="mt-0.5 block text-[0.7rem] text-muted">
                              {step.distanceText || ''}
                              {step.distanceText && step.durationText ? ' · ' : ''}
                              {step.durationText || ''}
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </details>
          )
        })}
      </div>
    </section>
  )
}
