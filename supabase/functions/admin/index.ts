import { createClient } from '@supabase/supabase-js'
import { aggregateAdminDashboard, isAuthorizedAdmin, sanitizeAboutPayload, sanitizeDestinationPayload } from '../_shared/admin/service.js'
import { generateDestinationDrafts } from '../_shared/admin/destinationAssist.js'
import { safeError } from '../_shared/ai/errors.js'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
}

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers })

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return respond({ ok: false, error: { code: 'INVALID_INPUT', message: 'Metode tidak didukung.' } }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return respond({ ok: false, error: { code: 'CONFIGURATION', message: 'Konfigurasi admin belum lengkap.' } }, 503)
    }

    const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
    if (!token || token.length > 8192) {
      return respond({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Diperlukan sesi masuk yang valid.' } }, 401)
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userErr } = await userClient.auth.getUser(token)
    if (userErr || !userData?.user) {
      return respond({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Sesi Anda tidak valid atau sudah berakhir.' } }, 401)
    }

    const adminDb = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: profile } = await adminDb
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle()

    const adminEmailsEnv = Deno.env.get('ADMIN_EMAILS') || ''
    if (!isAuthorizedAdmin(userData.user, profile?.role || 'user', adminEmailsEnv)) {
      return respond({ ok: false, error: { code: 'FORBIDDEN', message: 'Akun ini belum memiliki izin Panel Admin.' } }, 403)
    }

    const body = await request.json().catch(() => ({}))
    const action = String(body?.action || 'dashboard')

    if (action === 'updateAbout') {
      const sanitized = sanitizeAboutPayload(body?.about || {})
      const { data: saved, error: saveError } = await adminDb
        .from('site_about')
        .upsert(
          {
            id: 'default',
            ...sanitized,
            updated_at: new Date().toISOString(),
            updated_by: userData.user.id,
          },
          { onConflict: 'id' },
        )
        .select('*')
        .single()

      if (saveError) {
        return respond({ ok: false, error: { code: 'INTERNAL', message: 'Gagal menyimpan pembaruan About Me.' } }, 500)
      }

      return respond({
        ok: true,
        data: {
          name: saved.team_name,
          introduction: saved.introduction,
          story: saved.story,
          email: saved.email,
          members: saved.members,
          updatedAt: saved.updated_at,
        },
      })
    }

    if (action === 'assistDestinations') {
      const names = (Array.isArray(body?.names) ? body.names : [])
        .map((item: unknown) => String(item || '').trim())
        .filter(Boolean)
        .slice(0, 20)
      if (!names.length) {
        return respond({ ok: false, error: { code: 'INVALID_INPUT', message: 'Isi minimal satu nama destinasi.' } }, 400)
      }

      try {
        const drafts = await generateDestinationDrafts({
          env: (key: string) => Deno.env.get(key),
          names,
        })
        return respond({ ok: true, data: { drafts } })
      } catch (error) {
        const safe = safeError(error)
        return respond({ ok: false, error: safe }, safe.code === 'INVALID_INPUT' ? 400 : (error as { status?: number })?.status || 502)
      }
    }

    if (action === 'saveDestinations') {
      const raw = Array.isArray(body?.destinations) ? body.destinations : []
      if (!raw.length || raw.length > 30) {
        return respond({ ok: false, error: { code: 'INVALID_INPUT', message: 'Jumlah destinasi harus antara 1 dan 30.' } }, 400)
      }

      let destinations
      try {
        destinations = raw.map((item: unknown) => sanitizeDestinationPayload(item))
      } catch (error) {
        return respond({ ok: false, error: { code: 'INVALID_INPUT', message: (error as Error)?.message || 'Data destinasi tidak valid.' } }, 400)
      }

      const rows = destinations.map((item) => ({
        id: item.id,
        data: item,
        updated_at: new Date().toISOString(),
        updated_by: userData.user.id,
      }))
      const { data: saved, error: saveError } = await adminDb
        .from('site_destinations')
        .upsert(rows, { onConflict: 'id' })
        .select('data')

      if (saveError) {
        return respond({ ok: false, error: { code: 'INTERNAL', message: 'Gagal menyimpan katalog destinasi.' } }, 500)
      }

      return respond({ ok: true, data: { destinations: (saved || []).map((row: { data: unknown }) => row.data) } })
    }

    if (action === 'deleteDestination') {
      const id = String(body?.id || '').trim()
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 80) {
        return respond({ ok: false, error: { code: 'INVALID_INPUT', message: 'ID destinasi tidak valid.' } }, 400)
      }

      const { error: deleteError } = await adminDb.from('site_destinations').delete().eq('id', id)
      if (deleteError) {
        return respond({ ok: false, error: { code: 'INTERNAL', message: 'Gagal menghapus destinasi.' } }, 500)
      }
      return respond({ ok: true, data: { id } })
    }

    const [{ data: profiles }, { data: trips }, { data: usageLogs }, { data: aboutRow }] = await Promise.all([
      adminDb.from('profiles').select('id,email,full_name,role,created_at').order('created_at', { ascending: false }).limit(2000),
      adminDb.from('trips').select('id,status,created_at').order('created_at', { ascending: false }).limit(3000),
      adminDb.from('ai_usage_logs').select('id,user_id,feature,status,error_code,duration_ms,total_tokens,created_at').order('created_at', { ascending: false }).limit(2000),
      adminDb.from('site_about').select('*').eq('id', 'default').maybeSingle(),
    ])

    const dashboard = aggregateAdminDashboard({
      profiles: profiles || [],
      trips: trips || [],
      usageLogs: usageLogs || [],
      aboutRow: aboutRow || null,
    })

    return respond({ ok: true, data: dashboard })
  } catch {
    return respond({ ok: false, error: { code: 'INTERNAL', message: 'Terjadi kesalahan saat memproses permintaan admin.' } }, 500)
  }
})
