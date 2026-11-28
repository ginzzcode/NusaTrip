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
          className="card-cream mt-2.5 px-3.5 py-2.5 shadow-hair"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 truncate text-[11px] font-bold uppercase tracking-wider text-ebony">
                <MapPin aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span>
                  Titik {activeStopIndex >= 0 ? activeStopIndex + 1 : 1} · {activeStop.area}, {activeStop.province}
                </span>
              </p>
              <p className="truncate text-[15px] font-bold leading-snug text-cafe-noir">
                {activeStop.destination?.name || activeStop.name}
              </p>
            </div>

            {activeStopMapsUrl ? (
              <a
                href={activeStopMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm shrink-0"
              >
                <span>Maps</span>
                <ExternalLink aria-hidden="true" className="h-3 w-3" />
              </a>
            ) : null}
          </div>

          {(activeLeg || firstActivity) ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-coffee">
              {activeLeg ? (
                <span className="inline-flex items-center gap-1">
                  <Navigation aria-hidden="true" className="h-3 w-3 text-ebony" />
                  Dari {activeLeg.from.type === 'origin' ? activeLeg.from.label : activeLeg.from.area}:{' '}
                  <strong className="text-cafe-noir">{formatDistanceLabel(activeLeg.distanceMeters)}</strong> (
                  {formatDurationLabel(activeLeg.durationSeconds)})
                </span>
              ) : null}
              {firstActivity ? (
                <span className="inline-flex items-center gap-1 truncate">
                  <Clock aria-hidden="true" className="h-3 w-3 text-ebony" />
                  {firstActivity.startTime || '08:00'} · {firstActivity.title}
                </span>
              ) : null}
            </div>
          ) : null}
        </article>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        <ol className="flex flex-wrap gap-1.5 text-xs text-coffee">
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
                  className={`chip ${isSelected ? 'active' : ''}`}
                >
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill text-[11px] font-bold ${
                      isSelected ? 'bg-old-lace text-ebony' : 'bg-ebony/15 text-ebony'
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

        <div className="flex items-center gap-1.5 text-xs text-coffee">
          <button
            type="button"
            aria-label="Perbesar peta"
            disabled={zoomPercent >= 200}
            onClick={onZoomIn}
            className="icon-circle-btn"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <button
            type="button"
            aria-label="Perkecil peta"
            disabled={zoomPercent <= 100}
            onClick={onZoomOut}
            className="icon-circle-btn"
          >
            <Minus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <span className="ml-1 whitespace-nowrap font-medium">Zoom {zoomPercent}%</span>
        </div>
      </div>

      <p role="status" className="mt-2 text-xs text-coffee">
        {activeStop
          ? `Dipilih: ${activeStopIndex >= 0 ? activeStopIndex + 1 : 1}. ${activeStop.destination?.name || activeStop.name}`
          : 'Pilih nomor untuk menyorot destinasi.'}
      </p>
    </>
  )
}
