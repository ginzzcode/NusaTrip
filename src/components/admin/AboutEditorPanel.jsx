import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { normalizeMemberLinks } from '../../services/aboutService'
import DepthCard from '../ui/DepthCard'

const createEmptyLink = () => ({
  id: `link-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  label: '',
  url: '',
})

const EMPTY_MEMBER = () => ({
  id: `member-${Date.now().toString(36)}`,
  name: '',
  role: '',
  bio: '',
  photo: '',
  links: [],
})

const normalizeMembersForForm = (members) => {
  if (!Array.isArray(members) || members.length === 0) return [EMPTY_MEMBER()]
  return members.map((member, index) => ({
    id: member?.id || `member-${index + 1}`,
    name: member?.name || '',
    role: member?.role || '',
    bio: member?.bio || '',
    photo: member?.photo || '',
    links: normalizeMemberLinks(member?.links, { preserveEmpty: true }),
  }))
}

export default function AboutEditorPanel({ initialAbout, onSave, onReset }) {
  const formId = useId()
  const [form, setForm] = useState(() => ({
    name: initialAbout?.name || '',
    introduction: initialAbout?.introduction || '',
    story: initialAbout?.story || '',
    email: initialAbout?.email || '',
    members: normalizeMembersForForm(initialAbout?.members),
  }))
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')

  const updateMember = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
    }))
  }

  const addMemberLink = (idx) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.map((m, i) => {
        if (i !== idx) return m
        const current = Array.isArray(m.links) ? m.links : []
        if (current.length >= 8) return m
        return { ...m, links: [...current, createEmptyLink()] }
      }),
    }))
  }

  const updateMemberLink = (idx, linkIdx, patch) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.map((m, i) => {
        if (i !== idx) return m
        const current = Array.isArray(m.links) ? m.links : []
        return {
          ...m,
          links: current.map((item, j) => (j === linkIdx ? { ...item, ...patch } : item)),
        }
      }),
    }))
  }

  const removeMemberLink = (idx, linkIdx) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.map((m, i) => {
        if (i !== idx) return m
        const current = Array.isArray(m.links) ? m.links : []
        return { ...m, links: current.filter((_, j) => j !== linkIdx) }
      }),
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
        members: normalizeMembersForForm(saved.members),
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
        members: normalizeMembersForForm(reset.members),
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
                <div className="sm:col-span-2">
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

                <div className="sm:col-span-2 space-y-2.5 border-t border-grullo/30 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-coffee">
                      Tombol Tautan Pengembang ({Array.isArray(member.links) ? member.links.length : 0}/8)
                    </span>
                    <button
                      type="button"
                      disabled={(member.links?.length || 0) >= 8}
                      onClick={() => addMemberLink(idx)}
                      className="btn btn-outline btn-sm"
                    >
                      <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>Tambah tombol</span>
                    </button>
                  </div>

                  {!member.links?.length ? (
                    <p className="text-xs text-coffee/85">
                      Belum ada tombol tautan. Klik &quot;Tambah tombol&quot; untuk menambahkan label dan link direct bebas (mis. Instagram, GitHub, Portofolio, atau Website).
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {member.links.map((linkItem, linkIdx) => (
                        <div
                          key={linkItem.id || linkIdx}
                          className="grid gap-2 rounded-[12px] border border-grullo/35 bg-white/60 p-2.5 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)_auto] sm:items-end"
                        >
                          <div>
                            <label
                              htmlFor={`${formId}-m-${idx}-l-label-${linkIdx}`}
                              className="mb-1 block text-[11px] font-medium text-coffee"
                            >
                              Label tombol {linkIdx + 1}
                            </label>
                            <input
                              id={`${formId}-m-${idx}-l-label-${linkIdx}`}
                              type="text"
                              maxLength={40}
                              value={linkItem.label || ''}
                              onChange={(e) => updateMemberLink(idx, linkIdx, { label: e.target.value })}
                              placeholder="Contoh: Instagram, GitHub, Portofolio"
                              className="input min-h-[38px] py-1.5 text-xs"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`${formId}-m-${idx}-l-url-${linkIdx}`}
                              className="mb-1 block text-[11px] font-medium text-coffee"
                            >
                              Link direct {linkIdx + 1}
                            </label>
                            <input
                              id={`${formId}-m-${idx}-l-url-${linkIdx}`}
                              type="url"
                              maxLength={300}
                              value={linkItem.url || ''}
                              onChange={(e) => updateMemberLink(idx, linkIdx, { url: e.target.value })}
                              placeholder="https://..."
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                              className="input min-h-[38px] py-1.5 text-xs"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => removeMemberLink(idx, linkIdx)}
                            aria-label={`Hapus tombol ${linkItem.label || linkIdx + 1} pada pembuat ${idx + 1}`}
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-[10px] border border-grullo/40 px-2.5 text-xs font-medium text-danger hover:bg-danger/5"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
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
