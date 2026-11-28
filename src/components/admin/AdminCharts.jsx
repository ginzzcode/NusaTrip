import { useState } from 'react'
import DepthCard from '../ui/DepthCard'

function formatCompactNumber(num) {
  const n = Number(num) || 0
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
  return String(n)
}

export function UserGrowthChart({ series = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null)
  const [showTable, setShowTable] = useState(false)

  if (!series.length) {
    return (
      <DepthCard>
        <p className="muted">Data pertumbuhan pengguna belum tersedia.</p>
      </DepthCard>
    )
  }

  const maxTotal = Math.max(4, ...series.map((d) => d.totalUsers || 0))
  const displayBars = series.slice(-6)
  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1]

  return (
    <DepthCard as="section" reveal="soft" aria-labelledby="judul-chart-user">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <strong id="judul-chart-user" className="text-[15px] font-bold text-cafe-noir">
            Perkembangan Pengguna ({series.length} Hari)
          </strong>
          <p className="muted text-xs">Total pengguna kumulatif &amp; pendaftaran baru harian</p>
        </div>

        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="btn btn-outline btn-sm"
        >
          {showTable ? 'Tampilkan grafik' : 'Lihat tabel data'}
        </button>
      </div>

      {activePoint ? (
        <div className="card-cream mt-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
          <span className="font-semibold text-cafe-noir">
            {activePoint.label} ({activePoint.date})
          </span>
          <div className="flex flex-wrap gap-3">
            <span className="text-coffee">
              Total kumulatif: <strong className="text-cafe-noir">{activePoint.totalUsers}</strong>
            </span>
            <span className="text-coffee">
              Baru: <strong className="text-ebony">+{activePoint.newUsers}</strong>
            </span>
          </div>
        </div>
      ) : null}

      {showTable ? (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="user-table-caption"
          className="table-wrapper mt-3 max-h-[200px]"
        >
          <table className="table">
            <caption id="user-table-caption" className="sr-only">
              Perkembangan pengguna selama {series.length} hari terakhir
            </caption>
            <thead>
              <tr>
                <th scope="col">Tanggal</th>
                <th scope="col">User Baru</th>
                <th scope="col">Total Kumulatif</th>
              </tr>
            </thead>
            <tbody>
              {series.map((row) => (
                <tr key={row.date}>
                  <th scope="row" className="font-medium text-cafe-noir">
                    {row.label}
                  </th>
                  <td className="font-semibold text-ebony">+{row.newUsers}</td>
                  <td className="font-bold text-cafe-noir">{row.totalUsers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <figure className="mt-2">
          <div className="bar-chart" role="img" aria-label={`Grafik perkembangan jumlah pengguna dalam ${series.length} hari terakhir`}>
            {displayBars.map((item, idx) => {
              const globalIdx = series.length - displayBars.length + idx
              const pct = Math.max(18, Math.round(((item.totalUsers || 0) / maxTotal) * 100))
              const barColor =
                idx < 2 ? 'var(--grullo)' : idx < 4 ? 'var(--coffee)' : 'var(--ebony)'
              return (
                <div
                  key={item.date}
                  className="bar-col cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(globalIdx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <div
                    className="bar-fill transition-opacity hover:opacity-85"
                    style={{ height: `${pct}%`, background: barColor }}
                    title={`${item.label}: ${item.totalUsers} total (+${item.newUsers} baru)`}
                  />
                  <small className="text-[11px] font-medium text-coffee">{item.label}</small>
                </div>
              )
            })}
          </div>
          <figcaption className="sr-only">
            Grafik perkembangan pengguna kumulatif dari {displayBars[0]?.label} hingga {displayBars[displayBars.length - 1]?.label}.
          </figcaption>
        </figure>
      )}
    </DepthCard>
  )
}

export function AiUsageChart({ series = [], features = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null)

  const displayBars = series.slice(-6)
  const maxDaily = Math.max(4, ...displayBars.map((d) => d.total || 0))
  const activeDay = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1]
  const featureMax = Math.max(1, ...features.map((f) => f.total || 0))

  return (
    <DepthCard as="section" reveal="soft" aria-labelledby="judul-chart-ai">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <strong id="judul-chart-ai" className="text-[15px] font-bold text-cafe-noir">
            Penggunaan Token AI Harian
          </strong>
          <p className="muted text-xs">Permintaan AI sukses vs galat &amp; rincian per fitur</p>
        </div>
      </div>

      {activeDay ? (
        <div className="card-cream mt-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
          <span className="font-semibold text-cafe-noir">{activeDay.label}</span>
          <div className="flex flex-wrap gap-3">
            <span className="text-success">
              Sukses: <strong>{activeDay.success}</strong>
            </span>
            <span className="text-danger">
              Galat: <strong>{(activeDay.error || 0) + (activeDay.rateLimited || 0)}</strong>
            </span>
            <span className="text-coffee">
              Token: <strong className="text-ebony">{formatCompactNumber(activeDay.tokens)}</strong>
            </span>
          </div>
        </div>
      ) : null}

      <figure className="mt-2">
        <div
          className="bar-chart"
          role="img"
          aria-label={`Grafik batang penggunaan AI sukses dan galat selama ${series.length} hari terakhir`}
        >
          {displayBars.map((item, idx) => {
            const globalIdx = series.length - displayBars.length + idx
            const pct = Math.max(18, Math.round(((item.total || 0) / maxDaily) * 100))
            const isLast = idx === displayBars.length - 1
            return (
              <div
                key={item.date}
                className="bar-col cursor-pointer"
                onMouseEnter={() => setHoveredIdx(globalIdx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <div
                  className="bar-fill transition-opacity hover:opacity-85"
                  style={{
                    height: `${pct}%`,
                    background: isLast ? 'var(--coffee)' : 'var(--ebony)',
                  }}
                  title={`${item.label}: ${item.total} permintaan (${formatCompactNumber(item.tokens)} token)`}
                />
                <small className="text-[11px] font-medium text-coffee">{item.label}</small>
              </div>
            )
          })}
        </div>
        <figcaption className="sr-only">
          Distribusi penggunaan AI harian berdasarkan total permintaan dan token.
        </figcaption>
      </figure>

      {features.length ? (
        <div className="mt-4 space-y-2 border-t border-grullo/35 pt-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-coffee">
            Pemakaian per fitur AI
          </p>
          {features.slice(0, 4).map((item) => {
            const pct = Math.max(6, Math.round((item.total / featureMax) * 100))
            return (
              <div key={item.feature} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-mono text-cafe-noir">{item.feature}</span>
                  <span className="text-coffee">
                    <strong className="text-ebony">{item.total}</strong>x ({item.success} sukses)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-pill bg-grullo/25">
                  <div className="h-full rounded-pill bg-ebony" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
    </DepthCard>
  )
}
