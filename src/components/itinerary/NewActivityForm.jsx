import { Plus } from 'lucide-react'

export default function NewActivityForm({
  baseId,
  absDay,
  draft,
  onChange,
  onSubmit,
  onCancel,
}) {
  return (
    <li className="rounded-card border border-ocean/45 bg-ice/60 p-3.5">
      <form onSubmit={onSubmit} className="space-y-3">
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
              value={draft.title}
              onChange={(event) => onChange((d) => ({ ...d, title: event.target.value }))}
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
              value={draft.startTime}
              onChange={(event) => onChange((d) => ({ ...d, startTime: event.target.value }))}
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
              value={draft.endTime}
              onChange={(event) => onChange((d) => ({ ...d, endTime: event.target.value }))}
              className="field min-h-[38px] py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-new-slot`} className="mb-1 block text-xs text-muted">
              Sesi waktu
            </label>
            <select
              id={`${baseId}-new-slot`}
              value={draft.timeSlot}
              onChange={(event) => onChange((d) => ({ ...d, timeSlot: event.target.value }))}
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
              value={draft.placeQuery}
              onChange={(event) => onChange((d) => ({ ...d, placeQuery: event.target.value }))}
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
              value={draft.detail}
              onChange={(event) => onChange((d) => ({ ...d, detail: event.target.value }))}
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
            onClick={onCancel}
            className="inline-flex min-h-[38px] items-center rounded-btn border border-line px-3 py-1.5 text-xs text-body hover:text-navy"
          >
            Batal
          </button>
        </div>
      </form>
    </li>
  )
}
