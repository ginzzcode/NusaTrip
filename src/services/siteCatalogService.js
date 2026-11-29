import { applyCustomDestinations } from '../data/destinations'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

const CACHE_KEY = 'nusatrip:site-destinations:v1'

const isValidEntry = (item) => Boolean(item && typeof item === 'object' && typeof item.id === 'string' && item.id)

export function readCachedCustomDestinations() {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter(isValidEntry) : []
  } catch {
    return []
  }
}

export function writeCachedCustomDestinations(list) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(Array.isArray(list) ? list.filter(isValidEntry) : []))
  } catch {
    // Penyimpanan lokal bisa ditolak saat mode pribadi, katalog tetap berjalan.
  }
}

export async function fetchCustomDestinations() {
  const cached = readCachedCustomDestinations()
  if (!isSupabaseConfigured()) return cached

  const { data, error } = await supabase
    .from('site_destinations')
    .select('data')
    .order('created_at', { ascending: true })

  if (error) throw error

  const list = (data || []).map((row) => row?.data).filter(isValidEntry)
  writeCachedCustomDestinations(list)
  return list
}

export function applyCachedCatalog() {
  applyCustomDestinations(readCachedCustomDestinations())
}

export async function refreshCatalog() {
  const custom = await fetchCustomDestinations().catch(() => readCachedCustomDestinations())
  applyCustomDestinations(custom)
  return custom
}
