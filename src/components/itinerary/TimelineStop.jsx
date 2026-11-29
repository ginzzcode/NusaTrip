import { useId, useState } from 'react'
import { Check, Clock, ExternalLink, Hotel, MapPin, MoveRight, Navigation, Pencil, Plus, Trash2, X } from 'lucide-react'
import { addDays, formatDate, formatHours } from '../../lib/format'
import { buildGoogleMapsPlaceUrl } from '../../services/googleMapsService'
import NewActivityForm from './NewActivityForm'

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
    (a, b) =>
      (Number(a.day) || 1) - (Number(b.day) || 1) ||
      String(a.startTime || '').localeCompare(String(b.startTime || '')),
  )
}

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
    new Set([...Array.from({ length: stopDayCount }, (_, i) => i + 1), ...activityDays]),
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
    <li className="relative pl-8 sm:pl-10">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-pill border text-xs font-bold sm:h-7 sm:w-7 ${
          isSelected ? 'border-ebony bg-ebony text-old-lace' : 'border-grullo bg-old-lace text-cafe-noir'
        }`}
      >
        {index + 1}
      </span>
      {!isLast ? (
        <span
          aria-hidden="true"
          className="absolute left-[11px] top-9 h-[calc(100%-0.5rem)] w-px bg-grullo/50 sm:left-[13px]"
        />
      ) : null}

      <div
        className={`mb-3 rounded-[16px] border p-3 transition-colors sm:mb-4 sm:rounded-[18px] sm:p-4 ${
          isSelected ? 'border-2 border-ebony bg-[#FAF9EC]' : 'border-grullo/45 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-coffee">
              {stop.startDay === stop.endDay
                ? `Hari ${stop.startDay}`
                : `Hari ${stop.startDay} sampai ${stop.endDay}`}
              {stop.date ? ` · ${formatDate(stop.date)}` : ''} · {stop.area}, {stop.province}
            </p>
            <h3 className="mt-1 text-lg font-bold leading-snug text-cafe-noir">{stop.name}</h3>
          </div>

          {onSelectOnMap ? (
            <button
              type="button"
              onClick={() => onSelectOnMap(stop.id)}
              className="btn btn-outline btn-sm"
            >
              <Navigation aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
              <span>Lihat di peta &amp; rute</span>
            </button>
          ) : null}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-coffee">
          <p className="inline-flex items-center gap-1.5">
            <MoveRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ebony" strokeWidth={2} />
            <span>
              {index === 0
                ? `${stop.travelIn.mode || 'Perjalanan awal'} · estimasi ${formatHours(stop.travelIn.hours)}`
                : `Dari titik sebelumnya · ${formatHours(stop.travelIn.hours)} (${stop.travelIn.mode})`}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Hotel aria-hidden="true" className="h-4 w-4 shrink-0 text-ebony" strokeWidth={2} />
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
                  className="input min-h-[36px] w-60 py-1 text-xs"
                  placeholder="Tulis nama hotel / vila"
                />
                <button type="submit" className="btn btn-ebony btn-sm">
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Simpan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLodgingDraft(stop.lodging || '')
                    setEditingLodging(false)
                  }}
                  className="btn btn-outline btn-sm"
                >
                  Batal
                </button>
              </form>
            ) : (
              <>
                <span className="font-medium text-cafe-noir">{stop.lodging}</span>
                {canEditItems ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLodgingDraft(stop.lodging || '')
                      setEditingLodging(true)
                    }}
                    aria-label={`Ubah penginapan ${stop.name}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-ebony hover:underline"
                  >
                    <Pencil aria-hidden="true" className="h-3 w-3" />
                    <span>Ubah</span>
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        {/* Timeline Harian Kronologis */}
        <div className="mt-3.5 space-y-3 border-t border-grullo/35 pt-3.5">
          {dayNumbers.map((relDay) => {
            const absDay = stop.startDay + relDay - 1
            const calDate = stop.date ? addDays(stop.date, relDay - 1) : ''
            const dayActivities = indexedActivities.filter((item) => (Number(item.day) || 1) === relDay)

            return (
              <div key={`${stop.id}-day-${relDay}`}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-ebony">
                    Hari {absDay}
                    {calDate ? ` · ${formatDate(calDate)}` : ''}
                  </p>
                  {canEditItems && addingDay !== relDay ? (
                    <button
                      type="button"
                      onClick={() => startAddActivity(relDay)}
                      className="btn btn-outline btn-sm"
                    >
                      <Plus aria-hidden="true" className="h-3 w-3" />
                      <span>Tambah aktivitas</span>
                    </button>
                  ) : null}
                </div>

                <ol className="space-y-2">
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

                    if (isEditingThis) {
                      return (
                        <li key={`${stop.id}-d${relDay}-a${activity._rawIdx}`} className="card-cream p-3.5">
                          <form onSubmit={saveEditActivity} className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-ebony">Sunting jadwal aktivitas</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingIdx(null)
                                  setActivityDraft(null)
                                }}
                                aria-label="Tutup form sunting"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-coffee hover:bg-white hover:text-cafe-noir"
                              >
                                <X aria-hidden="true" className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="grid gap-2.5 sm:grid-cols-2">
                              <div className="sm:col-span-2">
                                <label htmlFor={`${baseId}-edit-title`} className="mb-1 block text-xs font-medium text-coffee">
                                  Nama aktivitas
                                </label>
                                <input
                                  id={`${baseId}-edit-title`}
                                  type="text"
                                  required
                                  value={activityDraft.title}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, title: event.target.value }))}
                                  className="input min-h-[38px] py-1.5 text-sm"
                                />
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-start`} className="mb-1 block text-xs font-medium text-coffee">
                                  Jam mulai
                                </label>
                                <input
                                  id={`${baseId}-edit-start`}
                                  type="time"
                                  value={activityDraft.startTime}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, startTime: event.target.value }))}
                                  className="input min-h-[38px] py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-end`} className="mb-1 block text-xs font-medium text-coffee">
                                  Jam selesai
                                </label>
                                <input
                                  id={`${baseId}-edit-end`}
                                  type="time"
                                  value={activityDraft.endTime}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, endTime: event.target.value }))}
                                  className="input min-h-[38px] py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-slot`} className="mb-1 block text-xs font-medium text-coffee">
                                  Sesi waktu
                                </label>
                                <select
                                  id={`${baseId}-edit-slot`}
                                  value={activityDraft.timeSlot}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, timeSlot: event.target.value }))}
                                  className="select min-h-[38px] py-1.5 text-xs"
                                >
                                  <option value="pagi">Pagi</option>
                                  <option value="siang">Siang</option>
                                  <option value="sore">Sore</option>
                                  <option value="malam">Malam</option>
                                </select>
                              </div>
                              <div>
                                <label htmlFor={`${baseId}-edit-place`} className="mb-1 block text-xs font-medium text-coffee">
                                  Lokasi / area
                                </label>
                                <input
                                  id={`${baseId}-edit-place`}
                                  type="text"
                                  value={activityDraft.placeQuery}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, placeQuery: event.target.value }))}
                                  className="input min-h-[38px] py-1.5 text-xs"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label htmlFor={`${baseId}-edit-detail`} className="mb-1 block text-xs font-medium text-coffee">
                                  Catatan / detail kegiatan
                                </label>
                                <textarea
                                  id={`${baseId}-edit-detail`}
                                  rows={2}
                                  value={activityDraft.detail}
                                  onChange={(event) => setActivityDraft((d) => ({ ...d, detail: event.target.value }))}
                                  className="textarea py-1.5 text-xs"
                                />
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button type="submit" className="btn btn-ebony btn-sm">
                                <Check aria-hidden="true" className="h-3.5 w-3.5" />
                                <span>Simpan aktivitas</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingIdx(null)
                                  setActivityDraft(null)
                                }}
                                className="btn btn-outline btn-sm"
                              >
                                Batal
                              </button>
                            </div>
                          </form>
                        </li>
                      )
                    }

                    return (
                      <li key={`${stop.id}-d${relDay}-a${activity._rawIdx}`} data-scroll-reveal="soft" className="timeline-item">
                        <div>
                          {timeLabel ? (
                            <time className="inline-flex items-center gap-1 text-xs font-bold text-cafe-noir">
                              <Clock aria-hidden="true" className="h-3 w-3 text-ebony" />
                              <span>{activity.startTime}</span>
                            </time>
                          ) : null}
                          {slotText ? (
                            <span className="mt-1 inline-block rounded-pill bg-ebony/15 px-2 py-0.5 text-[10px] font-semibold text-ebony">
                              {slotText}
                            </span>
                          ) : null}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-sm text-cafe-noir">
                              {activity.title || 'Aktivitas terjadwal'}
                            </strong>
                            {timeLabel ? <span className="text-[11px] text-coffee">({timeLabel})</span> : null}
                            {activity.suggestedVisitMinutes ? (
                              <span className="text-[11px] text-coffee">· ~{activity.suggestedVisitMinutes} mnt</span>
                            ) : null}
                          </div>
                          <p className="muted mt-0.5 text-[12.5px]">{activity.detail}</p>
                          {(activity.placeQuery || activity.transportNote) ? (
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-coffee">
                              {activity.placeQuery ? (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin aria-hidden="true" className="h-3 w-3 text-ebony" />
                                  {activity.placeQuery}
                                </span>
                              ) : null}
                              {activity.transportNote ? (
                                <span className="inline-flex items-center gap-1">
                                  <MoveRight aria-hidden="true" className="h-3 w-3 text-ebony" />
                                  {activity.transportNote}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {canEditItems ? (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditActivity(activity)}
                                aria-label={`Sunting ${activity.title || 'aktivitas'}`}
                                className="btn btn-outline btn-sm"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteActivity(activity._rawIdx)}
                                title="Hapus aktivitas"
                                aria-label={`Keluarkan aktivitas ${activity.title || 'ini'}`}
                                className="btn btn-outline btn-sm px-2.5 text-danger"
                              >
                                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : null}
                          <a
                            href={placeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline btn-sm"
                            aria-label={`Buka ${activity.title || stop.name} di Google Maps`}
                          >
                            <span>Maps</span>
                            <ExternalLink aria-hidden="true" className="h-3 w-3" />
                          </a>
                        </div>
                      </li>
                    )
                  })}

                  {canEditItems && addingDay === relDay ? (
                    <NewActivityForm
                      baseId={baseId}
                      absDay={absDay}
                      draft={newActivityDraft}
                      onChange={setNewActivityDraft}
                      onSubmit={saveNewActivity}
                      onCancel={() => setAddingDay(null)}
                    />
                  ) : null}
                </ol>
              </div>
            )
          })}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-grullo/35 pt-3">
          <p className="text-xs text-coffee">
            <span>Biaya destinasi ini: </span>
            <strong className="text-cafe-noir">Rp {stop.cost.toLocaleString('id-ID')}</strong>
            <span> / org</span>
          </p>

          {editable ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onToggle(stop.id)}
                className="text-xs font-semibold text-ebony underline underline-offset-4 hover:text-cafe-noir"
              >
                Pindahkan urutan
              </button>
              {total > 1 ? (
                <button
                  type="button"
                  onClick={() => onRemove(stop.id)}
                  className="text-xs font-semibold text-danger underline underline-offset-4 hover:opacity-80"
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
