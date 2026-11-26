import { Clock, ExternalLink, MapPin, Minus, Navigation, Plus } from 'lucide-react'
import { formatDistanceLabel, formatDurationLabel } from '../../services/routingService'

export default function MapWaypointCard({
  activeStop,
  activeStopIndex,
  activeStopMapsUrl,
  activeLeg,
  firstActivity,
  stops,
  selectedStopId,
  legs,
  zoomPercent,
  onSelectStop,
  onZoomIn,
  onZoomOut,
}) {
  return (
    <>
      {activeStop ? (
        <article
          aria-label="Overlay detail titik terpilih"
          className="mt-2 rounded-card border border-ocean/40 bg-subtle/60 px-3 py-2 shadow-hair"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 truncate text-[0.68rem] font-bold uppercase tracking-wider text-ocean">
                <MapPin aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span>
                  Titik {activeStopIndex >= 0 ? activeStopIndex + 1 : 1} · {activeStop.area}, {activeStop.province}
                </span>
              </p>
              <p className="truncate font-display text-[0.94rem] leading-snug text-ivory">
                {activeStop.destination?.name || activeStop.name}
              </p>
            </div>

            {activeStopMapsUrl ? (
              <a
                href={activeStopMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pressable inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-control border border-ocean/50 bg-paper px-2 py-1 text-[0.68rem] font-semibold text-ocean hover:bg-ice"
              >
                <span>Maps</span>
                <ExternalLink aria-hidden="true" className="h-2.5 w-2.5" />
              </a>
            ) : null}
          </div>

          {(activeLeg || firstActivity) ? (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.68rem] text-body">
              {activeLeg ? (
                <span className="inline-flex items-center gap-1">
                  <Navigation aria-hidden="true" className="h-3 w-3 text-ocean" />
                  Dari {activeLeg.from.type === 'origin' ? activeLeg.from.label : activeLeg.from.area}:{' '}
                  <strong className="text-navy">{formatDistanceLabel(activeLeg.distanceMeters)}</strong> (
                  {formatDurationLabel(activeLeg.durationSeconds)})
                </span>
              ) : null}
              {firstActivity ? (
                <span className="inline-flex items-center gap-1 truncate text-muted">
                  <Clock aria-hidden="true" className="h-3 w-3 text-ocean" />
                  {firstActivity.startTime || '08:00'} · {firstActivity.title}
                </span>
              ) : null}
            </div>
          ) : null}
        </article>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        <ol className="flex flex-wrap gap-1.5 text-[0.76rem] text-body">
          {stops.map((stop, index) => {
            const isSelected = selectedStopId === stop.id
            const label = stop.destination?.name ?? stop.name
            const legIndex = legs.findIndex((leg) => leg.to?.id === stop.id)
            return (
              <li key={stop.id}>
                <button
                  type="button"
                  aria-label={`Pilih ${index + 1}. ${label}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectStop(stop, legIndex >= 0 ? legIndex : null)}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-control border px-2.5 py-1 text-left transition-colors ${
                    isSelected
                      ? 'border-ocean bg-ice font-bold text-ocean'
                      : 'border-line bg-paper hover:border-ocean/50 hover:text-ocean'
                  }`}
                >
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill text-[0.68rem] font-bold transition-colors ${
                      isSelected ? 'bg-action text-canvas' : 'bg-ice text-ocean'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="max-w-[9.5rem] truncate">{label}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="flex items-center gap-1.5 text-[0.74rem] text-body">
          <button
            type="button"
            aria-label="Perbesar peta"
            disabled={zoomPercent >= 200}
            onClick={onZoomIn}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-paper text-ocean hover:bg-ice disabled:opacity-40"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <button
            type="button"
            aria-label="Perkecil peta"
            disabled={zoomPercent <= 100}
            onClick={onZoomOut}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-paper text-ocean hover:bg-ice disabled:opacity-40"
          >
            <Minus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <span className="ml-1 whitespace-nowrap">Zoom {zoomPercent}%</span>
        </div>
      </div>

      <p role="status" className="mt-2 text-xs text-muted">
        {activeStop
          ? `Dipilih: ${activeStopIndex >= 0 ? activeStopIndex + 1 : 1}. ${activeStop.destination?.name || activeStop.name}`
          : 'Pilih nomor untuk menyorot destinasi.'}
      </p>
    </>
  )
}
