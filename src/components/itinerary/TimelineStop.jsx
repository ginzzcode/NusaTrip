import { useId, useState } from 'react'
import { Check, Clock, ExternalLink, Hotel, MapPin, MoveRight, Navigation, Pencil, Plus, Trash2, X } from 'lucide-react'
import { addDays, formatDate, formatHours } from '../../lib/format'
import { buildGoogleMapsPlaceUrl } from '../../services/googleMapsService'

const SLOT_LABELS = {
  pagi: 'Pagi',
  siang: 'Siang',
  sore: 'Sore',
  malam: 'Malam',
}

function calcVisitMinutes(startTime, endTime, fallback = 90) {
  const m1 = /^(\d{1,2}):(\d{2})$/.exec(String(startTime || '').trim())
  const m2 = /^(\d{1,2}):(\d{2})$/.exec(String(endTime || '').trim())
  if (!m1 || !m2) return fallback
  const diff = Number(m2[1]) * 60 + Number(m2[2]) - (Number(m1[1]) * 60 + Number(m1[2]))
  return diff >= 5 && diff <= 720 ? diff : fallback
}

function sortStopActivities(items) {
  return [...items].sort(
    (a, b) => (Number(a.day) || 1) - (Number(b.day) || 1) || String(a.startTime || '').localeCompare(String(b.startTime || '')),
  )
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
  onUpdateStop,
}) {
  const baseId = useId()
  const [editingLodging, setEditingLodging] = useState(false)
  const [lodgingDraft, setLodgingDraft] = useState(stop.lodging || '')
  const [editingIdx, setEditingIdx] = useState(null)
  const [activityDraft, setActivityDraft] = useState(null)
  const [addingDay, setAddingDay] = useState(null)
  const [newActivityDraft, setNewActivityDraft] = useState({
    title: '',
    startTime: '19:00',
    endTime: '20:30',
    timeSlot: 'malam',
    placeQuery: stop.area ? `${stop.name}, ${stop.area}` : stop.name,
    transportNote: 'Transport lokal',
    detail: '',
  })

  const canEditItems = Boolean(editable && onUpdateStop)
  const stopDayCount = Math.max(1, (stop.endDay || 1) - (stop.startDay || 1) + 1)
  const activityDays = (stop.activities || []).map((item) => Math.max(1, Number(item.day) || 1))
  const dayNumbers = Array.from(
    new Set([
      ...Array.from({ length: stopDayCount }, (_, i) => i + 1),
      ...activityDays,
    ]),
  ).sort((a, b) => a - b)

  const defaultCoords = stop.customCoordinates || stop.destination?.coordinates || null
  const indexedActivities = (stop.activities || []).map((item, rawIdx) => ({ ...item, _rawIdx: rawIdx }))

  const startEditActivity = (activity) => {
    setAddingDay(null)
    setEditingIdx(activity._rawIdx)
    setActivityDraft({
      title: activity.title || '',
      startTime: activity.startTime || '09:00',
      endTime: activity.endTime || '11:00',
      timeSlot: activity.timeSlot || 'pagi',
      placeQuery: activity.placeQuery || `${stop.name}, ${stop.area}`,
      transportNote: activity.transportNote || '',
      detail: activity.detail || '',
    })
  }

  const saveEditActivity = (event) => {
    event.preventDefault()
    if (editingIdx === null || !activityDraft || !onUpdateStop) return
    const nextActivities = (stop.activities || []).map((item, idx) => {
      if (idx !== editingIdx) return item
      return {
        ...item,
        title: activityDraft.title.trim() || item.title || 'Aktivitas terjadwal',
        startTime: activityDraft.startTime || item.startTime,
        endTime: activityDraft.endTime || item.endTime,
        timeSlot: activityDraft.timeSlot || item.timeSlot,
        placeQuery: activityDraft.placeQuery.trim(),
        transportNote: activityDraft.transportNote.trim(),
        detail: activityDraft.detail.trim() || item.detail,
        suggestedVisitMinutes: calcVisitMinutes(
          activityDraft.startTime,
          activityDraft.endTime,
          item.suggestedVisitMinutes || 90,
        ),
      }
    })
    onUpdateStop(stop.id, { activities: sortStopActivities(nextActivities) }, 'Jadwal aktivitas diperbarui.')
    setEditingIdx(null)
    setActivityDraft(null)
  }

  const deleteActivity = (rawIdx) => {
    if (!onUpdateStop) return
    const nextActivities = (stop.activities || []).filter((_, idx) => idx !== rawIdx)
    onUpdateStop(stop.id, { activities: nextActivities }, 'Aktivitas dihapus dari hari ini.')
    if (editingIdx === rawIdx) {
      setEditingIdx(null)
      setActivityDraft(null)
    }
  }

  const startAddActivity = (relDay) => {
    setEditingIdx(null)
    setAddingDay(relDay)
    setNewActivityDraft({
      title: '',
      startTime: '19:00',
      endTime: '20:30',
      timeSlot: 'malam',
      placeQuery: stop.area ? `${stop.name}, ${stop.area}` : stop.name,
      transportNote: 'Kendaraan lokal',
      detail: '',
    })
  }

  const saveNewActivity = (event) => {
    event.preventDefault()
    if (addingDay === null || !onUpdateStop || !newActivityDraft.title.trim()) return
    const added = {
      day: addingDay,
      title: newActivityDraft.title.trim(),
      startTime: newActivityDraft.startTime || '19:00',
      endTime: newActivityDraft.endTime || '20:30',
      timeSlot: newActivityDraft.timeSlot || 'malam',
      placeQuery: newActivityDraft.placeQuery.trim() || stop.name,
      transportNote: newActivityDraft.transportNote.trim() || 'Transport lokal',
      detail: newActivityDraft.detail.trim() || `Aktivitas tambahan di ${stop.name}.`,
      suggestedVisitMinutes: calcVisitMinutes(newActivityDraft.startTime, newActivityDraft.endTime, 90),
    }
    onUpdateStop(
      stop.id,
      { activities: sortStopActivities([...(stop.activities || []), added]) },
      `Aktivitas baru ditambahkan ke Hari ${(stop.startDay || 1) + addingDay - 1}.`,
    )
    setAddingDay(null)
  }

  return (
    <li className="relative pl-8 sm:pl-11">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-pill border font-display text-[0.75rem] sm:h-7 sm:w-7 ${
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
          className="absolute left-[11px] top-9 h-[calc(100%-0.5rem)] w-px bg-line sm:left-[13px]"
        />
      ) : null}

      <div
        className={`mb-4 rounded-panel border p-3.5 transition-colors sm:p-4 ${
          isSelected ? 'border-ocean/60 bg-paper shadow-soft' : 'border-line bg-paper/90'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.09em] text-muted">
              {stop.startDay === stop.endDay
                ? `Hari ${stop.startDay}`
                : `Hari ${stop.startDay} sampai ${stop.endDay}`}
              {stop.date ? ` · ${formatDate(stop.date)}` : ''}
              {' · '}
              <span className="text-body">{stop.area}, {stop.province}</span>
            </p>
            <h3 className="mt-1 font-display text-[1.22rem] leading-snug text-navy">{stop.name}</h3>
          </div>

          {onSelectOnMap ? (
            <button
              type="button"
              onClick={() => onSelectOnMap(stop.id)}
              className="pressable inline-flex min-h-[34px] items-center gap-1.5 rounded-btn border border-ocean/45 bg-ice px-2.5 py-1 text-[0.74rem] font-semibold text-ocean hover:border-ocean"
            >
              <Navigation aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Lihat di peta &amp; rute</span>
            </button>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.8rem] text-body">
          <p className="inline-flex items-center gap-2">
            <MoveRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" strokeWidth={2} />
            <span>
              {index === 0
                ? `${stop.travelIn.mode || 'Perjalanan awal'} · estimasi ${formatHours(stop.travelIn.hours)}`
                : `Dari titik sebelumnya · ${formatHours(stop.travelIn.hours)} (${stop.travelIn.mode})`}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Hotel aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" strokeWidth={2} />
            {editingLodging ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  onUpdateStop?.(stop.id, { lodging: lodgingDraft.trim() || stop.lodging }, 'Penginapan diperbarui.')
                  setEditingLodging(false)
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <label htmlFor={`${baseId}-lodging`} className="sr-only">
                  Nama atau pilihan penginapan
                </label>
                <input
                  id={`${baseId}-lodging`}
                  type="text"
                  value={lodgingDraft}
                  onChange={(event) => setLodgingDraft(event.target.value)}
                  className="field min-h-[36px] w-64 py-1 text-xs"
                  placeholder="Tulis nama hotel / vila"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-control border border-ocean bg-ice px-2.5 py-1 text-xs font-semibold text-ocean"
                >
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLodgingDraft(stop.lodging || '')
                    setEditingLodging(false)
                  }}
                  className="inline-flex min-h-[36px] items-center rounded-control border border-line px-2 py-1 text-xs text-muted hover:text-navy"
                >
                  Batal
                </button>
              </form>
            ) : (
              <>
                <span>{stop.lodging}</span>
                {canEditItems ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLodgingDraft(stop.lodging || '')
                      setEditingLodging(true)
                    }}
                    aria-label={`Ubah penginapan ${stop.name}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ocean hover:underline"
                  >
                    <Pencil aria-hidden="true" className="h-3 w-3" />
                    Ubah
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        {/* Timeline Harian Kronologis */}
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          {dayNumbers.map((relDay) => {
            const absDay = stop.startDay + relDay - 1
            const calDate = stop.date ? addDays(stop.date, relDay - 1) : ''
            const dayActivities = indexedActivities.filter((item) => (Number(item.day) || 1) === relDay)

            return (
              <div key={`${stop.id}-day-${relDay}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-ocean">
                    Hari {absDay}
                    {calDate ? ` · ${formatDate(calDate)}` : ''}
                  </p>
                  {canEditItems && addingDay !== relDay ? (
                    <button
                      type="button"
                      onClick={() => startAddActivity(relDay)}
                      className="inline-flex items-center gap-1 rounded-control border border-line bg-subtle px-2 py-0.5 text-[0.7rem] font-medium text-ocean hover:border-ocean"
                    >
                      <Plus aria-hidden="true" className="h-3 w-3" />
                      <span>Tambah aktivitas</span>
                    </button>
                  ) : null}
                </div>

                <ol className="mt-1.5 space-y-1.5 border-l-2 border-ocean/30 pl-3">
                  {dayActivities.map((activity) => {
                    const isEditingThis = editingIdx === activity._rawIdx && activityDraft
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
                        key={`${stop.id}-d${relDay}-a${activity._rawIdx}`}
                        className="rounded-card border border-line/80 bg-subtle/50 p-2.5"
                      >
                        {isEditingThis ? (
                          <form onSubmit={saveEditActivity} className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-ocean">Sunting jadwal aktivitas</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingIdx(null)
                                  setActivityDraft(null)
                                }}
                                aria-label="Tutup form sunting"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-control text-muted hover:text-navy"
                              >
                                <X aria-hidden="true" className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="grid gap-2.5 sm:grid-cols-2">
                              <div className="sm:col-span-2">
                                <label htmlFor={`${baseId}-edit-title`} className="mb-1 block text-xs text-muted">
                                  Nama aktivitas
                                </label>
                                <input
                                  id={`${baseId}-edit-title`}
                                  type="text"
                                  required
                                  value={activityDraft.title}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, title: event.target.value }))}
                                  className="field min-h-[38px] py-1.5 text-sm"
                                />
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-start`} className="mb-1 block text-xs text-muted">
                                  Jam mulai
                                </label>
                                <input
                                  id={`${baseId}-edit-start`}
                                  type="time"
                                  value={activityDraft.startTime}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, startTime: event.target.value }))}
                                  className="field min-h-[38px] py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-end`} className="mb-1 block text-xs text-muted">
                                  Jam selesai
                                </label>
                                <input
                                  id={`${baseId}-edit-end`}
                                  type="time"
                                  value={activityDraft.endTime}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, endTime: event.target.value }))}
                                  className="field min-h-[38px] py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-slot`} className="mb-1 block text-xs text-muted">
                                  Sesi waktu
                                </label>
                                <select
                                  id={`${baseId}-edit-slot`}
                                  value={activityDraft.timeSlot}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, timeSlot: event.target.value }))}
                                  className="field min-h-[38px] py-1.5 text-xs"
                                >
                                  <option value="pagi">Pagi</option>
                                  <option value="siang">Siang</option>
                                  <option value="sore">Sore</option>
                                  <option value="malam">Malam</option>
                                </select>
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-place`} className="mb-1 block text-xs text-muted">
                                  Lokasi / area
                                </label>
                                <input
                                  id={`${baseId}-edit-place`}
                                  type="text"
                                  value={activityDraft.placeQuery}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, placeQuery: event.target.value }))}
                                  className="field min-h-[38px] py-1.5 text-xs"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label htmlFor={`${baseId}-edit-detail`} className="mb-1 block text-xs text-muted">
                                  Catatan / detail kegiatan
                                </label>
                                <textarea
                                  id={`${baseId}-edit-detail`}
                                  rows={2}
                                  value={activityDraft.detail}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, detail: event.target.value }))}
                                  className="field py-1.5 text-xs"
                                />
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="submit"
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-btn border border-ocean bg-ice px-3.5 py-1.5 text-xs font-semibold text-ocean hover:border-ocean"
                              >
                                <Check aria-hidden="true" className="h-3.5 w-3.5" />
                                Simpan aktivitas
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingIdx(null)
                                  setActivityDraft(null)
                                }}
                                className="inline-flex min-h-[38px] items-center rounded-btn border border-line px-3 py-1.5 text-xs text-body hover:text-navy"
                              >
                                Batal
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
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

                              <div className="flex flex-wrap items-center gap-2">
                                {canEditItems ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startEditActivity(activity)}
                                      aria-label={`Sunting ${activity.title || 'aktivitas'}`}
                                      className="inline-flex items-center gap-1 rounded-control border border-line bg-paper px-2 py-1 text-[0.7rem] font-medium text-navy hover:border-ocean hover:text-ocean"
                                    >
                                      <Pencil aria-hidden="true" className="h-3 w-3" />
                                      <span>Sunting</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteActivity(activity._rawIdx)}
                                      title="Hapus aktivitas"
                                      aria-label={`Keluarkan aktivitas ${activity.title || 'ini'}`}
                                      className="inline-flex items-center gap-1 rounded-control border border-line bg-paper px-2 py-1 text-[0.7rem] font-medium text-muted hover:border-danger/60 hover:text-danger"
                                    >
                                      <Trash2 aria-hidden="true" className="h-3 w-3" />
                                    </button>
                                  </>
                                ) : null}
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
                            </div>

                            <p className="mt-1 text-[0.86rem] font-semibold text-navy">
                              {activity.title || 'Aktivitas terjadwal'}
                            </p>
                            <p className="mt-0.5 text-[0.78rem] leading-snug text-body">
                              {activity.detail}
                            </p>

                            {(activity.placeQuery || activity.transportNote) ? (
                              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.71rem] text-muted">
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
                          </>
                        )}
                      </li>
                    )
                  })}

                  {canEditItems && addingDay === relDay ? (
                    <li className="rounded-card border border-ocean/45 bg-ice/60 p-3.5">
                      <form onSubmit={saveNewActivity} className="space-y-3">
                        <p className="text-xs font-semibold text-ocean">Tambah kegiatan baru di Hari {absDay}</p>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label htmlFor={`${baseId}-new-title`} className="mb-1 block text-xs text-muted">
                              Nama kegiatan *
                            </label>
                            <input
                              id={`${baseId}-new-title`}
                              type="text"
                              required
                              value={newActivityDraft.title}
                              onChange={(event) => setNewActivityDraft((d) => ({ ...d, title: event.target.value }))}
                              placeholder="Misal: Kafe Braga atau Pasar Seni"
                              className="field min-h-[38px] py-1.5 text-sm"
                            />
                          </div>
                          <div>
                            <label htmlFor={`${baseId}-new-start`} className="mb-1 block text-xs text-muted">
                              Jam mulai
                            </label>
                            <input
                              id={`${baseId}-new-start`}
                              type="time"
                              value={newActivityDraft.startTime}
                              onChange={(event) => setNewActivityDraft((d) => ({ ...d, startTime: event.target.value }))}
                              className="field min-h-[38px] py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label htmlFor={`${baseId}-new-end`} className="mb-1 block text-xs text-muted">
                              Jam selesai
                            </label>
                            <input
                              id={`${baseId}-new-end`}
                              type="time"
                              value={newActivityDraft.endTime}
                              onChange={(event) => setNewActivityDraft((d) => ({ ...d, endTime: event.target.value }))}
                              className="field min-h-[38px] py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label htmlFor={`${baseId}-new-slot`} className="mb-1 block text-xs text-muted">
                              Sesi waktu
                            </label>
                            <select
                              id={`${baseId}-new-slot`}
                              value={newActivityDraft.timeSlot}
                              onChange={(event) => setNewActivityDraft((d) => ({ ...d, timeSlot: event.target.value }))}
                              className="field min-h-[38px] py-1.5 text-xs"
                            >
                              <option value="pagi">Pagi</option>
                              <option value="siang">Siang</option>
                              <option value="sore">Sore</option>
                              <option value="malam">Malam</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor={`${baseId}-new-place`} className="mb-1 block text-xs text-muted">
                              Lokasi / area
                            </label>
                            <input
                              id={`${baseId}-new-place`}
                              type="text"
                              value={newActivityDraft.placeQuery}
                              onChange={(event) => setNewActivityDraft((d) => ({ ...d, placeQuery: event.target.value }))}
                              className="field min-h-[38px] py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label htmlFor={`${baseId}-new-detail`} className="mb-1 block text-xs text-muted">
                              Catatan kegiatan
                            </label>
                            <input
                              id={`${baseId}-new-detail`}
                              type="text"
                              value={newActivityDraft.detail}
                              onChange={(event) => setNewActivityDraft((d) => ({ ...d, detail: event.target.value }))}
                              placeholder="Catatan singkat aktivitas"
                              className="field min-h-[38px] py-1.5 text-xs"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-btn border border-ocean bg-ice px-3.5 py-1.5 text-xs font-semibold text-ocean"
                          >
                            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                            Tambahkan ke jadwal
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingDay(null)}
                            className="inline-flex min-h-[38px] items-center rounded-btn border border-line px-3 py-1.5 text-xs text-body hover:text-navy"
                          >
                            Batal
                          </button>
                        </div>
                      </form>
                    </li>
                  ) : null}
                </ol>
              </div>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
          <p className="text-[0.8rem] text-muted">
            <span>Biaya destinasi ini: </span>
            <span className="font-semibold text-navy">Rp {stop.cost.toLocaleString('id-ID')}</span>
            <span> / org</span>
          </p>

          {editable ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onToggle(stop.id)}
                className="link-subtle inline-flex min-h-[36px] items-center text-[0.78rem] font-semibold text-ocean underline decoration-ocean/50 underline-offset-4 hover:decoration-ocean"
              >
                Pindahkan urutan
              </button>
              {total > 1 ? (
                <button
                  type="button"
                  onClick={() => onRemove(stop.id)}
                  className="link-subtle inline-flex min-h-[36px] items-center text-[0.78rem] font-semibold text-muted underline decoration-muted/40 underline-offset-4 hover:text-danger"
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
