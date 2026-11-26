import { Compass, Landmark, MapPin, Mountain, Palmtree, Waves } from 'lucide-react'

const regions = [
  { name: 'Sumatra & Danau Toba', icon: Waves },
  { name: 'Jawa & Yogyakarta', icon: Compass },
  { name: 'Bromo & Tengger', icon: Mountain },
  { name: 'Bali & Nusa Penida', icon: Palmtree },
  { name: 'Labuan Bajo & Flores', icon: MapPin },
  { name: 'Kalimantan & Derawan', icon: Waves },
  { name: 'Sulawesi & Tana Toraja', icon: Landmark },
  { name: 'Raja Ampat Papua', icon: Compass },
]

export default function TravelPartnerStrip() {
  return (
    <div className="w-full select-none overflow-hidden border-y border-line/70 bg-paper/45 py-4 backdrop-blur-sm">
      <div className="shell">
        <p className="mb-3.5 text-center text-[0.72rem] font-medium uppercase tracking-[0.14em] text-muted">
          Rute Perjalanan Lintas Kepulauan Nusantara
        </p>

        <div className="relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]">
          <div className="flex w-max items-center gap-8 sm:gap-12 animate-marquee pause-on-hover">
            {[...regions, ...regions].map((item, index) => {
              const Icon = item.icon
              return (
                <div
                  key={`${item.name}-${index}`}
                  className="flex items-center gap-2 text-body/85 transition-colors duration-200 hover:text-ocean"
                >
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ocean/75" />
                  <span className="whitespace-nowrap font-sans text-xs font-medium tracking-wide sm:text-[0.82rem]">
                    {item.name}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
