import { useId } from 'react'

const landmarks = {
  monas: {
    name: 'Monas, Jakarta',
    path: 'M58 25C49 20 54 13 58 8C57 14 65 13 65 20C65 23 62 25 58 25ZM53 28H67L64 33H56ZM57 35H63L67 88H53ZM44 88H76L72 94H48ZM39 96H81V101H39ZM33 103H87V109H33ZM27 111H93V140H27Z',
  },
  pahlawan: {
    name: 'Tugu Pahlawan, Surabaya',
    path: 'M60 13L65 23L69 94H51L55 23ZM45 94H75V101H45ZM39 103H81V110H39ZM30 112H90V119H98V140H22V119H30Z',
    detail: 'M59 29H61V91H59Z',
  },
  yogyakarta: {
    name: 'Tugu Yogyakarta',
    path: 'M60 10L64 23H56ZM54 25H66V30H54ZM56 32H64L67 65H53ZM50 65H70V70H50ZM48 72H72V77H48ZM51 79H69V96H51ZM46 96H74V103H46ZM39 105H81V112H39ZM31 114H89V140H31Z',
    detail: 'M57 83H63V91H57Z',
  },
  bajra: {
    name: 'Bajra Sandhi, Denpasar',
    path: 'M60 10L64 23H56ZM55 25H65L67 34H53ZM51 36H69L66 41H54ZM53 43H67V50L73 55H47L53 50ZM47 57H73L78 64H42ZM46 66H74V75H46ZM40 77H80L85 83H35ZM37 85H83V101H37ZM24 91L30 83L36 91V104H84V91L90 83L96 91V108H103V115H110V140H10V115H17V108H24ZM55 90V102H65V90L60 85Z',
  },
  ampera: {
    name: 'Jembatan Ampera, Palembang',
    path: 'M22 43H43V49H41V87H79V49H77V43H98V49H96V87H116V93H96V140H80V93H40V140H24V93H4V87H24V49H22ZM29 52V69H35V52ZM85 52V69H91V52ZM29 74V85H35V74ZM85 74V85H91V74ZM4 82C14 80 20 69 25 57L27 58C22 72 15 83 4 85ZM39 57C50 79 70 79 81 57L83 59C71 84 49 84 37 59ZM95 57C100 69 106 80 116 82V85C105 83 98 72 93 58Z',
  },
}

const layers = {
  back: [
    { key: 'monas', left: '34%', top: '48%', size: 'tall', duration: '11s', delay: '-4s', drift: '7px', lift: '-12px', tilt: '2deg' },
    { key: 'pahlawan', left: '68%', top: '40%', size: 'slender', duration: '13s', delay: '-8s', drift: '-6px', lift: '-10px', tilt: '-1.5deg' },
  ],
  front: [
    { key: 'yogyakarta', left: '35%', top: '43%', size: 'slender', duration: '9s', delay: '-2s', drift: '-8px', lift: '-14px', tilt: '-2deg' },
    { key: 'bajra', left: '53%', top: '48%', size: 'temple', duration: '12s', delay: '-6s', drift: '9px', lift: '-10px', tilt: '1.5deg' },
    { key: 'ampera', left: '68%', top: '58%', size: 'wide', duration: '14s', delay: '-10s', drift: '-6px', lift: '-8px', tilt: '-1deg' },
  ],
}

const sizeClasses = {
  tall: 'ambient-landmark-tall',
  slender: 'ambient-landmark-slender',
  temple: 'ambient-landmark-temple',
  wide: 'ambient-landmark-wide',
}

export default function WaveLandmarks({ layer }) {
  const id = useId()
  const color = 'rgb(var(--color-sky))'

  return layers[layer].map(({ key, left, top, size, duration, delay, drift, lift, tilt }) => {
    const landmark = landmarks[key]
    const gradientId = `${id}-${key}`

    return (
      <div
        key={key}
        className={`ambient-landmark ${sizeClasses[size]}`}
        style={{ '--landmark-x': left, '--landmark-y': top }}
        data-landmark={key}
      >
        <div
          className="ambient-landmark-float"
          style={{
            '--float-duration': duration,
            '--float-delay': delay,
            '--float-drift': drift,
            '--float-lift': lift,
            '--float-tilt': tilt,
          }}
        >
          <svg viewBox="0 0 120 140" fill={`url(#${gradientId})`} focusable="false">
            <title>{landmark.name}</title>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity="0.3" />
                <stop offset="0.6" stopColor={color} stopOpacity="0.22" />
                <stop offset="0.8" stopColor={color} stopOpacity="0.1" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={landmark.path} fillRule="evenodd" />
            {landmark.detail ? <path d={landmark.detail} fill="rgb(var(--color-canvas))" fillOpacity="0.55" /> : null}
          </svg>
        </div>
      </div>
    )
  })
}
