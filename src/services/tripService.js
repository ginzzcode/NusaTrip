import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'
import { authService } from './authService'
import { currentActivities } from './aiItineraryAdapter'

const LOCAL_STORAGE_KEY = 'nusatrip-ai:trips'
const DRAFT_KEY = 'nusatrip-ai:last-builder'
const isUUID = (id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '')
const metadata = (trip) => ({ prefs: trip.prefs, costs: trip.costs, revisions: trip.revisions || [], source: trip.source, facts: trip.facts })
const fromRemote = (row, local = {}) => ({
  ...local, ...(row.planning_metadata || {}), id: local.id || row.id, remoteId: row.id, userId: row.user_id,
  title: row.title, status: row.status, startDate: row.start_date, endDate: row.end_date,
  totalDays: row.total_days, budget: row.budget, stops: row.stops || [],
  prefs: row.planning_metadata?.prefs || local.prefs || { origin: row.origin || '', budget: Number(row.budget) || 0, days: row.total_days, travellers: 1, interests: [] },
  costs: row.planning_metadata?.costs || local.costs || { transport: 0, stayAndActivities: 0, total: 0, perPerson: 0 },
  revisions: row.planning_metadata?.revisions || local.revisions || [],
  createdAt: row.created_at, updatedAt: row.updated_at,
})

const readLocal = () => {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeLocal = (trips) => {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(trips))
    return true
  } catch {
    return false
  }
}

export const tripService = {
  /**
   * Mendapatkan daftar perjalanan tersimpan.
   * Mengambil dari Supabase jika user telah login & Supabase terhubung,
   * serta menggabungkan data lokal agar tidak ada rencana yang hilang.
   */
  async list() {
    const user = await authService.getUser()
    // 1. Pengguna tanpa login tidak boleh mengakses data perjalanan personal
    if (!user) {
      return []
    }

    const localTrips = readLocal().filter((t) => t.userId === user.id)
    const isDemoUser = user.id?.startsWith('identity-') || user.id?.startsWith('demo-') || user.id?.startsWith('usr-')

    if (isSupabaseConfigured() && !isDemoUser) {
      try {
        const { data, error } = await supabase
          .from('trips')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })

        if (!error && data) {
          // Gabungkan dengan data lokal tanpa duplikasi
          const combinedMap = new Map()
          localTrips.forEach((t) => combinedMap.set(t.remoteId || t.id, t))
          data.forEach((remote) => {
            combinedMap.set(remote.id, fromRemote(remote, combinedMap.get(remote.id)))
          })
          return Array.from(combinedMap.values()).sort(
            (a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)
          )
        }
      } catch (err) {
        console.warn('Gagal memuat perjalanan dari Supabase, memuat dari penyimpanan lokal:', err)
      }
    }

    return localTrips.sort(
      (a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)
    )
  },

  async get(id) {
    const user = await authService.getUser()
    if (!user) return null

    const local = readLocal().find((trip) => (trip.id === id || trip.remoteId === id) && trip.userId === user.id)
    const remoteId = local?.remoteId || (isUUID(id) ? id : null)
    const isDemoUser = user.id?.startsWith('identity-') || user.id?.startsWith('demo-') || user.id?.startsWith('usr-')
    if (isSupabaseConfigured() && remoteId && !isDemoUser) {
      try {
        const { data, error } = await supabase
          .from('trips')
          .select('*')
          .eq('id', remoteId)
          .eq('user_id', user.id)
          .maybeSingle()

        if (!error && data) {
          return fromRemote(data, local)
        }
      } catch {
        // Fallback ke lokal
      }
    }

    const found = local
    if (found && found.userId === user.id) {
      return found
    }
    return null
  },

  async save(itinerary, { remote = true, preserveUpdatedAt = false } = {}) {
    const user = await authService.getUser()
    if (!user) throw new Error('Silakan masuk untuk menyimpan perjalanan.')
    const record = {
      ...itinerary,
      userId: user?.id || null,
      updatedAt: preserveUpdatedAt && itinerary.updatedAt ? itinerary.updatedAt : new Date().toISOString(),
    }

    const cached = readLocal().find((trip) => trip.id === itinerary.id && trip.userId === user.id)
    const isDemoUser = user.id?.startsWith('identity-') || user.id?.startsWith('demo-') || user.id?.startsWith('usr-')
    if (remote && isSupabaseConfigured() && !isDemoUser) {
      const remoteId = itinerary.remoteId || cached?.remoteId || (isUUID(itinerary.id) ? itinerary.id : crypto.randomUUID())
      const { data, error } = await supabase.from('trips').upsert({
        id: remoteId, user_id: user.id, title: itinerary.title || 'Perjalanan baru',
        status: itinerary.status || 'draft', start_date: itinerary.startDate || null, end_date: itinerary.endDate || null,
        total_days: itinerary.totalDays || 1, budget: itinerary.prefs?.budget || itinerary.budget || 0,
        origin: itinerary.prefs?.origin || null, destination_id: itinerary.prefs?.destinationId || null,
        stops: itinerary.stops || [], ai_plan: null, planning_metadata: metadata(itinerary), updated_at: record.updatedAt,
      }).select('id').single()
      if (error || !data) {
        throw new Error('Perjalanan belum tersimpan ke Supabase. Periksa koneksi lalu coba lagi.')
      } else {
        record.remoteId = data.id
      }
    } else if (isDemoUser) {
      record.remoteId = itinerary.remoteId || cached?.remoteId || (isUUID(itinerary.id) ? itinerary.id : crypto.randomUUID())
    }

    const localTrips = readLocal()
    const index = localTrips.findIndex((t) => t.id === itinerary.id && t.userId === user.id)
    if (index >= 0) localTrips[index] = record
    else localTrips.unshift({ ...record, createdAt: new Date().toISOString() })
    writeLocal(localTrips)

    return record
  },

  async syncForAI(itinerary) {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !session) throw new Error('Silakan masuk ke Supabase untuk menggunakan AI.')
    const cached = readLocal().find((trip) => trip.id === itinerary.id && trip.userId === session.user.id)
    const existingId = itinerary.remoteId || cached?.remoteId || (isUUID(itinerary.id) ? itinerary.id : null)
    const activityFingerprint = (src) => JSON.stringify(
      (src.stops || []).map((s) => ({
        id: s.id,
        destinationId: s.destinationId,
        startDay: s.startDay,
        activities: (s.activities || []).map((a) => ({
          day: a.day,
          title: a.title,
          detail: a.detail,
          startTime: a.startTime,
          endTime: a.endTime,
          timeSlot: a.timeSlot,
          placeQuery: a.placeQuery,
          suggestedVisitMinutes: a.suggestedVisitMinutes,
        })),
      })),
    )

    if (existingId) {
      const { data, error } = await supabase.from('trips').select('id,stops,total_days,updated_at,title,end_date,budget,origin,ai_plan,planning_metadata')
        .eq('id', existingId).eq('user_id', session.user.id).maybeSingle()
      if (!error && data) {
        const remoteView = fromRemote(data)
        const activitiesChanged = JSON.stringify(currentActivities({ totalDays: data.total_days, stops: data.stops })) !== JSON.stringify(currentActivities(itinerary))
          || (data.planning_metadata !== undefined && activityFingerprint(remoteView) !== activityFingerprint(itinerary))
        const metadataChanged = data.planning_metadata !== undefined && (
          (data.title || '') !== (itinerary.title || '')
          || Number(data.budget || 0) !== Number(itinerary.prefs?.budget || itinerary.budget || 0)
          || (data.origin || '') !== (itinerary.prefs?.origin || '')
          || (data.planning_metadata?.prefs?.transport || '') !== (itinerary.prefs?.transport || '')
          || JSON.stringify((data.stops || []).map((s) => s.lodging)) !== JSON.stringify((itinerary.stops || []).map((s) => s.lodging))
        )
        const needsSync = Boolean(data.ai_plan) || activitiesChanged || metadataChanged
        if (needsSync) {
          const { data: synced, error: syncError } = await supabase.from('trips').update({
            title: itinerary.title || 'Perjalanan baru',
            total_days: itinerary.totalDays || 1,
            end_date: itinerary.endDate || null,
            stops: itinerary.stops || [],
            ai_plan: null,
            status: itinerary.status || 'draft',
            budget: itinerary.prefs?.budget || itinerary.budget || 0,
            origin: itinerary.prefs?.origin || null,
            planning_metadata: metadata(itinerary),
            updated_at: new Date().toISOString(),
          }).eq('id', existingId).eq('user_id', session.user.id).select('id,updated_at').single()
          if (syncError || !synced) {
            throw new Error('Gagal menyinkronkan perubahan ke Supabase sebelum meminta usulan AI.')
          }
          await this.save({ ...itinerary, remoteId: synced.id, updatedAt: synced.updated_at }, { remote: false, preserveUpdatedAt: true })
          return { id: synced.id, updated_at: synced.updated_at }
        }
        if (itinerary.remoteId !== data.id) {
          await this.save({ ...itinerary, remoteId: data.id, updatedAt: data.updated_at }, { remote: false, preserveUpdatedAt: true })
        }
        return { id: data.id, updated_at: data.updated_at }
      }
    }
    const remoteId = existingId || crypto.randomUUID()
    const { data, error } = await supabase.from('trips').upsert({
      id: remoteId, user_id: session.user.id, title: itinerary.title || 'Perjalanan baru',
      total_days: itinerary.totalDays || 1, stops: itinerary.stops || [], ai_plan: null,
      status: itinerary.status || 'draft', start_date: itinerary.startDate || null, end_date: itinerary.endDate || null,
      budget: itinerary.prefs?.budget || 0, origin: itinerary.prefs?.origin || null,
      planning_metadata: metadata(itinerary),
      updated_at: new Date().toISOString(),
    }).select('id,updated_at').single()
    if (error || !data) throw new Error('Simpan perjalanan ke Supabase gagal. Usulan AI belum diminta.')
    await this.save({ ...itinerary, remoteId: data.id, updatedAt: data.updated_at }, { remote: false, preserveUpdatedAt: true })
    return data
  },

  async commitAIProposal(itinerary, proposal) {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !session) throw new Error('Silakan masuk kembali untuk menerapkan usulan AI.')
    const { data, error } = await supabase.from('trips').update({
      title: itinerary.title || 'Perjalanan baru',
      stops: itinerary.stops,
      total_days: itinerary.totalDays || 1,
      end_date: itinerary.endDate || null,
      budget: itinerary.prefs?.budget || itinerary.budget || 0,
      origin: itinerary.prefs?.origin || null,
      status: itinerary.status || 'draft',
      ai_plan: null,
      planning_metadata: metadata(itinerary),
      updated_at: new Date().toISOString(),
    }).eq('id', proposal.tripId).eq('user_id', session.user.id)
      .eq('updated_at', proposal.baseUpdatedAt).select('id,updated_at').maybeSingle()
    if (error || !data) throw new Error('Perjalanan berubah atau tidak dapat disimpan. Muat ulang dan minta usulan baru.')
    return data
  },

  async remove(id) {
    const user = await authService.getUser()
    if (!user) throw new Error('Silakan masuk untuk menghapus perjalanan.')
    const existing = readLocal().find((trip) => trip.id === id && trip.userId === user.id)
    const remoteId = existing?.remoteId || (isUUID(id) ? id : null)
    const isDemoUser = user.id?.startsWith('identity-') || user.id?.startsWith('demo-') || user.id?.startsWith('usr-')
    if (isSupabaseConfigured() && remoteId && !isDemoUser) {
      const { error } = await supabase.from('trips').delete().eq('id', remoteId).eq('user_id', user.id)
      if (error) throw new Error('Perjalanan belum dapat dihapus dari Supabase. Coba lagi.')
    }
    const filtered = readLocal().filter((trip) => trip.id !== id || trip.userId !== user.id)
    writeLocal(filtered)

    return true
  },

  readDraft() {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  },

  writeDraft(prefs) {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(prefs))
    } catch {
      // Abaikan
    }
  },

  /** Bersihkan seluruh state personal saat logout */
  clearPersonalState() {
    try {
      window.localStorage.removeItem(DRAFT_KEY)
      window.sessionStorage.removeItem('nusatrip:onboarding-prefs')
      window.sessionStorage.removeItem('nusatrip:builder-session')
      window.sessionStorage.removeItem('nusatrip:initial-prompt')
    } catch {
      // Abaikan
    }
  },
}
