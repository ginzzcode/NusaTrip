import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, ShieldAlert } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import Button from '../components/ui/Button'
import { Spinner } from '../components/ui/Skeleton'
import { ErrorState } from '../components/ui/States'
import { useToast } from '../hooks/useToast'
import { adminService } from '../services/adminService'
import { AiUsageChart, UserGrowthChart } from '../components/admin/AdminCharts'
import AboutEditorPanel from '../components/admin/AboutEditorPanel'

export default function AdminPage() {
  const { push } = useToast()
  const [tab, setTab] = useState('all')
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
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 py-16">
        <Spinner label="Memuat panel admin..." />
        <p className="text-sm text-coffee">Mengambil metrik AI dan pertumbuhan pengguna...</p>
      </div>
    )
  }

  if (state.status === 'error') {
    if (state.forbidden) {
      return (
        <DepthCard className="mx-auto my-8 max-w-2xl p-8">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border border-[#C26D53] bg-[#FAEDEA] text-danger">
              <ShieldAlert aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-cafe-noir">Akses Khusus Panel Admin</h1>
              <p className="mt-2 text-sm leading-relaxed text-coffee">
                {state.error} Untuk membuka panel ini dengan akun Supabase Anda, tambahkan email Anda ke secret{' '}
                <code className="font-semibold text-ebony">ADMIN_EMAILS</code> atau atur kolom{' '}
                <code className="font-semibold text-ebony">profiles.role = &apos;admin&apos;</code> di SQL Editor Supabase.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button to="/" variant="dark">
                  Kembali ke beranda
                </Button>
                <Button onClick={loadDashboard} variant="outline">
                  Periksa ulang akses
                </Button>
              </div>
            </div>
          </div>
        </DepthCard>
      )
    }

    return (
      <div className="py-12">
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

  const showCharts = tab === 'all' || tab === 'overview'
  const showLogs = tab === 'all' || tab === 'logs'
  const showAbout = tab === 'all' || tab === 'about'

  return (
    <section
      className="page-view active"
      data-route="/admin"
      data-access="protected-admin"
      data-page-name="AdminDashboardPage"
    >
      <div className="section-header">
        <div>
          <span className="badge">Admin Only · System Monitor</span>
          <h1 className="section-title mt-2">
            Dashboard <span>Administrator</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="badge badge-coffee">Role: Super Admin</span>
          {data.isPreviewData ? <span className="badge">Pratinjau Lokal</span> : null}
          <button type="button" onClick={loadDashboard} className="btn btn-outline btn-sm">
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Segarkan data</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Bagian panel admin">
        {[
          { id: 'all', label: 'Semua Ringkasan' },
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
              className={`chip ${active ? 'active' : ''}`}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid-4 mb-6">
        <DepthCard>
          <small className="muted">Total Pengguna</small>
          <h2 className="mt-1 text-2xl font-bold text-cafe-noir">
            {(s.totalUsers ?? 0).toLocaleString('id-ID')}
          </h2>
          <small className="font-semibold text-ebony">+{s.newUsers7d ?? 0} user baru 7 hari</small>
        </DepthCard>

        <DepthCard>
          <small className="muted">Permintaan AI</small>
          <h2 className="mt-1 text-2xl font-bold text-cafe-noir">
            {(s.totalAiCalls ?? 0).toLocaleString('id-ID')}
          </h2>
          <small className="font-semibold text-ebony">{s.aiSuccessRate ?? 100}% sukses</small>
        </DepthCard>

        <DepthCard>
          <small className="muted">Rata-rata Latensi</small>
          <h2 className="mt-1 text-2xl font-bold text-cafe-noir">
            {((s.avgLatencyMs ?? 0) / 1000).toFixed(2)}s
          </h2>
          <small className="muted">{(s.totalTokens ?? 0).toLocaleString('id-ID')} token</small>
        </DepthCard>

        <DepthCard>
          <small className="muted">Total Itinerary</small>
          <h2 className="mt-1 text-2xl font-bold text-cafe-noir">
            {(s.totalTrips ?? 0).toLocaleString('id-ID')}
          </h2>
          <small className="font-semibold text-ebony">
            {s.savedTrips ?? 0} tersimpan · {s.draftTrips ?? 0} draf
          </small>
        </DepthCard>
      </div>

      {showCharts ? (
        <div className="grid-2 mb-6">
          <UserGrowthChart series={data.userGrowthSeries || []} />
          <AiUsageChart series={data.aiUsageSeries || []} features={data.aiFeatureBreakdown || []} />
        </div>
      ) : null}

      {showLogs || showAbout ? (
        <div className={showLogs && showAbout ? 'grid-2' : 'grid gap-6'}>
          {showLogs ? (
            <DepthCard as="section" reveal="soft" aria-labelledby="judul-log-ai">
              <strong id="judul-log-ai" className="mb-3 block text-[15px] font-bold text-cafe-noir">
                Log Aktivitas AI Terbaru
              </strong>

              <div tabIndex={0} role="region" aria-labelledby="judul-log-ai" className="table-wrapper">
                <table className="table">
                  <caption className="sr-only">Riwayat permintaan API AI NusaTrip</caption>
                  <thead>
                    <tr>
                      <th scope="col">Waktu</th>
                      <th scope="col">Endpoint</th>
                      <th scope="col">Status</th>
                      <th scope="col">Token</th>
                      <th scope="col">Latensi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.recentLogs || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center text-coffee">
                          Belum ada log aktivitas AI yang tercatat.
                        </td>
                      </tr>
                    ) : (
                      data.recentLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="whitespace-nowrap text-coffee">
                            {log.createdAt
                              ? new Date(log.createdAt).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '-'}
                          </td>
                          <th scope="row" className="font-mono text-xs font-semibold text-cafe-noir">
                            /{log.feature}
                          </th>
                          <td>
                            <span
                              className={`badge text-[11px] ${
                                log.status === 'success' ? '' : 'badge-coffee'
                              }`}
                            >
                              {log.status === 'success' ? 'Sukses' : log.errorCode || log.status}
                            </span>
                          </td>
                          <td className="font-semibold text-cafe-noir">
                            {(log.totalTokens ?? 0).toLocaleString('id-ID')}
                          </td>
                          <td className="text-coffee">{((log.durationMs ?? 0) / 1000).toFixed(2)}s</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </DepthCard>
          ) : null}

          {showAbout ? (
            <AboutEditorPanel
              initialAbout={data.about}
              onSave={handleSaveAbout}
              onReset={handleResetAbout}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
