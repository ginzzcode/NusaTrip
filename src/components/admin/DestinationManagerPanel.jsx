import { useId, useState } from 'react'
import { Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import Button from '../ui/Button'
import DepthCard from '../ui/DepthCard'
import { Spinner } from '../ui/Skeleton'
import { adminService } from '../../services/adminService'
import { applyCustomDestinations, categories, provinces } from '../../data/destinations'
import { fetchCustomDestinations, readCachedCustomDestinations } from '../../services/siteCatalogService'

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
const INTEREST_IDS = ['alam', 'budaya', 'pantai', 'gunung', 'bahari', 'kuliner']

const splitList = (value) => String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
const joinList = (value) => (Array.isArray(value) ? value.join(', ') : '')

const createEmptyDraft = () => ({
  key: `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  name: '',
  province: '',
  area: '',
  category: 'alam',
  tagline: '',
  summary: '',
  budgetFrom: '',
  daysIdeal: 3,
  bestMonths: '',
  tags: '',
  interests: '',
  photo: '',
  alt: '',
  photoCreditUrl: '',
  photoTitle: '',
  needsReview: false,
})

const draftFromAI = (item, index) => ({
  ...createEmptyDraft(),
  key: `draft-${Date.now().toString(36)}-${index}`,
  name: item.name || '',
  province: item.province || '',
  area: item.area || '',
  category: item.category || 'alam',
  tagline: item.tagline || '',
  summary: item.summary || '',
  budgetFrom: item.budgetFrom === undefined ? '' : String(item.budgetFrom),
  daysIdeal: item.daysIdeal || 3,
  bestMonths: joinList(item.bestMonths),
  tags: joinList(item.tags),
  interests: joinList(item.interests),
  photo: item.photo || '',
  alt: item.alt || '',
  photoCreditUrl: item.photoCreditUrl || '',
  photoTitle: item.photoTitle || '',
  needsReview: Boolean(item.needsReview),
})

function parseBulkNames(raw) {
  const text = String(raw || '').trim()
  if (!text) return []

  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => (typeof item === 'string' ? item : item?.name || item?.nama || ''))
          .map((item) => String(item).trim())
          .filter(Boolean)
          .slice(0, 20)
      }
    } catch {
      // Teks bukan JSON yang valid, lanjut dibaca sebagai daftar baris.
    }
  }

  return text.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean).slice(0, 20)
}

function toPayload(draft) {
  return {
    name: String(draft.name || '').trim(),
    province: draft.province,
    area: String(draft.area || '').trim(),
    category: draft.category,
    tagline: String(draft.tagline || '').trim(),
    summary: String(draft.summary || '').trim(),
    budgetFrom: Number(draft.budgetFrom) || 0,
    daysIdeal: Number(draft.daysIdeal) || 3,
    bestMonths: splitList(draft.bestMonths).filter((month) => MONTHS.includes(month)),
    tags: splitList(draft.tags),
    interests: splitList(draft.interests).filter((id) => INTEREST_IDS.includes(id)),
    photo: String(draft.photo || '').trim(),
    alt: String(draft.alt || '').trim(),
    photoCreditUrl: String(draft.photoCreditUrl || '').trim(),
    photoTitle: String(draft.photoTitle || '').trim(),
    needsReview: Boolean(draft.needsReview),
  }
}

function Field({ id, label, children, hint, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`.trim()}>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.1em] text-coffee">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-[11px] leading-snug text-coffee/80">{hint}</p> : null}
    </div>
  )
}

export default function DestinationManagerPanel({ notify }) {
  const bulkId = useId()
  const [bulkText, setBulkText] = useState('')
  const [drafts, setDrafts] = useState([])
  const [saved, setSaved] = useState(() => readCachedCustomDestinations())
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState('')

  const updateDraft = (index, patch) => {
    setDrafts((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  const loadSaved = async () => {
    setBusy('load')
    setError('')
    try {
      const list = await fetchCustomDestinations()
      setSaved(list)
      applyCustomDestinations(list)
    } catch (err) {
      setError(err.message || 'Gagal memuat katalog destinasi.')
    } finally {
      setBusy('')
    }
  }

  const handleAssist = async () => {
    const names = parseBulkNames(bulkText)
    if (!names.length) {
      setError('Tulis minimal satu nama destinasi.')
      return
    }

    setBusy('assist')
    setError('')
    setStatus('')
    try {
      const generated = await adminService.assistDestinations(names)
      setDrafts((prev) => [...prev, ...generated.map(draftFromAI)])
      const photoNote = generated.some((item) => item.photo)
        ? ''
        : ' Foto belum ditemukan, destinasi tetap bisa disimpan dengan penanda gambar belum tersedia.'
      setStatus(`${generated.length} draf dibuat. Periksa provinsi, foto, dan estimasi biaya sebelum disimpan.${photoNote}`)
      notify?.(`${generated.length} draf destinasi siap ditinjau.`)
    } catch (err) {
      setError(err.message || 'Gagal membuat draf destinasi.')
    } finally {
      setBusy('')
    }
  }

  const handleSave = async () => {
    if (!drafts.length) return

    const invalidIndex = drafts.findIndex((draft) => {
      const payload = toPayload(draft)
      return !payload.name || !payload.province || !payload.summary || (payload.photo && !/^https?:\/\//i.test(payload.photo))
    })
    if (invalidIndex >= 0) {
      setError(`Draf ${invalidIndex + 1} belum lengkap. Isi nama, provinsi, dan ringkasan. URL foto boleh dikosongkan.`)
      return
    }

    setBusy('save')
    setError('')
    setStatus('')
    try {
      const savedDrafts = await adminService.saveDestinations(drafts.map(toPayload))
      setDrafts([])
      setSaved(readCachedCustomDestinations())
      setStatus(`${savedDrafts.length} destinasi tersimpan di katalog publik.`)
      notify?.(`${savedDrafts.length} destinasi ditambahkan ke katalog.`)
    } catch (err) {
      setError(err.message || 'Gagal menyimpan destinasi.')
    } finally {
      setBusy('')
    }
  }

  const deleteSaved = async (id) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id)
      return
    }

    setBusy(`delete-${id}`)
    setError('')
    try {
      await adminService.deleteDestination(id)
      setSaved((prev) => prev.filter((item) => item.id !== id))
      setConfirmDeleteId('')
      setStatus('Destinasi dihapus dari katalog publik.')
    } catch (err) {
      setError(err.message || 'Gagal menghapus destinasi.')
    } finally {
      setBusy('')
    }
  }

  return (
    <DepthCard as="section" variant="cream" className="rounded-[24px] p-5 sm:p-6" aria-labelledby="judul-katalog-destinasi">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="badge">Katalog destinasi</span>
          <h2 id="judul-katalog-destinasi" className="mt-2 text-xl font-bold text-cafe-noir">
            Tambah destinasi secara massal
          </h2>
          <p className="mt-1 max-w-[660px] text-[13px] leading-relaxed text-coffee">
            Tempel daftar nama, lalu buat draf berisi deskripsi, estimasi biaya, dan foto. Semua hasil masih bisa kamu ubah sebelum disimpan.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadSaved} disabled={busy === 'load'}>
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          Muat ulang
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="min-w-0">
          <Field id={bulkId} label="Daftar destinasi" hint="Satu nama per baris, dipisah koma, atau tempel array JSON berisi nama. Maksimal 20 nama.">
            <textarea
              id={bulkId}
              className="input min-h-[150px] w-full resize-y"
              value={bulkText}
              onChange={(event) => setBulkText(event.target.value)}
              placeholder={'Pantai Uji Coba\nHutan Uji Coba\nDanau Uji Coba'}
            />
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={handleAssist} disabled={busy === 'assist' || !bulkText.trim()}>
              {busy === 'assist' ? <Spinner label="Membuat draf" /> : 'Buat draf dengan AI'}
            </Button>
            <Button variant="outline" onClick={() => setDrafts((prev) => [...prev, createEmptyDraft()])}>
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              Tambah baris kosong
            </Button>
          </div>
        </div>

        <div className="rounded-[16px] border border-ebony/10 bg-old-lace/50 p-4">
          <strong className="block text-[13px] font-bold text-cafe-noir">Yang akan dibuat</strong>
          <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-coffee">
            <li>Ringkasan dan tagline dalam bahasa Indonesia.</li>
            <li>Estimasi biaya per orang untuk 3 hari 2 malam, bukan tarif resmi.</li>
            <li>Foto dari Wikimedia Commons bila tersedia. Tanpa foto, katalog memakai penanda gambar belum tersedia.</li>
          </ul>
        </div>
      </div>

      {error ? <p role="alert" className="mt-4 rounded-[12px] bg-rose-50 px-3 py-2 text-[12.5px] font-semibold text-rose-800">{error}</p> : null}
      {status ? <p role="status" className="mt-4 rounded-[12px] bg-ebony/5 px-3 py-2 text-[12.5px] font-semibold text-cafe-noir">{status}</p> : null}

      {drafts.length > 0 ? (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[15px] font-bold text-cafe-noir">Draf siap ditinjau ({drafts.length})</h3>
            <Button size="sm" onClick={handleSave} disabled={busy === 'save'}>
              {busy === 'save' ? <Spinner label="Menyimpan" /> : <Save aria-hidden="true" className="h-3.5 w-3.5" />}
              Simpan semua draf
            </Button>
          </div>

          {drafts.map((draft, index) => (
            <div key={draft.key} className="rounded-[18px] border border-ebony/10 bg-white/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-[14px] font-bold text-cafe-noir">{draft.name || `Draf ${index + 1}`}</strong>
                  {draft.needsReview ? <span className="badge badge-coffee text-[10px]">Perlu ditinjau</span> : null}
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== index))}
                  aria-label={`Hapus draf ${index + 1}`}
                >
                  <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  Hapus draf
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field id={`${draft.key}-name`} label="Nama destinasi">
                  <input id={`${draft.key}-name`} className="input w-full" value={draft.name} onChange={(event) => updateDraft(index, { name: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-province`} label="Provinsi">
                  <select id={`${draft.key}-province`} className="input w-full" value={draft.province} onChange={(event) => updateDraft(index, { province: event.target.value })}>
                    <option value="">Pilih provinsi</option>
                    {provinces.map((province) => <option key={province} value={province}>{province}</option>)}
                  </select>
                </Field>
                <Field id={`${draft.key}-area`} label="Area">
                  <input id={`${draft.key}-area`} className="input w-full" value={draft.area} onChange={(event) => updateDraft(index, { area: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-category`} label="Kategori">
                  <select id={`${draft.key}-category`} className="input w-full" value={draft.category} onChange={(event) => updateDraft(index, { category: event.target.value })}>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.short}</option>)}
                  </select>
                </Field>
                <Field id={`${draft.key}-tagline`} label="Tagline" className="sm:col-span-2">
                  <input id={`${draft.key}-tagline`} className="input w-full" value={draft.tagline} onChange={(event) => updateDraft(index, { tagline: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-budget`} label="Estimasi mulai (Rp)">
                  <input id={`${draft.key}-budget`} type="number" min="0" className="input w-full" value={draft.budgetFrom} onChange={(event) => updateDraft(index, { budgetFrom: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-days`} label="Hari ideal">
                  <input id={`${draft.key}-days`} type="number" min="1" max="30" className="input w-full" value={draft.daysIdeal} onChange={(event) => updateDraft(index, { daysIdeal: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-summary`} label="Ringkasan" className="sm:col-span-2 lg:col-span-4">
                  <textarea id={`${draft.key}-summary`} className="input min-h-[80px] w-full resize-y" value={draft.summary} onChange={(event) => updateDraft(index, { summary: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-months`} label="Bulan terbaik" hint="Pisahkan dengan koma.">
                  <input id={`${draft.key}-months`} className="input w-full" value={draft.bestMonths} onChange={(event) => updateDraft(index, { bestMonths: event.target.value })} placeholder="Juni, Juli, Agustus" />
                </Field>
                <Field id={`${draft.key}-tags`} label="Tag" hint="Pisahkan dengan koma.">
                  <input id={`${draft.key}-tags`} className="input w-full" value={draft.tags} onChange={(event) => updateDraft(index, { tags: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-interests`} label="Minat" hint="alam, budaya, pantai, gunung, bahari, kuliner">
                  <input id={`${draft.key}-interests`} className="input w-full" value={draft.interests} onChange={(event) => updateDraft(index, { interests: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-alt`} label="Alt foto">
                  <input id={`${draft.key}-alt`} className="input w-full" value={draft.alt} onChange={(event) => updateDraft(index, { alt: event.target.value })} />
                </Field>
                <Field id={`${draft.key}-photo`} label="URL foto (opsional)" className="sm:col-span-2" hint="Bila kosong, katalog memakai penanda gambar belum tersedia.">
                  <input id={`${draft.key}-photo`} type="url" className="input w-full" value={draft.photo} onChange={(event) => updateDraft(index, { photo: event.target.value })} placeholder="https://..." />
                </Field>
                <Field id={`${draft.key}-credit`} label="Kredit foto" className="sm:col-span-2" hint="Opsional, tautan halaman sumber foto.">
                  <input id={`${draft.key}-credit`} type="url" className="input w-full" value={draft.photoCreditUrl} onChange={(event) => updateDraft(index, { photoCreditUrl: event.target.value })} />
                </Field>
                {draft.photo ? (
                  <a href={draft.photo} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-ebony underline underline-offset-4">
                    Lihat foto
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-7 border-t border-ebony/10 pt-5">
        <h3 className="mb-3 text-[15px] font-bold text-cafe-noir">Destinasi tambahan tersimpan ({saved.length})</h3>
        {saved.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-ebony/20 px-4 py-6 text-center text-[12.5px] text-coffee">
            Belum ada destinasi tambahan. Draf yang disimpan akan muncul di daftar ini dan di halaman Jelajah.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <caption className="sr-only">Daftar destinasi tambahan di katalog NusaTrip</caption>
              <thead>
                <tr>
                  <th scope="col">Nama</th>
                  <th scope="col">Provinsi</th>
                  <th scope="col">Kategori</th>
                  <th scope="col">Foto</th>
                  <th scope="col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {saved.map((item) => (
                  <tr key={item.id}>
                    <th scope="row" className="font-semibold text-cafe-noir">{item.name}</th>
                    <td className="text-coffee">{item.province}</td>
                    <td className="text-coffee">{categories.find((category) => category.id === item.category)?.short || item.category}</td>
                    <td>
                      {item.photo ? (
                        <a href={item.photo} target="_blank" rel="noreferrer" className="font-semibold text-ebony underline underline-offset-4">Lihat</a>
                      ) : (
                        <span className="text-coffee">Gambar belum tersedia</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => deleteSaved(item.id)}
                        disabled={busy === `delete-${item.id}`}
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        {confirmDeleteId === item.id ? 'Yakin hapus?' : 'Hapus'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DepthCard>
  )
}
