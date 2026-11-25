import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const isConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-anon-publishable-key')
)

/**
 * Inisialisasi Supabase Client resmi.
 * Jika environment variables belum disetel, gunakan placeholder aman agar
 * runtime tidak crash dan UI dapat menampilkan instruksi konfigurasi yang jelas.
 */
export const supabase = createClient(
  isConfigured ? supabaseUrl : 'https://placeholder-nusatrip.supabase.co',
  isConfigured ? supabaseAnonKey : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder',
  {
    auth: {
      persistSession: isConfigured,
      autoRefreshToken: isConfigured,
      detectSessionInUrl: isConfigured,
      flowType: 'pkce',
      storageKey: 'nusatrip-auth-token',
    },
  }
)

export function isSupabaseConfigured() {
  return isConfigured
}
