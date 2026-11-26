import { useState } from 'react'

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
      <div className="rounded-panel border border-line bg-paper p-5 text-sm text-muted">
        Data pertumbuhan pengguna belum tersedia.
      </div>
    )
  }

  const width = 560
  const height = 210
  const padLeft = 34
  const padRight = 14
  const padTop = 18
  const padBottom = 30
  const chartW = width - padLeft - padRight
  const chartH = height - padTop - padBottom

  const maxTotal = Math.max(4, ...series.map((d) => d.totalUsers || 0))
  const maxNew = Math.max(2, ...series.map((d) => d.newUsers || 0))
  const stepX = series.length > 1 ? chartW / (series.length - 1) : chartW

  const points = series.map((item, idx) => {
    const x = padLeft + idx * stepX
    const y = padTop + chartH - ((item.totalUsers || 0) / maxTotal) * chartH
    const barH = ((item.newUsers || 0) / maxNew) * (chartH * 0.36)
    return { ...item, x, y, barH }
  })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1]
  const yTicks = [0, Math.round(maxTotal / 2), maxTotal]

  return (
    <section className="rounded-panel border border-line bg-paper p-5 shadow-soft" aria-labelledby="judul-chart-user">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="judul-chart-user" className="font-sans text-[0.95rem] font-bold text-navy">
            Grafik Perkembangan User (14 Hari)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Garis kumulatif total pengguna &amp; batang pendaftaran harian baru
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="min-h-[36px] rounded-control border border-line bg-subtle px-2.5 py-1 text-xs font-medium text-ocean hover:border-ocean"
        >
          {showTable ? 'Tampilkan grafik' : 'Lihat tabel data'}
        </button>
      </div>

      {activePoint ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-btn border border-line/80 bg-subtle/50 px-3 py-2 text-xs">
          <span className="font-medium text-navy">{activePoint.label} ({activePoint.date})</span>
          <div className="flex flex-wrap gap-3">
            <span className="text-ocean">Total kumulatif: <strong className="text-navy">{activePoint.totalUsers}</strong></span>
            <span className="text-body">Baru hari ini: <strong className="text-ocean">+{activePoint.newUsers}</strong></span>
          </div>
        </div>
      ) : null}

      {showTable ? (
        <div className="mt-3 max-h-[220px] overflow-auto rounded-btn border border-line">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Perkembangan user selama 14 hari terakhir</caption>
            <thead className="bg-subtle text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Tanggal</th>
                <th scope="col" className="px-3 py-2 font-semibold">User Baru</th>
                <th scope="col" className="px-3 py-2 font-semibold">Total Kumulatif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {series.map((row) => (
                <tr key={row.date} className="hover:bg-ice/40">
                  <td className="px-3 py-1.5 text-navy">{row.label}</td>
                  <td className="px-3 py-1.5 text-ocean">+{row.newUsers}</td>
                  <td className="px-3 py-1.5 font-semibold text-navy">{row.totalUsers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <figure className="mt-3">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Grafik perkembangan jumlah pengguna dalam 14 hari terakhir"
            className="h-auto w-full overflow-visible"
          >
            <defs>
              <linearGradient id="user-growth-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--color-ocean))" stopOpacity="0.28" />
                <stop offset="100%" stopColor="rgb(var(--color-ocean))" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {yTicks.map((tick) => {
              const y = padTop + chartH - (tick / maxTotal) * chartH
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="rgb(var(--color-line))"
                    strokeOpacity="0.65"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fill="rgb(var(--color-muted))"
                  >
                    {tick}
                  </text>
                </g>
              )
            })}

            <path d={areaPath} fill="url(#user-growth-grad)" />
            <path
              d={linePath}
              fill="none"
              stroke="rgb(var(--color-ocean))"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((pt, idx) => {
              const isSelected = hoveredIdx === idx
              const showLabel = idx === 0 || idx === Math.floor(points.length / 2) || idx === points.length - 1
              return (
                <g
                  key={pt.date}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  {pt.newUsers > 0 ? (
                    <rect
                      x={pt.x - 6}
                      y={padTop + chartH - pt.barH}
                      width="12"
                      height={Math.max(2, pt.barH)}
                      rx="3"
                      fill="rgb(var(--color-sky))"
                      fillOpacity={isSelected ? '0.85' : '0.42'}
                    />
                  ) : null}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5.5 : 3.5}
                    fill={isSelected ? 'rgb(var(--color-action))' : 'rgb(var(--color-paper))'}
                    stroke="rgb(var(--color-ocean))"
                    strokeWidth="2"
                  />
                  {showLabel ? (
                    <text
                      x={pt.x}
                      y={height - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fill="rgb(var(--color-muted))"
                    >
                      {pt.label}
                    </text>
                  ) : null}
                </g>
              )
            })}
          </svg>
          <figcaption className="mt-2 flex flex-wrap items-center gap-4 text-[0.72rem] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-4 rounded-pill bg-ocean" aria-hidden="true" />
              Total user kumulatif
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-sky/60" aria-hidden="true" />
              Pendaftaran baru per hari
            </span>
          </figcaption>
        </figure>
      )}
    </section>
  )
}

export function AiUsageChart({ series = [], features = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null)

  const width = 560
  const height = 210
  const padLeft = 34
  const padRight = 14
  const padTop = 18
  const padBottom = 30
  const chartW = width - padLeft - padRight
  const chartH = height - padTop - padBottom
  const maxDaily = Math.max(4, ...series.map((d) => d.total || 0))
  const slotW = series.length > 0 ? chartW / series.length : chartW
  const barW = Math.min(22, Math.max(10, slotW * 0.56))
  const activeDay = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1]
  const featureMax = Math.max(1, ...features.map((f) => f.total || 0))

  return (
    <section className="rounded-panel border border-line bg-paper p-5 shadow-soft" aria-labelledby="judul-chart-ai">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="judul-chart-ai" className="font-sans text-[0.95rem] font-bold text-navy">
            Grafik Penggunaan AI (14 Hari)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Distribusi permintaan sukses vs gagal per hari dan per fitur AI
          </p>
        </div>
      </div>

      {activeDay ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-btn border border-line/80 bg-subtle/50 px-3 py-2 text-xs">
          <span className="font-medium text-navy">{activeDay.label}</span>
          <div className="flex flex-wrap gap-3">
            <span className="text-success">Sukses: <strong>{activeDay.success}</strong></span>
            <span className="text-danger">Galat/Limit: <strong>{(activeDay.error || 0) + (activeDay.rateLimited || 0)}</strong></span>
            <span className="text-muted">Token: <strong className="text-ocean">{formatCompactNumber(activeDay.tokens)}</strong></span>
          </div>
        </div>
      ) : null}

      <figure className="mt-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Grafik batang penggunaan AI sukses dan galat selama 14 hari terakhir"
          className="h-auto w-full overflow-visible"
        >
          {[0, Math.round(maxDaily / 2), maxDaily].map((tick) => {
            const y = padTop + chartH - (tick / maxDaily) * chartH
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgb(var(--color-line))"
                  strokeOpacity="0.65"
                  strokeDasharray="3 3"
                />
                <text x={padLeft - 6} y={y + 3} textAnchor="end" fontSize="10" fill="rgb(var(--color-muted))">
                  {tick}
                </text>
              </g>
            )
          })}

          {series.map((item, idx) => {
            const cx = padLeft + idx * slotW + slotW / 2
            const okH = ((item.success || 0) / maxDaily) * chartH
            const errCount = (item.error || 0) + (item.rateLimited || 0)
            const errH = (errCount / maxDaily) * chartH
            const yOk = padTop + chartH - okH
            const yErr = yOk - errH
            const showLabel = idx === 0 || idx === Math.floor(series.length / 2) || idx === series.length - 1
            const isSelected = hoveredIdx === idx

            return (
              <g
                key={item.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {item.success > 0 ? (
                  <rect
                    x={cx - barW / 2}
                    y={yOk}
                    width={barW}
                    height={Math.max(2, okH)}
                    rx="3"
                    fill="rgb(var(--color-success))"
                    fillOpacity={isSelected ? '0.95' : '0.72'}
                  />
                ) : null}
                {errCount > 0 ? (
                  <rect
                    x={cx - barW / 2}
                    y={yErr}
                    width={barW}
                    height={Math.max(3, errH)}
                    rx="3"
                    fill="rgb(var(--color-danger))"
                    fillOpacity={isSelected ? '0.95' : '0.8'}
                  />
                ) : null}
                {showLabel ? (
                  <text x={cx} y={height - 8} textAnchor="middle" fontSize="10" fill="rgb(var(--color-muted))">
                    {item.label}
                  </text>
                ) : null}
              </g>
            )
          })}
        </svg>

        <figcaption className="mt-2 flex flex-wrap items-center gap-4 text-[0.72rem] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-success/80" aria-hidden="true" />
            Permintaan berhasil
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-danger/80" aria-hidden="true" />
            Galat atau batas kuota
          </span>
        </figcaption>
      </figure>

      {features.length ? (
        <div className="mt-4 space-y-2 border-t border-line pt-3">
          <p className="text-[0.72rem] font-semibold uppercase tracking-wider text-muted">
            Pemakaian per fitur AI
          </p>
          {features.slice(0, 5).map((item) => {
            const pct = Math.max(4, Math.round((item.total / featureMax) * 100))
            return (
              <div key={item.feature} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-mono text-navy">{item.feature}</span>
                  <span className="text-muted">
                    <strong className="text-ocean">{item.total}</strong>x ({item.success} sukses)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-pill bg-subtle">
                  <div className="h-full rounded-pill bg-ocean/80" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
