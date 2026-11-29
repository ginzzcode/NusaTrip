const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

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
