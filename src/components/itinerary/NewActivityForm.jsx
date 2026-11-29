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
    <li className="card-cream p-3.5">
      <form onSubmit={onSubmit} className="space-y-3">
        <p className="text-xs font-semibold text-ebony">Tambah kegiatan baru di Hari {absDay}</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor={`${baseId}-new-title`} className="mb-1 block text-xs font-medium text-coffee">
              Nama kegiatan *
            </label>
            <input
              id={`${baseId}-new-title`}
              type="text"
              required
              value={draft.title}
              onChange={(event) => onChange((d) => ({ ...d, title: event.target.value }))}
              placeholder="Misal: Kafe Braga atau Pasar Seni"
              className="input min-h-[38px] py-1.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-new-start`} className="mb-1 block text-xs font-medium text-coffee">
              Jam mulai
            </label>
            <input
              id={`${baseId}-new-start`}
              type="time"
              value={draft.startTime}
              onChange={(event) => onChange((d) => ({ ...d, startTime: event.target.value }))}
              className="input min-h-[38px] py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-new-end`} className="mb-1 block text-xs font-medium text-coffee">
              Jam selesai
            </label>
            <input
              id={`${baseId}-new-end`}
              type="time"
              value={draft.endTime}
              onChange={(event) => onChange((d) => ({ ...d, endTime: event.target.value }))}
              className="input min-h-[38px] py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-new-slot`} className="mb-1 block text-xs font-medium text-coffee">
              Sesi waktu
            </label>
            <select
              id={`${baseId}-new-slot`}
              value={draft.timeSlot}
              onChange={(event) => onChange((d) => ({ ...d, timeSlot: event.target.value }))}
              className="select min-h-[38px] py-1.5 text-xs"
            >
              <option value="pagi">Pagi</option>
              <option value="siang">Siang</option>
              <option value="sore">Sore</option>
              <option value="malam">Malam</option>
            </select>
          </div>
          <div>
            <label htmlFor={`${baseId}-new-place`} className="mb-1 block text-xs font-medium text-coffee">
              Lokasi / area
            </label>
            <input
              id={`${baseId}-new-place`}
              type="text"
              value={draft.placeQuery}
              onChange={(event) => onChange((d) => ({ ...d, placeQuery: event.target.value }))}
              className="input min-h-[38px] py-1.5 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${baseId}-new-detail`} className="mb-1 block text-xs font-medium text-coffee">
              Catatan kegiatan
            </label>
            <input
              id={`${baseId}-new-detail`}
              type="text"
              value={draft.detail}
              onChange={(event) => onChange((d) => ({ ...d, detail: event.target.value }))}
              placeholder="Catatan singkat aktivitas"
              className="input min-h-[38px] py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-new-access`} className="mb-1 block text-xs font-medium text-coffee">
              Cara ke lokasi / akses (opsional)
            </label>
            <input
              id={`${baseId}-new-access`}
              type="text"
              value={draft.accessRoute || ''}
              onChange={(event) => onChange((d) => ({ ...d, accessRoute: event.target.value }))}
              placeholder="Misal: Naik kereta/KRL ke Stasiun Kota lalu jalan 5 mnt"
              className="input min-h-[38px] py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-new-ticket`} className="mb-1 block text-xs font-medium text-coffee">
              Estimasi tiket &amp; kanal beli (opsional)
            </label>
            <input
              id={`${baseId}-new-ticket`}
              type="text"
              value={draft.ticketInfo || ''}
              onChange={(event) => onChange((d) => ({ ...d, ticketInfo: event.target.value }))}
              placeholder="Misal: Kisaran Rp 25.000 via Traveloka / loket"
              className="input min-h-[38px] py-1.5 text-xs"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-ebony btn-sm">
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Tambahkan ke jadwal</span>
          </button>
          <button type="button" onClick={onCancel} className="btn btn-outline btn-sm">
            Batal
          </button>
        </div>
      </form>
    </li>
  )
}
