import { createClient } from '@supabase/supabase-js'
import { createHandler } from '../_shared/ai/handler.js'
import { AIError } from '../_shared/ai/errors.js'

// The function uses an untyped client; RPC names are owned by the migrations.
type UntypedRpc = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message?: string } | null }>
}

Deno.serve(createHandler({
  env: (key: string) => Deno.env.get(key),
  authenticate: async (token: string) => {
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('SUPABASE_ANON_KEY')
    if (!url || !key) throw new AIError('CONFIGURATION')
    const db = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data, error } = await db.auth.getUser(token)
    if (error || !data.user) throw new AIError('UNAUTHORIZED')
    return { user: data.user, db }
  },
  consumeQuota: async ({ db }: { db: ReturnType<typeof createClient> }) => {
    const { data, error } = await db.rpc('consume_ai_quota')
    if (error) throw new AIError('INTERNAL')
    return data === true
  },
  loadTrip: async ({ db, user }: { db: ReturnType<typeof createClient>, user: { id: string } }, tripId: string) => {
    const { data, error } = await db.from('trips')
      .select('id,user_id,title,total_days,budget,origin,stops,ai_plan,planning_metadata,updated_at').eq('id', tripId).eq('user_id', user.id).maybeSingle()
    if (error) throw new AIError('INTERNAL')
    return data
  },
  logUsage: async (
    { db }: { db: ReturnType<typeof createClient> },
    entry: { feature: string; status: string; errorCode: string | null; durationMs: number; totalTokens: number },
  ) => {
    await (db as unknown as UntypedRpc).rpc('log_ai_usage', {
      p_feature: entry.feature,
      p_status: entry.status,
      p_error_code: entry.errorCode,
      p_duration_ms: entry.durationMs,
      p_tokens: entry.totalTokens,
    })
  },
}))
