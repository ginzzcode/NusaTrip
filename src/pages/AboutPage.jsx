import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Sparkles } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import { aboutService, normalizeMemberLinks, sanitizeProfileHref } from '../services/aboutService'
import { team as defaultTeam } from '../data/team'

const DEFAULT_MEMBERS = [
  {
    id: 'default-1',
    initials: 'AA',
    bg: 'var(--ebony)',
    name: 'Lead Product & Frontend',
    role: 'UI/UX & React Engineer',
    bio: 'Merancang pengalaman visual editorial dan integrasi asisten perjalanan interaktif.',
    links: [],
  },
  {
    id: 'default-2',
    initials: 'AI',
    bg: 'var(--coffee)',
    name: 'AI & Backend Architect',
    role: 'LLM & Routing Engine',
    bio: 'Membangun pipeline prompt adaptif, estimasi biaya, dan optimasi rute wisata.',
    links: [],
  },
  {
    id: 'default-3',
    initials: 'DS',
    bg: 'var(--cafe-noir)',
    name: 'Data & Curated Travel',
    role: 'Destination Curator',
    bio: 'Mengkurasi data destinasi lokal, kuliner tersembunyi, dan akomodasi ramah budget.',
    links: [],
  },
]

function safePortraitSrc(value) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  return sanitizeProfileHref(trimmed) || ''
}

function getInitials(name, fallback = 'NT') {
  if (!name?.trim()) return fallback
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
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

  const hasCustomMembers = Boolean(
    team.members?.some((m) => m.name?.trim() || m.role?.trim() || m.bio?.trim() || m.photo?.trim()),
  )
  const displayMembers = hasCustomMembers ? team.members : DEFAULT_MEMBERS
  const email = (team.email || '').trim()
  const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  return (
    <section
      className="page-view active"
      data-route="/tentang-kami"
      data-access="public"
      data-page-name="AboutPage"
    >
      <DepthCard
        variant="plain"
        className="mb-5 rounded-[24px] p-5 text-old-lace shadow-soft sm:mb-7 sm:rounded-[28px] sm:p-9"
        style={{ background: 'linear-gradient(145deg, #5B6F4B, #465739)' }}
      >
        <span className="badge badge-light">
          <Sparkles aria-hidden="true" className="h-[13px] w-[13px]" />
          <span>Tentang NusaTrip</span>
        </span>
        <h1 className="my-2.5 text-2xl font-semibold leading-[1.16] text-old-lace sm:my-3 sm:text-[34px]">
          Menghubungkan Teknologi AI dengan Keindahan Indonesia
        </h1>
        <p className="max-w-[680px] whitespace-pre-line text-[13px] font-light leading-relaxed text-old-lace/90">
          {team.introduction?.trim() ||
            'NusaTrip lahir dari visi mempermudah siapa saja untuk menjelajahi 17.000+ pulau di Indonesia tanpa pusing menyusun jadwal, riset transportasi, dan menghitung estimasi anggaran secara manual.'}
        </p>
      </DepthCard>

      {team.story?.trim() ? (
        <DepthCard
          as="section"
          variant="cream"
          reveal
          className="mb-5 rounded-[20px] p-4 sm:mb-7 sm:rounded-[24px] sm:p-6"
        >
          <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-coffee">
            Cerita &amp; latar belakang
          </h2>
          <p className="max-w-[760px] whitespace-pre-line text-[12px] leading-relaxed text-cafe-noir/75 sm:text-[12.5px]">
            {team.story}
          </p>
        </DepthCard>
      ) : null}

      <div className="section-header" data-scroll-reveal="soft">
        <div>
          {team.name?.trim() ? <span className="badge mb-2">{team.name}</span> : null}
          <h2 className="section-title">
            Tim Pengembang <span>NusaTrip</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasEmail ? (
            <a href={`mailto:${email}`} className="btn btn-outline btn-sm">
              <Mail aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{email}</span>
            </a>
          ) : null}
          <Link to="/jelajah" className="btn btn-ebony btn-sm">
            Lihat destinasi Indonesia
          </Link>
        </div>
      </div>

      <div className="grid-3">
        {displayMembers.map((member, idx) => {
          const portrait = safePortraitSrc(member.photo)
          const initials = member.initials || getInitials(member.name, `T${idx + 1}`)
          const bgColors = ['var(--ebony)', 'var(--coffee)', 'var(--cafe-noir)']
          const badgeBg = member.bg || bgColors[idx % bgColors.length]
          const links = normalizeMemberLinks(member.links).map((item, linkIdx) => ({
            key: item.id || `link-${linkIdx}`,
            label: item.label,
            href: item.url,
          }))

          return (
            <DepthCard key={member.id || idx} as="article" reveal className="flex flex-col justify-between">
              <div>
                {portrait ? (
                  <div className="mb-3.5 h-16 w-16 overflow-hidden rounded-[16px] border border-grullo/50">
                    <img
                      src={portrait}
                      alt={`Foto ${member.name || 'anggota tim'}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="mb-3.5 grid h-[52px] w-[52px] place-items-center rounded-[16px] font-bold text-old-lace"
                    style={{ background: badgeBg }}
                    aria-hidden="true"
                  >
                    {initials}
                  </div>
                )}

                <h3 className="text-[17px] font-bold text-cafe-noir">
                  {member.name?.trim() || 'Anggota Tim NusaTrip'}
                </h3>
                <span className="badge badge-coffee my-2">
                  {member.role?.trim() || 'Kontributor NusaTrip'}
                </span>
                <p className="muted mb-3.5 whitespace-pre-line">
                  {member.bio?.trim() || 'Mengembangkan fitur perencanaan perjalanan adaptif di NusaTrip.'}
                </p>
              </div>

              {links.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {links.map((item) => (
                    <a
                      key={item.key}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chip"
                    >
                      {item.label}
                      <span className="sr-only"> (tab baru)</span>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Link to="/jelajah" className="chip">
                    Eksplor Katalog
                  </Link>
                  <Link to="/rencana" state={{ freshPlan: true }} className="chip">
                    Rencana AI
                  </Link>
                </div>
              )}
            </DepthCard>
          )
        })}
      </div>
    </section>
  )
}
