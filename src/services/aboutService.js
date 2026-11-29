import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'
import { team as defaultTeam } from '../data/team'

const ABOUT_CACHE_KEY = 'nusatrip:site-about:v1'
const LEGACY_LINK_LABELS = { github: 'GitHub', linkedin: 'LinkedIn', portfolio: 'Portofolio' }

export function sanitizeProfileHref(value) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    return ['https:', 'http:'].includes(parsed.protocol) ? parsed.toString() : ''
  } catch {
    return ''
  }
}

export function normalizeMemberLinks(rawLinks, { preserveEmpty = false } = {}) {
  if (Array.isArray(rawLinks)) {
    return rawLinks.slice(0, 8).flatMap((item, index) => {
      const id = String(item?.id || `link-${index + 1}`).trim() || `link-${index + 1}`
      const label = String(item?.label || '').trim().slice(0, 40)
      const rawUrl = String(item?.url || '').trim().slice(0, 300)
      if (preserveEmpty) {
        return [{ id, label, url: rawUrl }]
      }
      const safeUrl = sanitizeProfileHref(rawUrl)
      if (!safeUrl) return []
      return [{
        id,
        label: label || new URL(safeUrl).hostname.replace(/^www\./, '') || 'Tautan',
        url: safeUrl,
      }]
    })
  }

  if (rawLinks && typeof rawLinks === 'object') {
    return Object.entries(rawLinks).flatMap(([key, val]) => {
      const safeUrl = sanitizeProfileHref(val)
      if (!safeUrl) return []
      return [{
        id: `link-${key}`,
        label: LEGACY_LINK_LABELS[key] || key,
        url: safeUrl,
      }]
    })
  }

  return []
}

function normalizeMember(member = {}, index = 0) {
  return {
    id: member.id || `member-${index + 1}`,
    name: String(member.name || ''),
    role: String(member.role || ''),
    bio: String(member.bio || ''),
    photo: String(member.photo || ''),
    links: normalizeMemberLinks(member.links),
  }
}

export function normalizeAboutData(raw = {}) {
  const members = Array.isArray(raw.members) && raw.members.length
    ? raw.members.map(normalizeMember)
    : defaultTeam.members.map(normalizeMember)

  return {
    name: String(raw.name ?? raw.team_name ?? defaultTeam.name),
    introduction: String(raw.introduction ?? defaultTeam.introduction),
    story: String(raw.story ?? defaultTeam.story),
    email: String(raw.email ?? defaultTeam.email),
    members,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? null,
  }
}

export function readCachedAbout() {
  try {
    const raw = window.localStorage.getItem(ABOUT_CACHE_KEY)
    if (!raw) return null
    return normalizeAboutData(JSON.parse(raw))
  } catch {
    return null
  }
}

export function writeCachedAbout(aboutData) {
  try {
    window.localStorage.setItem(ABOUT_CACHE_KEY, JSON.stringify(normalizeAboutData(aboutData)))
  } catch {
    // Abaikan kuota storage penuh
  }
}

export function clearCachedAbout() {
  try {
    window.localStorage.removeItem(ABOUT_CACHE_KEY)
  } catch {
    // Abaikan
  }
}

export const aboutService = {
  getDefault() {
    return normalizeAboutData(defaultTeam)
  },

  async load() {
    const cached = readCachedAbout()
    if (cached) return cached

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('site_about')
          .select('team_name,introduction,story,email,members,updated_at')
          .eq('id', 'default')
          .maybeSingle()

        if (!error && data) {
          return normalizeAboutData(data)
        }
      } catch {
        // Fallback ke default template lokal
      }
    }

    return normalizeAboutData(defaultTeam)
  },
}
