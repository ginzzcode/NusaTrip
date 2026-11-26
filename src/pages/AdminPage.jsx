import { useCallback, useEffect, useState } from 'react'
import { Activity, RefreshCw, ShieldAlert, ShieldCheck, Sparkles, TrendingUp, Users } from 'lucide-react'
import Button from '../components/ui/Button'
import { Spinner } from '../components/ui/Skeleton'
import { ErrorState } from '../components/ui/States'
import { useToast } from '../hooks/useToast'
import { adminService } from '../services/adminService'
import { AiUsageChart, UserGrowthChart } from '../components/admin/AdminCharts'
import AboutEditorPanel from '../components/admin/AboutEditorPanel'

export default function AdminPage() {
  const { push } = useToast()
  const [tab, setTab] = useState('overview') // 'overview' | 'logs' | 'about'
  const [state, setState] = useState({ status: 'loading', data: null, error: '', forbidden: false })

  const loadDashboard = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: '', forbidden: false }))
    try {
      const data = await adminService.fetchDashboard()
      setState({ status: 'ready', data, error: '', forbidden: false })
    } catch (err) {
      setState({
        status: 'error',
        data: null,
        error: err.message || 'Gagal memuat data admin.',
        forbidden: err.status === 403 || err.code === 'FORBIDDEN',
      })
    }
  }, [])

  useEffect(() => {
    let active = true
    adminService
      .fetchDashboard()
      .then((data) => {
        if (active) setState({ status: 'ready', data, error: '', forbidden: false })
      })
      .catch((err) => {
        if (active) {
          setState({
            status: 'error',
            data: null,
            error: err.message || 'Gagal memuat data admin.',
            forbidden: err.status === 403 || err.code === 'FORBIDDEN',
          })
        }
      })
    return () => {
      active = false
    }
  }, [])

  if (state.status === 'loading') {
    return (
      <div className="shell flex min-h-[60vh] flex-col items-center justify-center gap-3 py-16">
        <Spinner label="Memuat panel admin..." />
        <p className="text-sm text-muted">Mengambil metrik AI dan pertumbuhan pengguna...</p>
      </div>
    )
  }

  if (state.status === 'error') {
    if (state.forbidden) {
      return (
        <div className="shell py-14 sm:py-20">
          <div className="mx-auto max-w-2xl rounded-panel border border-line bg-paper p-6 shadow-panel sm:p-8">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-btn border border-danger/30 bg-danger-soft text-danger">
                <ShieldAlert aria-hidden="true" className="h-5 w-5" />
              </span>
              <div>
                <h1 className="font-display text-2xl text-navy">Akses Khusus Panel Admin</h1>
                <p className="mt-2 text-sm leading-relaxed text-body">
                  {state.error} Untuk membuka panel ini dengan akun Supabase Anda, tambahkan email Anda ke secret{' '}
                  <code className="text-ocean">ADMIN_EMAILS</code> atau atur kolom{' '}
                  <code className="text-ocean">profiles.role = &apos;admin&apos;</code> di SQL Editor Supabase.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button to="/" variant="accent">Kembali ke beranda</Button>
                  <Button onClick={loadDashboard} variant="outline">Periksa ulang akses</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="shell py-16">
        <ErrorState body={state.error} action={<Button onClick={loadDashboard}>Muat ulang</Button>} />
      </div>
    )
  }

  const data = state.data
  const s = data.summary || {}

  const handleSaveAbout = async (aboutInput) => {
    const saved = await adminService.saveAbout(aboutInput)
    setState((prev) => ({ ...prev, data: { ...prev.data, about: saved } }))
    push('Konten About Me berhasil diperbarui.')
    return saved
  }

  const handleResetAbout = async () => {
    const reset = await adminService.resetAbout()
    setState((prev) => ({ ...prev, data: { ...prev.data, about: reset } }))
    push('Konten About Me dikembalikan ke template awal.')
    return reset
  }

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] py-8 lg:py-10">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 rounded-panel border border-line bg-paper p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-ocean/40 bg-ice px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wider text-ocean">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                Panel Admin
              </span>
              {data.isPreviewData ? (
                <span className="rounded-pill border border-line bg-subtle px-2.5 py-0.5 text-[0.7rem] text-muted">
                  Mode pratinjau lokal
                </span>
              ) : null}
            </div>
            <h1 className="mt-2 font-display text-2xl text-navy sm:text-3xl">
              Monitoring AI, Pengguna &amp; Konten Situs
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={loadDashboard} variant="outline" size="sm">
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Segarkan data</span>
            </Button>
          </div>
        </header>

        {/* Ringkasan KPI 4 Kolom */}
        <section aria-label="Ringkasan metrik utama" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-card border border-line bg-paper p-4 shadow-hair">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>TOTAL USER TERDAFTAR</span>
              <Users aria-hidden="true" className="h-4 w-4 text-ocean" />
            </div>
            <p className="mt-2 font-display text-3xl text-navy">{s.totalUsers ?? 0}</p>
            <p className="mt-1 text-xs text-ocean">+{s.newUsers7d ?? 0} user baru dalam 7 hari</p>
          </div>

          <div className="rounded-card border border-line bg-paper p-4 shadow-hair">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>PEMAKAIAN AI TOTAL</span>
              <Sparkles aria-hidden="true" className="h-4 w-4 text-ocean" />
            </div>
            <p className="mt-2 font-display text-3xl text-navy">{s.totalAiCalls ?? 0}</p>
            <p className="mt-1 text-xs text-body">
              {s.aiCalls24h ?? 0} panggilan 24 jam · Sukses {s.aiSuccessRate ?? 100}%
            </p>
          </div>

          <div className="rounded-card border border-line bg-paper p-4 shadow-hair">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>LATENSI &amp; TOKEN AI</span>
              <Activity aria-hidden="true" className="h-4 w-4 text-ocean" />
            </div>
            <p className="mt-2 font-display text-3xl text-navy">{s.avgLatencyMs ?? 0} ms</p>
            <p className="mt-1 text-xs text-body">
              Total tercatat: {(s.totalTokens ?? 0).toLocaleString('id-ID')} token
            </p>
          </div>

          <div className="rounded-card border border-line bg-paper p-4 shadow-hair">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>ITINERARY DIBUAT</span>
              <TrendingUp aria-hidden="true" className="h-4 w-4 text-ocean" />
            </div>
            <p className="mt-2 font-display text-3xl text-navy">{s.totalTrips ?? 0}</p>
            <p className="mt-1 text-xs text-body">
              {s.savedTrips ?? 0} tersimpan · {s.draftTrips ?? 0} draf
            </p>
          </div>
        </section>

        {/* Tab Navigasi Panel Admin */}
        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Bagian panel admin">
          {[
            { id: 'overview', label: 'Grafik Perkembangan & AI' },
            { id: 'logs', label: `Log Aktivitas AI (${data.recentLogs?.length || 0})` },
            { id: 'about', label: 'Edit About Me' },
          ].map((item) => {
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`pressable min-h-[44px] rounded-btn border px-4 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? 'border-ocean bg-ice text-ocean shadow-hair'
                    : 'border-line bg-paper text-body hover:border-ocean/50 hover:text-navy'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="mt-5">
          {tab === 'overview' ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <UserGrowthChart series={data.userGrowthSeries || []} />
              <AiUsageChart series={data.aiUsageSeries || []} features={data.aiFeatureBreakdown || []} />
            </div>
          ) : null}

          {tab === 'logs' ? (
            <section
              aria-labelledby="judul-log-ai"
              className="rounded-panel border border-line bg-paper p-5 shadow-soft"
            >
              <h2 id="judul-log-ai" className="font-sans text-[0.95rem] font-bold text-navy">
                Riwayat Panggilan AI Terbaru
              </h2>
              <p className="mt-1 text-xs text-muted">
                Menampilkan 20 panggilan terbaru beserta status eksekusi, latensi, dan token.
              </p>

              <div className="mt-4 overflow-x-auto rounded-card border border-line">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <caption className="sr-only">Riwayat permintaan API AI NusaTrip</caption>
                  <thead className="bg-subtle text-muted">
                    <tr>
                      <th scope="col" className="px-3.5 py-2.5 font-semibold">Fitur AI</th>
                      <th scope="col" className="px-3.5 py-2.5 font-semibold">Pengguna</th>
                      <th scope="col" className="px-3.5 py-2.5 font-semibold">Status</th>
                      <th scope="col" className="px-3.5 py-2.5 font-semibold">Latensi</th>
                      <th scope="col" className="px-3.5 py-2.5 font-semibold">Token</th>
                      <th scope="col" className="px-3.5 py-2.5 font-semibold">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {(data.recentLogs || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-muted">
                          Belum ada log aktivitas AI yang tercatat.
                        </td>
                      </tr>
                    ) : (
                      data.recentLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-ice/35">
                          <td className="px-3.5 py-2.5 font-mono text-navy">{log.feature}</td>
                          <td className="px-3.5 py-2.5 text-body">{log.userLabel}</td>
                          <td className="px-3.5 py-2.5">
                            <span
                              className={`inline-flex rounded-pill border px-2 py-0.5 text-[0.68rem] font-semibold ${
                                log.status === 'success'
                                  ? 'border-success/40 bg-success-soft text-success'
                                  : 'border-danger/40 bg-danger-soft text-danger'
                              }`}
                            >
                              {log.status === 'success' ? 'Sukses' : log.errorCode || log.status}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-body">{log.durationMs} ms</td>
                          <td className="px-3.5 py-2.5 text-ocean">{log.totalTokens}</td>
                          <td className="px-3.5 py-2.5 text-muted">
                            {log.createdAt ? new Date(log.createdAt).toLocaleString('id-ID') : '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {tab === 'about' ? (
            <AboutEditorPanel
              initialAbout={data.about}
              onSave={handleSaveAbout}
              onReset={handleResetAbout}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
