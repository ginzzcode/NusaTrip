import { applyCustomDestinations } from '../data/destinations'
import { isSupabaseConfigured } from '../lib/supabaseClient'
import { clearCachedAbout, normalizeAboutData, readCachedAbout, writeCachedAbout } from './aboutService'
import { readCachedCustomDestinations, writeCachedCustomDestinations } from './siteCatalogService'
import { authService } from './authService'

function buildDemoDashboard() {
  const today = new Date()
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const daySeries = []
  const aiSeries = []
  let cumulative = 18

  const sampleNew = [1, 0, 2, 1, 1, 3, 2, 1, 4, 2, 3, 2, 5, 4]
  const sampleAi = [6, 9, 12, 8, 15, 22, 18, 25, 28, 31, 24, 34, 29, 36]
  const sampleErr = [0, 1, 0, 0, 1, 1, 0, 1, 0, 2, 0, 1, 0, 1]

  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i))
    const idx = 13 - i
    const newUsers = sampleNew[idx] ?? 1
    cumulative += newUsers
    const iso = d.toISOString().slice(0, 10)
    const label = `${d.getUTCDate()} ${months[d.getUTCMonth()]}`
    daySeries.push({ date: iso, label, newUsers, totalUsers: cumulative })

    const total = sampleAi[idx] ?? 12
    const error = sampleErr[idx] ?? 0
    aiSeries.push({
      date: iso,
      label,
      total,
      success: Math.max(0, total - error),
      error,
      rateLimited: 0,
      tokens: total * 680,
    })
  }

  return {
    isPreviewData: true,
    summary: {
      totalUsers: cumulative,
      newUsers7d: sampleNew.slice(-7).reduce((a, b) => a + b, 0),
      totalTrips: 42,
      savedTrips: 31,
      draftTrips: 11,
      totalAiCalls: aiSeries.reduce((s, d) => s + d.total, 0),
      aiCalls24h: aiSeries[13].total,
      aiSuccessRate: 97.3,
      avgLatencyMs: 1420,
      totalTokens: aiSeries.reduce((s, d) => s + d.tokens, 0),
    },
    userGrowthSeries: daySeries,
    aiUsageSeries: aiSeries,
    aiFeatureBreakdown: [
      { feature: 'generateQuestions', total: 96, success: 94, error: 2 },
      { feature: 'generateItinerary', total: 82, success: 80, error: 2 },
      { feature: 'modifyItinerary', total: 64, success: 61, error: 3 },
      { feature: 'recommendDestinations', total: 55, success: 54, error: 1 },
    ],
    recentLogs: [
      { id: 'prev-1', feature: 'generateItinerary', status: 'success', errorCode: null, durationMs: 1640, totalTokens: 890, userLabel: 'Pratinjau Lokal', createdAt: today.toISOString() },
      { id: 'prev-2', feature: 'modifyItinerary', status: 'success', errorCode: null, durationMs: 1210, totalTokens: 640, userLabel: 'Pratinjau Lokal', createdAt: today.toISOString() },
    ],
    about: readCachedAbout() || normalizeAboutData({}),
  }
}

function buildDemoDestinationDrafts(names) {
  return names.map((name) => ({
    name,
    province: '',
    area: '',
    category: 'alam',
    tagline: '',
    summary: '',
    budgetFrom: 0,
    daysIdeal: 3,
    bestMonths: [],
    tags: [],
    interests: [],
    alt: `Suasana ${name}`,
    photo: '',
    photoCreditUrl: '',
    photoTitle: '',
    needsReview: true,
  }))
}

function isSupabaseJwt(token) {
  return typeof token === 'string' && token.split('.').length === 3 && !token.endsWith('.mock') && !token.endsWith('.mock-signature')
}

async function callAdminApi(body) {
  const session = await authService.getSession()
  const token = session?.access_token

  if (!isSupabaseConfigured() || !isSupabaseJwt(token)) {
    return null
  }

  const base = import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '')
  const response = await fetch(`${base}/functions/v1/admin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload?.ok !== true) {
    const err = new Error(payload?.error?.message || 'Gagal mengakses layanan Admin.')
    err.code = payload?.error?.code || 'INTERNAL'
    err.status = response.status
    throw err
  }
  return payload.data
}

export const adminService = {
  async fetchDashboard() {
    const live = await callAdminApi({ action: 'dashboard' })
    if (live) return { ...live, isPreviewData: false }

    const session = await authService.getSession()
    const isAdminPreview = session?.user?.app_metadata?.role === 'admin'
    if (!isAdminPreview) {
      const forbiddenErr = new Error('Not Found')
      forbiddenErr.code = 'FORBIDDEN'
      forbiddenErr.status = 403
      throw forbiddenErr
    }
    return buildDemoDashboard()
  },

  async saveAbout(aboutInput) {
    const normalized = normalizeAboutData(aboutInput)
    const live = await callAdminApi({
      action: 'updateAbout',
      about: {
        team_name: normalized.name,
        introduction: normalized.introduction,
        story: normalized.story,
        email: normalized.email,
        members: normalized.members,
      },
    })

    if (live) {
      const saved = normalizeAboutData(live)
      writeCachedAbout(saved)
      return saved
    }

    writeCachedAbout({ ...normalized, updatedAt: new Date().toISOString() })
    return normalizeAboutData({ ...normalized, updatedAt: new Date().toISOString() })
  },

  async resetAbout() {
    clearCachedAbout()
    const fresh = normalizeAboutData({
      name: '',
      introduction: '',
      story: '',
      email: '',
      members: [{ id: 'member-1', name: '', role: '', bio: '', photo: '', links: [] }],
    })
    const live = await callAdminApi({
      action: 'updateAbout',
      about: {
        team_name: fresh.name,
        introduction: fresh.introduction,
        story: fresh.story,
        email: fresh.email,
        members: fresh.members,
      },
    })
    return live ? normalizeAboutData(live) : fresh
  },

  async assistDestinations(names) {
    const cleanNames = (Array.isArray(names) ? names : [])
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .slice(0, 20)
    if (!cleanNames.length) return []

    const live = await callAdminApi({ action: 'assistDestinations', names: cleanNames })
    return live?.drafts || buildDemoDestinationDrafts(cleanNames)
  },

  async saveDestinations(destinations) {
    const payload = Array.isArray(destinations) ? destinations : []
    const live = await callAdminApi({ action: 'saveDestinations', destinations: payload })

    const saved = live?.destinations || payload.map((item) => ({
      ...item,
      id: item.id || String(item.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      updatedAt: new Date().toISOString(),
    }))
    const custom = [
      ...readCachedCustomDestinations().filter((item) => !saved.some((entry) => entry.id === item.id)),
      ...saved,
    ]
    writeCachedCustomDestinations(custom)
    applyCustomDestinations(custom)
    return saved
  },

  async deleteDestination(id) {
    const live = await callAdminApi({ action: 'deleteDestination', id })
    const custom = readCachedCustomDestinations().filter((item) => item.id !== id)
    writeCachedCustomDestinations(custom)
    applyCustomDestinations(custom)
    return live?.id || id
  },
}
