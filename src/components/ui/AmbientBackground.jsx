import { useEffect, useRef } from 'react'
import WaveLandmarks from './WaveLandmarks'

/**
 * Lapisan laut di belakang konten. Tiap pita punya gradient sendiri supaya
 * perpindahannya terbaca sebagai air, bukan bidang warna datar.
 */
const waves = [
  {
    key: 'back',
    // Written out in full so Tailwind's content scanner keeps the band styles.
    className: 'ambient-wave ambient-wave-back',
    id: 'wave-sky-far',
    path: 'M-220 300C60 40 360 520 760 300S1300 90 1820 320V820H-220Z',
    stops: [
      { offset: 0, opacity: 0.26 },
      { offset: 0.22, opacity: 0.15 },
      { offset: 0.52, opacity: 0.05 },
      { offset: 1, opacity: 0 },
    ],
  },
  {
    key: 'mid',
    className: 'ambient-wave ambient-wave-mid',
    id: 'wave-sky-mid',
    path: 'M-220 420C120 620 340 140 800 380S1300 660 1820 300V820H-220Z',
    stops: [
      { offset: 0, opacity: 0.2 },
      { offset: 0.24, opacity: 0.11 },
      { offset: 0.55, opacity: 0.04 },
      { offset: 1, opacity: 0 },
    ],
  },
  {
    key: 'front',
    className: 'ambient-wave ambient-wave-front',
    id: 'wave-sky-near',
    path: 'M-220 520C160 760 420 320 860 500S1360 700 1820 420V820H-220Z',
    stops: [
      { offset: 0, opacity: 0.16 },
      { offset: 0.26, opacity: 0.08 },
      { offset: 0.58, opacity: 0.03 },
      { offset: 1, opacity: 0 },
    ],
  },
]

function Wave({ wave, children }) {
  return (
    <div className={wave.className}>
      <svg viewBox="0 0 1600 820" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={wave.id} x1="0" y1="0" x2="0.2" y2="1">
            {wave.stops.map((stop) => (
              <stop
                key={stop.offset}
                offset={stop.offset}
                stopColor="rgb(var(--color-sky))"
                stopOpacity={stop.opacity}
              />
            ))}
          </linearGradient>
        </defs>
        <path d={wave.path} fill={`url(#${wave.id})`} />
        <path d={wave.path} fill="none" stroke="rgb(var(--color-sky))" strokeOpacity="0.1" strokeWidth="1.5" />
      </svg>
      {children}
    </div>
  )
}

export default function AmbientBackground() {
  const background = useRef(null)

  useEffect(() => {
    const updateVisibility = () => {
      if (background.current) background.current.dataset.hidden = String(document.hidden)
    }
    updateVisibility()
    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [])

  const [back, mid, front] = waves

  return (
    <div ref={background} className="ambient-background" aria-hidden="true">
      <div className="ambient-light ambient-light-warm" />
      <div className="ambient-light ambient-light-soft" />
      <div className="ambient-horizon" />
      <Wave wave={back}>
        <WaveLandmarks layer="back" />
      </Wave>
      <Wave wave={mid} />
      <Wave wave={front}>
        <WaveLandmarks layer="front" />
      </Wave>
    </div>
  )
}
