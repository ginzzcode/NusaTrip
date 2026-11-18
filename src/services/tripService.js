import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'
import { authService } from './authService'
import { currentActivities } from './aiItineraryAdapter'

const LOCAL_STORAGE_KEY = 'nusatrip-ai:trips'
const DRAFT_KEY = 'nusatrip-ai:last-builder'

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

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('trips')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })

        if (!error && data) {
          // Gabungkan dengan data lokal tanpa duplikasi
          const combinedMap = new Map()
          localTrips.forEach((t) => combinedMap.set(t.id, t))
          data.forEach((remote) => {
            combinedMap.set(remote.id, {
              id: remote.id,
              userId: user.id,
              title: remote.title,
              status: remote.status,
              startDate: remote.start_date,
              endDate: remote.end_date,
              totalDays: remote.total_days,
              budget: remote.budget,
              stops: remote.stops || [],
              createdAt: remote.created_at,
              updatedAt: remote.updated_at,
            })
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

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('trips')
          .select('*')
          .eq('id', id)
          .eq('user_id', user.id)
          .maybeSingle()

        if (!error && data) {
          return {
            id: data.id,
            userId: user.id,
            title: data.title,
            status: data.status,
            startDate: data.start_date,
            endDate: data.end_date,
            totalDays: data.total_days,
            budget: data.budget,
            stops: data.stops || [],
            createdAt: data.created_at,
            updatedAt: data.updated_at,
          }
        }
      } catch {
        // Fallback ke lokal
      }
    }

    const found = readLocal().find((trip) => trip.id === id)
    if (found && found.userId === user.id) {
      return found
    }
    return null
  },

  async save(itinerary, { remote = true } = {}) {
    const user = await authService.getUser()
    if (!user) throw new Error('Silakan masuk untuk menyimpan perjalanan.')
    const record = {
      ...itinerary,
      userId: user?.id || null,
      updatedAt: new Date().toISOString(),
    }

    // 1. Simpan ke LocalStorage agar selalu tersedia offline
    const localTrips = readLocal()
    const index = localTrips.findIndex((t) => t.id === itinerary.id && t.userId === user.id)
    if (index >= 0) localTrips[index] = record
    else localTrips.unshift({ ...record, createdAt: new Date().toISOString() })
    writeLocal(localTrips)

    // 2. Simpan ke Supabase jika ada sesi pengguna
    if (remote && isSupabaseConfigured()) {
      try {
        if (user) {
          await supabase.from('trips').upsert({
            id: itinerary.remoteId || (itinerary.id.includes('-') && itinerary.id.length >= 32 ? itinerary.id : undefined),
            user_id: user.id,
            title: itinerary.title || 'Petualangan Baru',
            status: itinerary.status || 'draft',
            start_date: itinerary.startDate || null,
            end_date: itinerary.endDate || null,
            total_days: itinerary.totalDays || 1,
            budget: itinerary.budget || 0,
            origin: itinerary.origin || null,
            destination_id: itinerary.destinationId || null,
            stops: itinerary.stops || [],
            updated_at: new Date().toISOString(),
          })
        }
      } catch (err) {
        console.warn('Gagal menyinkronkan trip ke Supabase:', err)
      }
    }

    return record
  },

  async syncForAI(itinerary) {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !session) throw new Error('Silakan masuk ke Supabase untuk menggunakan AI.')
    const existingId = itinerary.remoteId || (/^[0-9a-f-]{36}$/i.test(itinerary.id) ? itinerary.id : null)
    if (existingId) {
      const { data, error } = await supabase.from('trips').select('id,stops,total_days,updated_at')
        .eq('id', existingId).eq('user_id', session.user.id).maybeSingle()
      if (error || !data) throw new Error('Perjalanan tersimpan tidak ditemukan. Muat ulang sebelum meminta usulan AI.')
      if (JSON.stringify(currentActivities({ totalDays: data.total_days, stops: data.stops })) !== JSON.stringify(currentActivities(itinerary))) {
        throw new Error('Ada perubahan belum tersinkron atau versi perjalanan berbeda. Simpan dan muat ulang sebelum meminta usulan AI.')
      }
      return { id: data.id, updated_at: data.updated_at }
    }
    const remoteId = crypto.randomUUID()
    const { data, error } = await supabase.from('trips').insert({
      id: remoteId, user_id: session.user.id, title: itinerary.title,
      total_days: itinerary.totalDays, stops: itinerary.stops, ai_plan: null,
      updated_at: new Date().toISOString(),
    }).select('id,updated_at').single()
    if (error || !data) throw new Error('Simpan perjalanan ke Supabase gagal. Usulan AI belum diminta.')
    return data
  },

  async commitAIProposal(itinerary, proposal) {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !session) throw new Error('Silakan masuk kembali untuk menerapkan usulan AI.')
    const { data, error } = await supabase.from('trips').update({
      stops: itinerary.stops, updated_at: new Date().toISOString(),
    }).eq('id', proposal.tripId).eq('user_id', session.user.id)
      .eq('updated_at', proposal.baseUpdatedAt).select('id').maybeSingle()
    if (error || !data) throw new Error('Perjalanan berubah atau tidak dapat disimpan. Muat ulang dan minta usulan baru.')
  },

  async remove(id) {
    const user = await authService.getUser()
    if (!user) throw new Error('Silakan masuk untuk menghapus perjalanan.')
    // 1. Hapus dari lokal
    const filtered = readLocal().filter((trip) => trip.id !== id || trip.userId !== user.id)
    writeLocal(filtered)

    // 2. Hapus dari Supabase jika login
    if (isSupabaseConfigured()) {
      try {
        const user = await authService.getUser()
        if (user) {
          await supabase.from('trips').delete().eq('id', id).eq('user_id', user.id)
        }
      } catch (err) {
        console.warn('Gagal menghapus trip dari Supabase:', err)
      }
    }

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
      window.sessionStorage.removeItem('nusatrip:initial-prompt')
    } catch {
      // Abaikan
    }
  },
}
