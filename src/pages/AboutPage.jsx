import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { aboutService } from '../services/aboutService'
import { team as defaultTeam } from '../data/team'

const profileLabels = { github: 'GitHub', linkedin: 'LinkedIn', portfolio: 'Portofolio' }

function profileUrl(value) {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

function safePortraitSrc(value) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  return profileUrl(trimmed) || ''
}

function MemberPortrait({ member }) {
  const [failed, setFailed] = useState(false)
  const src = safePortraitSrc(member.photo)

  return (
    <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-card border border-line bg-ice sm:aspect-square">
      {src && !failed ? (
        <img
          src={src}
          alt={`Foto ${member.name || 'anggota tim'}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="px-6 text-center">
          <span
            aria-hidden="true"
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-sky font-display text-3xl text-ocean"
          >
            {member.name ? member.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('') : '?'}
          </span>
          <p className="mt-5 text-sm text-body">
            {failed ? 'Foto belum dapat ditampilkan' : 'Foto belum ditambahkan'}
          </p>
        </div>
      )}
    </div>
  )
}

function MemberProfile({ member }) {
  const links = Object.entries(member.links || {}).flatMap(([type, value]) => {
    const href = profileUrl(value)
    return href ? [{ type, href }] : []
  })

  return (
    <article className="grid gap-7 border-t border-line py-8 sm:grid-cols-[13rem_1fr] sm:gap-10 lg:grid-cols-[16rem_1fr] lg:gap-14 lg:py-10">
      <MemberPortrait key={member.photo} member={member} />
      <div className="flex min-w-0 flex-col justify-center">
        <p className="text-sm text-ocean">{member.role || '[Peran dalam tim]'}</p>
        <h3 className="mt-2 break-words font-display text-3xl text-ivory sm:text-4xl">
          {member.name || '[Nama pembuat]'}
        </h3>
        <p className="mt-5 max-w-xl whitespace-pre-line break-words text-[0.95rem] leading-relaxed text-body">
          {member.bio || '[Tulis bio singkat, bidang yang ditekuni, dan kontribusi dalam pembuatan NusaTrip.]'}
        </p>
        {links.length ? (
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1" aria-label={`Profil ${member.name || 'anggota tim'}`}>
            {links.map(({ type, href }) => (
              <li key={type}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-subtle inline-flex min-h-11 items-center text-sm text-ocean underline decoration-ocean/40 underline-offset-4 hover:text-navy"
                >
                  {profileLabels[type] || type}
                  <span className="sr-only"> (tab baru)</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-xs text-muted">Tautan profil belum ditambahkan.</p>
        )}
      </div>
    </article>
  )
}

export default function AboutPage() {
  const [team, setTeam] = useState(() => defaultTeam)

  useEffect(() => {
    let active = true
    aboutService.load().then((loaded) => {
      if (active && loaded) setTeam(loaded)
    })
    return () => {
      active = false
    }
  }, [])

  const isTemplate = !team.name && !team.introduction
  const email = (team.email || '').trim()
  const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  return (
    <div className="shell py-12 sm:py-16 lg:py-20">
      <section aria-labelledby="about-title" className="grid items-end gap-8 border-b border-line pb-12 lg:grid-cols-[1.5fr_1fr] lg:gap-20 lg:pb-16">
        <div>
          <p className="text-sm font-medium text-ocean">Tentang kami</p>
          <h1 id="about-title" className="mt-5 max-w-3xl font-display text-[clamp(2.75rem,5vw,4.75rem)] leading-[1.08] tracking-[-0.03em] text-ivory">
            Di balik setiap<br className="hidden sm:block" /> <span className="italic text-ocean">rencana perjalanan.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-body">Kenali pembuat NusaTrip, perencana perjalanan Indonesia berdasarkan anggaran, waktu, dan minat.</p>
        </div>
        {isTemplate ? (
          <aside className="rounded-card border border-dashed border-sky bg-ice p-6 text-sm leading-relaxed text-body" aria-label="Status halaman">
            <p className="font-semibold text-ocean">Template profil tim</p>
            <p className="mt-2">Data pembuat belum diisi. Bagian dalam tanda kurung siku adalah tempat untuk informasi tim, bukan profil sebenarnya.</p>
          </aside>
        ) : null}
      </section>

      <section aria-labelledby="team-story-title" className="grid gap-6 py-12 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-16">
        <h2 id="team-story-title" className="font-display text-3xl text-ivory">Cerita di balik NusaTrip</h2>
        <div className="max-w-2xl">
          <p className="text-sm text-ocean">{team.name || '[Nama tim / kelompok]'}</p>
          <p className="mt-4 whitespace-pre-line break-words text-lg leading-relaxed text-navy">{team.introduction || '[Perkenalkan tim kalian: siapa kalian, latar belakang, dan hal yang mempertemukan kalian dalam proyek ini.]'}</p>
          <p className="mt-5 whitespace-pre-line break-words text-[0.95rem] leading-relaxed text-body">{team.story || '[Ceritakan alasan membuat NusaTrip, masalah perjalanan yang ingin dibantu, dan proses pengembangannya.]'}</p>
        </div>
      </section>

      <section aria-labelledby="creators-title" className="pb-8 sm:pb-12">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="creators-title" className="font-display text-3xl text-ivory sm:text-4xl">Orang di balik layar</h2>
          <p className="text-sm text-muted">Tim pembuat NusaTrip</p>
        </div>
        {team.members?.length ? team.members.map((member) => <MemberProfile key={member.id} member={member} />) : (
          <p className="border-t border-line py-10 text-body">Profil pembuat belum ditambahkan.</p>
        )}
      </section>

      <section aria-labelledby="contact-title" className="flex flex-col gap-6 border-t border-line pt-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="contact-title" className="font-display text-2xl text-ivory">Kenalan lebih dekat.</h2>
          <p className="mt-2 text-sm text-body">{hasEmail ? 'Hubungi tim melalui email untuk membicarakan proyek ini.' : 'Kontak tim belum ditambahkan.'}</p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {hasEmail ? <a href={`mailto:${email}`} className="link-subtle inline-flex min-h-11 items-center break-all text-sm text-ocean underline underline-offset-4">{email}</a> : null}
          <Link to="/jelajah" className="link-subtle inline-flex min-h-11 items-center text-sm text-ocean underline decoration-ocean/40 underline-offset-4 hover:text-navy">Lihat destinasi Indonesia</Link>
        </div>
      </section>
    </div>
  )
}
