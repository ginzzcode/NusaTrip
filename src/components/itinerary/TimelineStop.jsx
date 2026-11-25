import { Clock, ExternalLink, Hotel, MapPin, MoveRight, Navigation } from 'lucide-react'
import { addDays, formatDate, formatHours } from '../../lib/format'
import { buildGoogleMapsPlaceUrl } from '../../services/googleMapsService'

const SLOT_LABELS = {
  pagi: 'Pagi',
  siang: 'Siang',
  sore: 'Sore',
  malam: 'Malam',
}

/** Satu blok destinasi & jadwal kronologis harian dalam timeline itinerary. */
export default function TimelineStop({
  stop,
  index,
  total,
  isLast,
  editable,
  isSelected = false,
  onSelectOnMap,
  onRemove,
  onToggle,
}) {
  const dayNumbers = Array.from(
    new Set((stop.activities || []).map((item) => Math.max(1, Number(item.day) || 1))),
  ).sort((a, b) => a - b)

  const defaultCoords = stop.destination?.coordinates || null

  return (
    <li className="relative pl-10 sm:pl-14">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-2 inline-flex h-7 w-7 items-center justify-center rounded-pill border font-display text-[0.8rem] sm:h-8 sm:w-8 ${
          isSelected
            ? 'border-action bg-action text-canvas'
            : 'border-sky bg-ice text-ocean'
        }`}
      >
        {index + 1}
      </span>
      {!isLast ? (
        <span
          aria-hidden="true"
          className="absolute left-[13px] top-11 h-[calc(100%-1rem)] w-px bg-line sm:left-[15px]"
        />
      ) : null}

      <div
        className={`mb-8 rounded-panel border p-5 transition-colors sm:p-6 ${
          isSelected ? 'border-ocean/60 bg-paper shadow-soft' : 'border-line bg-paper/90'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[0.74rem] font-bold uppercase tracking-[0.09em] text-muted">
              {stop.startDay === stop.endDay
                ? `Hari ${stop.startDay}`
                : `Hari ${stop.startDay} sampai ${stop.endDay}`}
              {stop.date ? ` · ${formatDate(stop.date)}` : ''}
              {' · '}
              <span className="text-body">{stop.area}, {stop.province}</span>
            </p>
            <h3 className="mt-1.5 font-display text-[1.45rem] leading-snug text-navy">{stop.name}</h3>
          </div>

          {onSelectOnMap ? (
            <button
              type="button"
              onClick={() => onSelectOnMap(stop.id)}
              className="pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-btn border border-ocean/45 bg-ice px-3 py-1.5 text-xs font-semibold text-ocean hover:border-ocean"
            >
              <Navigation aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Lihat di peta &amp; rute</span>
            </button>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[0.84rem] text-body">
          <p className="inline-flex items-center gap-2">
            <MoveRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" strokeWidth={2} />
            <span>
              {index === 0
                ? `${stop.travelIn.mode || 'Perjalanan awal'} · estimasi ${formatHours(stop.travelIn.hours)}`
                : `Dari titik sebelumnya · ${formatHours(stop.travelIn.hours)} (${stop.travelIn.mode})`}
            </span>
          </p>

          <p className="inline-flex items-center gap-2">
            <Hotel aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" strokeWidth={2} />
            <span>{stop.lodging}</span>
          </p>
        </div>

        {/* Timeline Harian Kronologis */}
        <div className="mt-5 space-y-5 border-t border-line pt-4">
          {dayNumbers.map((relDay) => {
            const absDay = stop.startDay + relDay - 1
            const calDate = stop.date ? addDays(stop.date, relDay - 1) : ''
            const dayActivities = (stop.activities || []).filter(
              (item) => (Number(item.day) || 1) === relDay,
            )

            return (
              <div key={`${stop.id}-day-${relDay}`}>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-ocean">
                  Hari {absDay}
                  {calDate ? ` · ${formatDate(calDate)}` : ''}
                </p>

                <ol className="mt-2.5 space-y-2.5 border-l-2 border-ocean/30 pl-4">
                  {dayActivities.map((activity, actIdx) => {
                    const slotText = SLOT_LABELS[activity.timeSlot] || ''
                    const timeLabel = activity.startTime
                      ? activity.endTime
                        ? `${activity.startTime} – ${activity.endTime}`
                        : activity.startTime
                      : ''
                    const placeLink = buildGoogleMapsPlaceUrl(
                      activity.placeQuery || `${stop.name}, ${stop.area}`,
                      defaultCoords,
                    )

                    return (
                      <li
                        key={`${stop.id}-d${relDay}-a${actIdx}`}
                        className="rounded-card border border-line/80 bg-subtle/50 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {timeLabel ? (
                              <time className="inline-flex items-center gap-1 rounded-control border border-ocean/35 bg-ice px-2 py-0.5 text-[0.72rem] font-semibold text-ocean">
                                <Clock aria-hidden="true" className="h-3 w-3" />
                                {timeLabel}
                              </time>
                            ) : null}
                            {slotText ? (
                              <span className="rounded-pill bg-paper px-2 py-0.5 text-[0.68rem] font-medium uppercase tracking-wider text-body border border-line">
                                {slotText}
                              </span>
                            ) : null}
                            {activity.suggestedVisitMinutes ? (
                              <span className="text-[0.7rem] text-muted">
                                ~{activity.suggestedVisitMinutes} mnt
                              </span>
                            ) : null}
                          </div>

                          <a
                            href={placeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[0.72rem] font-medium text-ocean hover:underline"
                          >
                            <span>Google Maps</span>
                            <ExternalLink aria-hidden="true" className="h-3 w-3" />
                          </a>
                        </div>

                        <p className="mt-2 text-[0.94rem] font-semibold text-navy">
                          {activity.title || 'Aktivitas terjadwal'}
                        </p>
                        <p className="mt-1 text-[0.84rem] leading-relaxed text-body">
                          {activity.detail}
                        </p>

                        {(activity.placeQuery || activity.transportNote) ? (
                          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.73rem] text-muted">
                            {activity.placeQuery ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin aria-hidden="true" className="h-3 w-3 text-ocean" />
                                {activity.placeQuery}
                              </span>
                            ) : null}
                            {activity.transportNote ? (
                              <span className="inline-flex items-center gap-1">
                                <MoveRight aria-hidden="true" className="h-3 w-3 text-ocean" />
                                {activity.transportNote}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </li>
                    )
                  })}
                </ol>
              </div>
            )
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
          <p className="text-[0.86rem] text-muted">
            <span>Perkiraan biaya destinasi ini: </span>
            <span className="font-semibold text-navy">Rp {stop.cost.toLocaleString('id-ID')}</span>
            <span> per orang</span>
          </p>

          {editable ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onToggle(stop.id)}
                className="link-subtle inline-flex min-h-[44px] items-center text-[0.82rem] font-semibold text-ocean underline decoration-ocean/50 underline-offset-4 hover:decoration-ocean"
              >
                Pindahkan urutan
              </button>
              {total > 1 ? (
                <button
                  type="button"
                  onClick={() => onRemove(stop.id)}
                  className="link-subtle inline-flex min-h-[44px] items-center text-[0.82rem] font-semibold text-muted underline decoration-muted/40 underline-offset-4 hover:text-danger"
                >
                  Hapus dari rute
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </li>
  )
}
