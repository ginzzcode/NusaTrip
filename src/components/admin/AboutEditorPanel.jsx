import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import DepthCard from '../ui/DepthCard'

const EMPTY_MEMBER = () => ({
  id: `member-${Date.now().toString(36)}`,
  name: '',
  role: '',
  bio: '',
  photo: '',
  links: { github: '', linkedin: '', portfolio: '' },
})

export default function AboutEditorPanel({ initialAbout, onSave, onReset }) {
  const formId = useId()
  const [form, setForm] = useState(() => ({
    name: initialAbout?.name || '',
    introduction: initialAbout?.introduction || '',
    story: initialAbout?.story || '',
    email: initialAbout?.email || '',
    members: initialAbout?.members?.length ? initialAbout.members : [EMPTY_MEMBER()],
  }))
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')

  const updateMember = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
    }))
  }

  const updateMemberLink = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.map((m, i) =>
        i === idx ? { ...m, links: { ...(m.links || {}), [key]: val } } : m,
      ),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setStatusMsg('')
    try {
      const saved = await onSave(form)
      setForm({
        name: saved.name || '',
        introduction: saved.introduction || '',
        story: saved.story || '',
        email: saved.email || '',
        members: saved.members?.length ? saved.members : [EMPTY_MEMBER()],
      })
      setStatusMsg('Profil About Me berhasil disimpan dan langsung tampil di halaman Tentang kami.')
    } catch (err) {
      setStatusMsg(err.message || 'Gagal menyimpan pembaruan About Me.')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    if (saving) return
    setSaving(true)
    setStatusMsg('')
    try {
      const reset = await onReset()
      setForm({
        name: reset.name || '',
        introduction: reset.introduction || '',
        story: reset.story || '',
        email: reset.email || '',
        members: reset.members?.length ? reset.members : [EMPTY_MEMBER()],
      })
      setStatusMsg('About Me dikembalikan ke template awal.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <DepthCard as="section" variant="cream" aria-labelledby="judul-edit-about">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-grullo/40 pb-3.5">
        <div>
          <strong id="judul-edit-about" className="block text-[15px] font-bold text-cafe-noir">
            Editor Halaman Tentang Kami
          </strong>
          <p className="muted mt-0.5 text-xs">
            Perbarui profil tim, cerita NusaTrip, dan kontak di /tentang-kami secara langsung.
          </p>
        </div>

        <Link to="/tentang-kami" className="btn btn-outline btn-sm">
          <span>Lihat halaman publik</span>
          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${formId}-team`} className="mb-1 block text-xs font-semibold text-cafe-noir">
              Nama pembuat / tim
            </label>
            <input
              id={`${formId}-team`}
              type="text"
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Contoh: Studio NusaTrip"
              className="input min-h-[40px] py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor={`${formId}-email`} className="mb-1 block text-xs font-semibold text-cafe-noir">
              Email kontak publik
            </label>
            <input
              id={`${formId}-email`}
              type="email"
              maxLength={160}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="halo@domainanda.com"
              className="input min-h-[40px] py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-intro`} className="mb-1 block text-xs font-semibold text-cafe-noir">
              Perkenalan utama
            </label>
            <textarea
              id={`${formId}-intro`}
              rows={3}
              maxLength={1500}
              value={form.introduction}
              onChange={(e) => setForm((f) => ({ ...f, introduction: e.target.value }))}
              placeholder="NusaTrip lahir dari visi mempermudah siapa saja untuk menjelajahi 17.000+ pulau di Indonesia..."
              className="textarea text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-story`} className="mb-1 block text-xs font-semibold text-cafe-noir">
              Cerita &amp; latar belakang pengembangan
            </label>
            <textarea
              id={`${formId}-story`}
              rows={2}
              maxLength={4000}
              value={form.story}
              onChange={(e) => setForm((f) => ({ ...f, story: e.target.value }))}
              placeholder="Ceritakan alasan membangun NusaTrip atau fokus teknologi..."
              className="textarea text-sm"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-grullo/35 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-coffee">
              Daftar Profil Pembuat ({form.members.length})
            </h3>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, members: [...f.members, EMPTY_MEMBER()] }))}
              className="btn btn-outline btn-sm"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Tambah pembuat</span>
            </button>
          </div>

          {form.members.map((member, idx) => (
            <fieldset key={member.id || idx} className="card space-y-2.5 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <legend className="text-xs font-bold uppercase tracking-wider text-ebony">
                  Pembuat {idx + 1}
                </legend>
                {form.members.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, members: f.members.filter((_, i) => i !== idx) }))
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 text-xs font-medium text-danger hover:underline"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                ) : null}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${formId}-m-name-${idx}`} className="mb-1 block text-xs text-coffee">
                    Nama lengkap
                  </label>
                  <input
                    id={`${formId}-m-name-${idx}`}
                    type="text"
                    maxLength={120}
                    value={member.name}
                    onChange={(e) => updateMember(idx, { name: e.target.value })}
                    placeholder="Nama pembuat"
                    className="input min-h-[38px] py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-role-${idx}`} className="mb-1 block text-xs text-coffee">
                    Peran / keahlian
                  </label>
                  <input
                    id={`${formId}-m-role-${idx}`}
                    type="text"
                    maxLength={120}
                    value={member.role}
                    onChange={(e) => updateMember(idx, { role: e.target.value })}
                    placeholder="Contoh: Product Engineer & AI Lead"
                    className="input min-h-[38px] py-1.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`${formId}-m-bio-${idx}`} className="mb-1 block text-xs text-coffee">
                    Bio singkat
                  </label>
                  <textarea
                    id={`${formId}-m-bio-${idx}`}
                    rows={2}
                    maxLength={1200}
                    value={member.bio}
                    onChange={(e) => updateMember(idx, { bio: e.target.value })}
                    placeholder="Deskripsi pengalaman atau kontribusi..."
                    className="textarea py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-photo-${idx}`} className="mb-1 block text-xs text-coffee">
                    URL Foto
                  </label>
                  <input
                    id={`${formId}-m-photo-${idx}`}
                    type="text"
                    maxLength={300}
                    value={member.photo}
                    onChange={(e) => updateMember(idx, { photo: e.target.value })}
                    placeholder="https://... atau /team/profil.jpg"
                    className="input min-h-[38px] py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-gh-${idx}`} className="mb-1 block text-xs text-coffee">
                    GitHub URL
                  </label>
                  <input
                    id={`${formId}-m-gh-${idx}`}
                    type="url"
                    maxLength={300}
                    value={member.links?.github || ''}
                    onChange={(e) => updateMemberLink(idx, 'github', e.target.value)}
                    placeholder="https://github.com/username"
                    className="input min-h-[38px] py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-li-${idx}`} className="mb-1 block text-xs text-coffee">
                    LinkedIn URL
                  </label>
                  <input
                    id={`${formId}-m-li-${idx}`}
                    type="url"
                    maxLength={300}
                    value={member.links?.linkedin || ''}
                    onChange={(e) => updateMemberLink(idx, 'linkedin', e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="input min-h-[38px] py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-port-${idx}`} className="mb-1 block text-xs text-coffee">
                    Portofolio URL
                  </label>
                  <input
                    id={`${formId}-m-port-${idx}`}
                    type="url"
                    maxLength={300}
                    value={member.links?.portfolio || ''}
                    onChange={(e) => updateMemberLink(idx, 'portfolio', e.target.value)}
                    placeholder="https://domainanda.com"
                    className="input min-h-[38px] py-1.5 text-xs"
                  />
                </div>
              </div>
            </fieldset>
          ))}
        </div>

        {statusMsg ? (
          <p role="status" className="rounded-[12px] border border-ebony/40 bg-[#EEF3EA] px-3.5 py-2.5 text-xs font-semibold text-success">
            {statusMsg}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-grullo/35 pt-3.5">
          <button type="button" disabled={saving} onClick={handleReset} className="btn btn-outline btn-sm">
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Reset ke template awal</span>
          </button>

          <button type="submit" disabled={saving} className="btn btn-ebony btn-sm">
            <Save aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan About Us'}</span>
          </button>
        </div>
      </form>
    </DepthCard>
  )
}
