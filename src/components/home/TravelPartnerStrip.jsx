import { Compass, Palmtree, Mountain, Waves, Landmark, Sparkles, MapPin } from 'lucide-react'

const partners = [
  { name: 'Kemenparekraf RI', icon: Landmark },
  { name: 'Wonderful Indonesia', icon: Sparkles },
  { name: 'Bali & Nusa Tenggara', icon: Palmtree },
  { name: 'Raja Ampat Papua', icon: Waves },
  { name: 'Bromo Tengger Semeru', icon: Mountain },
  { name: 'Yogyakarta Istimewa', icon: Compass },
  { name: 'Danau Toba Sumatera', icon: Waves },
  { name: 'Labuan Bajo Flores', icon: MapPin },
]

export default function TravelPartnerStrip() {
  return (
    <div className="w-full border-y border-line/60 bg-paper/50 py-5 backdrop-blur-sm overflow-hidden select-none">
      <div className="shell">
        <p className="text-center text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-muted mb-4">
          Terkoneksi dengan Destinasi &amp; Ekosistem Wisata Unggulan Indonesia
        </p>

        {/* Continuous Marquee Ticker */}
        <div className="relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_15%,black_85%,transparent)]">
          <div className="flex w-max items-center gap-8 sm:gap-14 animate-marquee pause-on-hover">
            {/* Repeat array twice for smooth infinite loop */}
            {[...partners, ...partners].map((item, index) => {
              const Icon = item.icon
              return (
                <div
                  key={`${item.name}-${index}`}
                  className="flex items-center gap-2.5 text-muted/80 hover:text-ocean transition-colors duration-200"
                >
                  <Icon className="h-4 w-4 shrink-0 text-ocean/70" />
                  <span className="font-sans text-xs sm:text-sm font-semibold tracking-wide whitespace-nowrap">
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
