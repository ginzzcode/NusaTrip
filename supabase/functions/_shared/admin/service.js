import { categories, interestOptions, provinces } from '../catalog.js'

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

function formatShortDay(isoDate) {
  const [, month, day] = isoDate.split('-')
  return `${Number(day)} ${SHORT_MONTHS[Number(month) - 1] || month}`
}

function toDayKey(value) {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toISOString().slice(0, 10)
}

function buildDateWindow(days = 14, now = new Date()) {
  const list = []
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const cursor = new Date(end.getTime())
    cursor.setUTCDate(end.getUTCDate() - offset)
    const date = cursor.toISOString().slice(0, 10)
    list.push({ date, label: formatShortDay(date) })
  }
  return list
}

function cleanText(value, maxLen = 500) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

function sanitizeSafeUrl(raw, allowRelative = false) {
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 300)
  }
  try {
    const parsed = new URL(trimmed)
    return ['https:', 'http:'].includes(parsed.protocol) ? parsed.toString() : ''
  } catch {
    return ''
  }
}

/**
 * Verifikasi hak akses admin di sisi server:
 * hanya mempercayai `app_metadata.role`, `profiles.role`, atau daftar email resmi admin (`ADMIN_EMAILS`).
 */
export function isAuthorizedAdmin(user, profileRole = 'user', adminEmailsEnv = '') {
  if (!user?.id) return false
  if (String(user.app_metadata?.role || '').toLowerCase() === 'admin') return true
  if (String(profileRole || '').toLowerCase() === 'admin') return true
  const allowlist = String(adminEmailsEnv || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  const email = String(user.email || '').trim().toLowerCase()
  return Boolean(email && allowlist.includes(email))
}

function cleanArray(raw, maxLen, maxItems) {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, maxItems).map((item) => cleanText(item, maxLen)).filter(Boolean)
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

const LEGACY_LINK_LABELS = { github: 'GitHub', linkedin: 'LinkedIn', portfolio: 'Portofolio' }

function sanitizeMemberLinks(rawLinks) {
  if (Array.isArray(rawLinks)) {
    return rawLinks.slice(0, 8).flatMap((item, index) => {
      const url = sanitizeSafeUrl(item?.url, false)
      if (!url) return []
      const label = cleanText(item?.label, 40) || new URL(url).hostname.replace(/^www\./, '') || 'Tautan'
      const id = cleanText(item?.id, 60) || `link-${index + 1}`
      return [{ id, label, url }]
    })
  }

  if (rawLinks && typeof rawLinks === 'object') {
    return Object.entries(rawLinks).flatMap(([key, rawUrl]) => {
      const url = sanitizeSafeUrl(rawUrl, false)
      if (!url) return []
      return [{
        id: `link-${key}`,
        label: LEGACY_LINK_LABELS[key] || cleanText(key, 40) || 'Tautan',
        url,
      }]
    })
  }

  return []
}

export function sanitizeAboutPayload(input) {
  const teamName = cleanText(input?.team_name ?? input?.name, 120)
  const introduction = cleanText(input?.introduction, 1500)
  const story = cleanText(input?.story, 4000)
  const rawEmail = cleanText(input?.email, 160)
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : ''

  const rawMembers = Array.isArray(input?.members) ? input.members.slice(0, 12) : []
  const members = rawMembers.map((member, index) => {
    const id = cleanText(member?.id, 60) || `member-${index + 1}`
    return {
      id,
      name: cleanText(member?.name, 120),
      role: cleanText(member?.role, 120),
      bio: cleanText(member?.bio, 1200),
      photo: sanitizeSafeUrl(member?.photo, true),
      links: sanitizeMemberLinks(member?.links),
    }
  })

  return {
    team_name: teamName,
    introduction,
    story,
    email,
    members: members.length
      ? members
      : [{ id: 'member-1', name: '', role: '', bio: '', photo: '', links: [] }],
  }
}

export function sanitizeDestinationPayload(input) {
  const name = cleanText(input?.name, 120)
  if (!name) throw new Error('Nama destinasi wajib diisi.')

  const province = cleanText(input?.province, 80)
  if (!provinces.includes(province)) throw new Error(`Provinsi "${province || '-'}" tidak dikenal.`)

  const category = cleanText(input?.category, 40)
  if (!categories.some((item) => item.id === category)) throw new Error(`Kategori "${category || '-'}" tidak dikenal.`)

  const rawId = cleanText(input?.id, 80)
  const id = rawId && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawId) ? rawId : slugify(name)
  if (!id) throw new Error(`ID destinasi tidak dapat dibuat dari nama "${name}".`)

  const photo = sanitizeSafeUrl(input?.photo, false)
  if (!photo) throw new Error(`Foto destinasi "${name}" harus berupa URL http atau https.`)

  const budgetFrom = Number(input?.budgetFrom)
  if (!Number.isFinite(budgetFrom) || budgetFrom < 0 || budgetFrom > 1e12) {
    throw new Error(`Estimasi biaya "${name}" tidak valid.`)
  }

  const daysIdeal = Number(input?.daysIdeal)
  if (!Number.isInteger(daysIdeal) || daysIdeal < 1 || daysIdeal > 30) {
    throw new Error(`Hari ideal "${name}" harus antara 1 sampai 30.`)
  }

  let coordinates = null
  const rawCoordinates = input?.coordinates
  if (rawCoordinates && typeof rawCoordinates === 'object') {
    const lat = Number(rawCoordinates.lat)
    const lng = Number(rawCoordinates.lng)
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      coordinates = { lat, lng }
    }
  }

  return {
    id,
    name,
    province,
    area: cleanText(input?.area, 100),
    category,
    tagline: cleanText(input?.tagline, 200),
    summary: cleanText(input?.summary, 1500),
    photo,
    alt: cleanText(input?.alt, 200) || `Suasana ${name}`,
    photoCreditUrl: sanitizeSafeUrl(input?.photoCreditUrl, false),
    photoTitle: cleanText(input?.photoTitle, 200),
    budgetFrom: Math.round(budgetFrom),
    daysIdeal,
    bestMonths: cleanArray(input?.bestMonths, 20, 12).filter((month) => MONTH_NAMES.includes(month)),
    tags: cleanArray(input?.tags, 40, 8),
    coordinates,
    interests: cleanArray(input?.interests, 40, 6).filter((id) => interestOptions.some((option) => option.id === id)),
    needsReview: Boolean(input?.needsReview),
    updatedAt: new Date().toISOString(),
  }
}

export function aggregateAdminDashboard({
  profiles = [],
  trips = [],
  usageLogs = [],
  aboutRow = null,
  now = new Date(),
} = {}) {
  const days = buildDateWindow(14, now)
  const firstDay = days[0]?.date || '1970-01-01'
  const cutoff24h = now.getTime() - 24 * 60 * 60 * 1000
  const cutoff7d = now.getTime() - 7 * 24 * 60 * 60 * 1000

  const profileById = new Map()
  let usersBeforeWindow = 0
  let newUsers7d = 0
  const dailySignups = new Map(days.map((d) => [d.date, 0]))

  for (const profile of profiles) {
    if (profile?.id) profileById.set(profile.id, profile)
    const dayKey = toDayKey(profile?.created_at)
    const ts = profile?.created_at ? Date.parse(profile.created_at) : NaN
    if (Number.isFinite(ts) && ts >= cutoff7d) newUsers7d += 1
    if (dayKey && dayKey < firstDay) {
      usersBeforeWindow += 1
    } else if (dayKey && dailySignups.has(dayKey)) {
      dailySignups.set(dayKey, dailySignups.get(dayKey) + 1)
    }
  }

  let cumulativeUsers = usersBeforeWindow
  const userGrowthSeries = days.map((day) => {
    const newUsers = dailySignups.get(day.date) || 0
    cumulativeUsers += newUsers
    return {
      date: day.date,
      label: day.label,
      newUsers,
      totalUsers: cumulativeUsers,
    }
  })

  const aiDailyMap = new Map(
    days.map((d) => [
      d.date,
      { date: d.date, label: d.label, total: 0, success: 0, error: 0, rateLimited: 0, tokens: 0 },
    ]),
  )
  const featureCounts = new Map()
  let aiCalls24h = 0
  let successCount = 0
  let latencySum = 0
  let totalTokens = 0

  for (const log of usageLogs) {
    const ts = log?.created_at ? Date.parse(log.created_at) : NaN
    if (Number.isFinite(ts) && ts >= cutoff24h) aiCalls24h += 1
    const status = String(log?.status || 'success')
    if (status === 'success') successCount += 1
    latencySum += Number(log?.duration_ms || 0) || 0
    const tokens = Number(log?.total_tokens || 0) || 0
    totalTokens += tokens

    const feature = String(log?.feature || 'unknown')
    const currentFeature = featureCounts.get(feature) || { feature, total: 0, success: 0, error: 0 }
    currentFeature.total += 1
    if (status === 'success') currentFeature.success += 1
    else currentFeature.error += 1
    featureCounts.set(feature, currentFeature)

    const dayKey = toDayKey(log?.created_at)
    if (dayKey && aiDailyMap.has(dayKey)) {
      const bucket = aiDailyMap.get(dayKey)
      bucket.total += 1
      if (status === 'success') bucket.success += 1
      else if (status === 'rate_limited') bucket.rateLimited += 1
      else bucket.error += 1
      bucket.tokens += tokens
    }
  }

  const savedTrips = trips.filter((trip) => trip?.status && trip.status !== 'draft').length
  const totalAiCalls = usageLogs.length
  const aiSuccessRate = totalAiCalls > 0 ? Math.round((successCount / totalAiCalls) * 1000) / 10 : 100
  const avgLatencyMs = totalAiCalls > 0 ? Math.round(latencySum / totalAiCalls) : 0

  const recentLogs = [...usageLogs]
    .sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0))
    .slice(0, 20)
    .map((log) => {
      const profile = log.user_id ? profileById.get(log.user_id) : null
      return {
        id: log.id,
        feature: log.feature,
        status: log.status,
        errorCode: log.error_code || null,
        durationMs: Number(log.duration_ms || 0),
        totalTokens: Number(log.total_tokens || 0),
        userLabel: profile?.full_name || profile?.email || 'Pengguna',
        createdAt: log.created_at,
      }
    })

  return {
    summary: {
      totalUsers: profiles.length,
      newUsers7d,
      totalTrips: trips.length,
      savedTrips,
      draftTrips: Math.max(0, trips.length - savedTrips),
      totalAiCalls,
      aiCalls24h,
      aiSuccessRate,
      avgLatencyMs,
      totalTokens,
    },
    userGrowthSeries,
    aiUsageSeries: Array.from(aiDailyMap.values()),
    aiFeatureBreakdown: Array.from(featureCounts.values()).sort((a, b) => b.total - a.total),
    recentLogs,
    about: aboutRow
      ? {
          name: aboutRow.team_name || '',
          introduction: aboutRow.introduction || '',
          story: aboutRow.story || '',
          email: aboutRow.email || '',
          members: Array.isArray(aboutRow.members) ? aboutRow.members : [],
          updatedAt: aboutRow.updated_at || null,
        }
      : {
          name: '',
          introduction: '',
          story: '',
          email: '',
          members: [],
          updatedAt: null,
        },
  }
}
