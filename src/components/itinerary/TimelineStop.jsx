import { formatHours } from '../../lib/format'
import { Hotel, MoveRight } from 'lucide-react'

/** Satu blok hari dalam linimasa dengan tema dark amber yang konsisten. */
export default function TimelineStop({ stop, index, total, isLast, editable, onRemove, onToggle }) {
  return (
    <li className="relative pl-10 sm:pl-14">
      <span
        aria-hidden="true"
        className="absolute left-0 top-2 inline-flex h-7 w-7 items-center justify-center rounded-pill border border-sky bg-ice font-display text-[0.8rem] text-ocean sm:h-8 sm:w-8"
      >
        {index + 1}
      </span>
      {!isLast ? (
        <span
          aria-hidden="true"
          className="absolute left-[13px] top-11 h-[calc(100%-1rem)] w-px bg-line sm:left-[15px]"
        />
      ) : null}

      <div className="pb-10">
        <p className="text-[0.74rem] font-bold uppercase tracking-[0.09em] text-muted">
          {stop.startDay === stop.endDay
            ? `Hari ${stop.startDay}`
            : `Hari ${stop.startDay} sampai ${stop.endDay}`}
          {' · '}
          <span className="text-body">{stop.area}, {stop.province}</span>
        </p>
        <h3 className="mt-1.5 font-display text-[1.45rem] leading-snug text-navy">{stop.name}</h3>

        <p className="mt-2 inline-flex items-center gap-2 text-[0.85rem] text-body">
          <MoveRight aria-hidden="true" className="h-4 w-4 text-ocean" strokeWidth={2} />
          {index === 0
            ? `Perjalanan awal, ${formatHours(stop.travelIn.hours)} dengan ${stop.travelIn.mode.toLowerCase()}`
            : `Dari titik sebelumnya, ${formatHours(stop.travelIn.hours)} (${stop.travelIn.mode})`}
        </p>

        <p className="mt-2 inline-flex items-center gap-2 text-[0.85rem] text-body">
          <Hotel aria-hidden="true" className="h-4 w-4 text-ocean" strokeWidth={2} />
          {stop.lodging}
        </p>

        <ul className="mt-4 space-y-2 border-l border-line pl-4 text-body">
          {stop.activities.map((activity, activityIndex) => (
            <li key={`${stop.id}-${activityIndex}`} className="text-[0.89rem] leading-relaxed">
              <span className="font-semibold text-navy">Hari {activity.day}:</span> {activity.title}
              <span className="block text-[0.84rem] text-muted">{activity.detail}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-4">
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
