import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import Button from '../ui/Button'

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
    <section
      aria-labelledby="judul-edit-about"
      className="rounded-panel border border-line bg-paper p-5 shadow-soft sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <h2 id="judul-edit-about" className="font-sans text-[1rem] font-bold text-navy">
            Kelola Halaman About Me (/tentang-kami)
          </h2>
          <p className="mt-1 text-xs text-body">
            Perubahan di sini memperbarui profil pembuat, cerita proyek, kontak, dan daftar anggota tim secara langsung.
          </p>
        </div>

        <Link
          to="/tentang-kami"
          className="pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-btn border border-ocean/40 bg-ice px-3.5 text-xs font-semibold text-ocean hover:border-ocean hover:text-navy"
        >
          <span>Lihat halaman publik</span>
          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${formId}-team`} className="mb-1.5 block text-xs font-semibold text-navy">
              Nama pembuat / tim
            </label>
            <input
              id={`${formId}-team`}
              type="text"
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Contoh: Studio NusaTrip / Nama Anda"
              className="field text-sm"
            />
          </div>

          <div>
            <label htmlFor={`${formId}-email`} className="mb-1.5 block text-xs font-semibold text-navy">
              Email kontak publik
            </label>
            <input
              id={`${formId}-email`}
              type="email"
              maxLength={160}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="halo@domainanda.com"
              className="field text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-intro`} className="mb-1.5 block text-xs font-semibold text-navy">
              Perkenalan utama
            </label>
            <textarea
              id={`${formId}-intro`}
              rows={2}
              maxLength={1500}
              value={form.introduction}
              onChange={(e) => setForm((f) => ({ ...f, introduction: e.target.value }))}
              placeholder="Ringkasan singkat siapa pembuat di balik NusaTrip..."
              className="field text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-story`} className="mb-1.5 block text-xs font-semibold text-navy">
              Cerita &amp; latar belakang pengembangan
            </label>
            <textarea
              id={`${formId}-story`}
              rows={3}
              maxLength={4000}
              value={form.story}
              onChange={(e) => setForm((f) => ({ ...f, story: e.target.value }))}
              placeholder="Ceritakan alasan membangun NusaTrip, tujuan, atau fokus teknologi..."
              className="field text-sm"
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-line pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-sans text-sm font-bold text-navy">
              Daftar Profil Pembuat ({form.members.length})
            </h3>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, members: [...f.members, EMPTY_MEMBER()] }))}
              className="pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-btn border border-ocean/45 bg-ice px-3 text-xs font-semibold text-ocean hover:border-ocean"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Tambah pembuat</span>
            </button>
          </div>

          {form.members.map((member, idx) => (
            <fieldset key={member.id || idx} className="space-y-3 rounded-card border border-line bg-subtle/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <legend className="text-xs font-bold uppercase tracking-wider text-ocean">
                  Pembuat {idx + 1}
                </legend>
                {form.members.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, members: f.members.filter((_, i) => i !== idx) }))
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-control px-2 text-xs text-muted hover:text-danger"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${formId}-m-name-${idx}`} className="mb-1 block text-xs text-muted">
                    Nama lengkap
                  </label>
                  <input
                    id={`${formId}-m-name-${idx}`}
                    type="text"
                    maxLength={120}
                    value={member.name}
                    onChange={(e) => updateMember(idx, { name: e.target.value })}
                    placeholder="Nama pembuat"
                    className="field min-h-[40px] py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-role-${idx}`} className="mb-1 block text-xs text-muted">
                    Peran / keahlian
                  </label>
                  <input
                    id={`${formId}-m-role-${idx}`}
                    type="text"
                    maxLength={120}
                    value={member.role}
                    onChange={(e) => updateMember(idx, { role: e.target.value })}
                    placeholder="Contoh: Product Engineer & AI Lead"
                    className="field min-h-[40px] py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`${formId}-m-bio-${idx}`} className="mb-1 block text-xs text-muted">
                    Bio singkat
                  </label>
                  <textarea
                    id={`${formId}-m-bio-${idx}`}
                    rows={2}
                    maxLength={1200}
                    value={member.bio}
                    onChange={(e) => updateMember(idx, { bio: e.target.value })}
                    placeholder="Deskripsi pengalaman atau kontribusi dalam NusaTrip..."
                    className="field text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-photo-${idx}`} className="mb-1 block text-xs text-muted">
                    URL Foto (HTTPS atau /team/foto.jpg)
                  </label>
                  <input
                    id={`${formId}-m-photo-${idx}`}
                    type="text"
                    maxLength={300}
                    value={member.photo}
                    onChange={(e) => updateMember(idx, { photo: e.target.value })}
                    placeholder="https://... atau /team/profil.jpg"
                    className="field min-h-[40px] py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-gh-${idx}`} className="mb-1 block text-xs text-muted">
                    GitHub URL
                  </label>
                  <input
                    id={`${formId}-m-gh-${idx}`}
                    type="url"
                    maxLength={300}
                    value={member.links?.github || ''}
                    onChange={(e) => updateMemberLink(idx, 'github', e.target.value)}
                    placeholder="https://github.com/username"
                    className="field min-h-[40px] py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-li-${idx}`} className="mb-1 block text-xs text-muted">
                    LinkedIn URL
                  </label>
                  <input
                    id={`${formId}-m-li-${idx}`}
                    type="url"
                    maxLength={300}
                    value={member.links?.linkedin || ''}
                    onChange={(e) => updateMemberLink(idx, 'linkedin', e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="field min-h-[40px] py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-m-port-${idx}`} className="mb-1 block text-xs text-muted">
                    Portofolio / Situs Web URL
                  </label>
                  <input
                    id={`${formId}-m-port-${idx}`}
                    type="url"
                    maxLength={300}
                    value={member.links?.portfolio || ''}
                    onChange={(e) => updateMemberLink(idx, 'portfolio', e.target.value)}
                    placeholder="https://domainanda.com"
                    className="field min-h-[40px] py-2 text-xs"
                  />
                </div>
              </div>
            </fieldset>
          ))}
        </div>

        {statusMsg ? (
          <p role="status" className="rounded-btn border border-ocean/40 bg-ice px-3.5 py-2.5 text-xs font-medium text-ocean">
            {statusMsg}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={handleReset}
            className="pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-btn border border-line bg-subtle px-4 text-xs font-semibold text-body hover:border-danger/50 hover:text-danger disabled:opacity-60"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Reset ke template awal</span>
          </button>

          <Button type="submit" variant="accent" disabled={saving}>
            <Save aria-hidden="true" className="h-4 w-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan About Me'}</span>
          </Button>
        </div>
      </form>
    </section>
  )
}
