import { Link } from 'react-router-dom'
import { Compass, Sparkles, ArrowRight, ShieldCheck, CheckCircle2, Globe, Lightbulb } from 'lucide-react'
import { destinationById } from '../../data/destinations'

export default function HomeBentoAboutSection() {
  const wayag = destinationById['wayag']

  return (
    <section className="py-20 sm:py-28 border-t border-line/60 relative overflow-hidden" aria-labelledby="about-bento-title">
      {/* Background subtle radial ambient glow */}
      <div className="pointer-events-none absolute left-1/3 top-1/2 -translate-y-1/2 h-[500px] w-[600px] rounded-full bg-ocean/5 blur-[120px] -z-10" />

      <div className="shell">
        {/* Section Header with Eyebrow & Inline Badges Headline */}
        <div className="text-center max-w-4xl mx-auto">
          <p className="eyebrow flex items-center justify-center gap-1.5 text-xs text-ocean font-bold uppercase tracking-[0.14em]">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-ocean" />
            TENTANG NUSATRIP
          </p>

          <h2
            id="about-bento-title"
            className="mt-4 font-display text-[2rem] sm:text-[2.85rem] lg:text-[3.25rem] leading-[1.14] tracking-[-0.03em] text-ivory"
          >
            Partner perjalanan cerdas berdedikasi membangun linimasa{' '}
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-ocean/50 bg-ice/90 px-3 py-1 text-[0.72em] font-sans font-bold text-ocean align-middle shadow-sm hover:border-ocean transition-colors">
              <Globe className="h-4 w-4 text-ocean shrink-0" />
              <span>lebih cerdas</span>
            </span>{' '}
            dan{' '}
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-action/50 bg-action/15 px-3 py-1 text-[0.72em] font-sans font-bold text-action align-middle shadow-sm hover:border-action transition-colors">
              <Lightbulb className="h-4 w-4 text-action shrink-0" />
              <span>lebih adaptif</span>
            </span>
          </h2>
          <p className="mt-5 text-sm sm:text-base text-body max-w-2xl mx-auto leading-relaxed">
            Kami menggabungkan data perjalanan komprehensif kepulauan Indonesia dengan kecerdasan buatan untuk mengubah ide liburan menjadi rencana nyata yang efisien dan transparan.
          </p>
        </div>

        {/* Bento Grid Layout (Directly mirroring the reference layout) */}
        <div className="mt-14 grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-12 items-stretch">
          
          {/* Card 1: Large Featured Visual Card (5 Cols on LG) */}
          <div className="lg:col-span-4 rounded-panel overflow-hidden border border-line bg-paper shadow-panel relative group min-h-[380px] lg:min-h-[440px] flex flex-col justify-between p-6">
            {/* Background Image with Overlay */}
            <div className="absolute inset-0 -z-10 overflow-hidden">
              <img
                src={wayag?.photo || 'https://images.unsplash.com/photo-1576078137358-d330f3642834?auto=format&fit=crop&w=800&q=70'}
                alt="Kepulauan Raja Ampat"
                className="h-full w-full object-cover transition-transform duration-700 ease-natural group-hover:scale-105"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal via-charcoal/50 to-charcoal/20" />
            </div>

            {/* Top Bar Badge */}
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-pill bg-paper/85 backdrop-blur-md border border-line/80 px-3 py-1 text-xs font-bold text-ivory">
                <Compass className="h-3.5 w-3.5 text-ocean" />
                NUSA EXPLORER
              </span>
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>

            {/* Bottom Floating Glass Card with 120+ Stat */}
            <div className="rounded-card border border-ocean/30 bg-paper/90 backdrop-blur-md p-5 shadow-lift">
              <p className="font-display text-4xl sm:text-5xl font-extrabold text-navy tracking-tight">120+</p>
              <p className="mt-2 text-xs sm:text-sm text-body leading-relaxed">
                Destinasi wisata terkurasi di 38 provinsi di seluruh Nusantara, lengkap dengan estimasi musim dan aksesibilitas.
              </p>
              <Link
                to="/jelajah"
                className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-bold text-ocean hover:text-action transition-colors"
              >
                <span>Jelajahi seluruh destinasi</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Commitment & Testimonial Card (4 Cols on LG) */}
          <div className="lg:col-span-4 rounded-panel border border-line bg-paper/90 p-6 sm:p-7 flex flex-col justify-between shadow-soft hover:border-ocean/40 transition-colors">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  Komitmen Transparansi
                </p>
                <ShieldCheck className="h-4 w-4 text-ocean" />
              </div>
              
              <p className="mt-3 font-display text-4xl sm:text-5xl font-extrabold text-navy tracking-tight">
                100%
              </p>
              <p className="mt-1 text-xs text-muted">
                Tanpa estimasi fiktif atau biaya siluman.
              </p>

              {/* Overlapping Traveler Avatars Row */}
              <div className="mt-6 flex items-center gap-3">
                <div className="flex -space-x-2 overflow-hidden">
                  <div className="inline-block h-9 w-9 rounded-full bg-ocean/25 border-2 border-paper flex items-center justify-center text-xs font-bold text-ocean">
                    ND
                  </div>
                  <div className="inline-block h-9 w-9 rounded-full bg-action/25 border-2 border-paper flex items-center justify-center text-xs font-bold text-action">
                    BK
                  </div>
                  <div className="inline-block h-9 w-9 rounded-full bg-sky/25 border-2 border-paper flex items-center justify-center text-xs font-bold text-sky">
                    TS
                  </div>
                  <div className="inline-block h-9 w-9 rounded-full bg-paper border-2 border-line flex items-center justify-center text-xs font-bold text-navy">
                    +4k
                  </div>
                </div>
                <div className="text-[0.7rem] text-body">
                  <p className="font-semibold text-navy">Wisatawan Nyata</p>
                  <p className="text-muted">Dari Sabang sampai Merauke</p>
                </div>
              </div>

              {/* Traveler Testimonial Quote */}
              <blockquote className="mt-5 rounded-btn bg-ice/60 border border-line/60 p-4 text-xs sm:text-[0.82rem] leading-relaxed text-body italic">
                "Strategi penyusunan linimasa NusaTrip AI benar-benar mengubah cara kami berlibur di Flores. Efisien, cerdas, dan tanpa tebak-tebakan biaya."
              </blockquote>
            </div>

            <div className="pt-4 border-t border-line/60 flex items-center justify-between text-xs text-muted">
              <span>Nadia &amp; Keluarga</span>
              <span className="text-ocean font-semibold">Wisatawan Jakarta</span>
            </div>
          </div>

          {/* Column 3: Split Stack (4 Cols on LG) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            
            {/* Card 3 (Top): Amber Accent Card (Data Points 520k+) */}
            <div className="rounded-panel bg-gradient-to-br from-ocean via-action to-amber-500 p-6 sm:p-7 text-canvas shadow-soft flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-canvas/80">
                    Data Points
                  </span>
                  <Sparkles className="h-4 w-4 text-canvas" />
                </div>
                <p className="mt-3 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-canvas">
                  520k+
                </p>
                <p className="mt-2 text-xs sm:text-[0.82rem] font-medium leading-relaxed text-canvas/90">
                  Kombinasi rute antarpulau, jadwal kapal feri, dan estimasi biaya dihitung per bulan untuk linimasa optimal.
                </p>
              </div>

              <div className="pt-3 border-t border-canvas/20 flex items-center gap-1.5 text-xs font-bold text-canvas">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Diperbarui berkala dengan data katalog</span>
              </div>
            </div>

            {/* Card 4 (Bottom): Sleek Dark Card (38 Provinsi) */}
            <div className="rounded-panel border border-line bg-paper p-6 sm:p-7 shadow-soft flex-1 flex flex-col justify-between hover:border-ocean/40 transition-colors">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Cakupan Wilayah
                </span>
                <div className="mt-3 flex items-baseline gap-2">
                  <p className="font-display text-3xl sm:text-4xl font-extrabold text-navy">
                    38 Provinsi
                  </p>
                  <span className="text-xs text-ocean font-bold">17.000+ Pulau</span>
                </div>
                <p className="mt-1 text-xs text-body leading-relaxed">
                  Mendukung rute darat, laut, hingga udara dari kota keberangkatan utama di Indonesia.
                </p>
              </div>

              <div className="pt-3 border-t border-line/60 flex items-center justify-between text-xs">
                <span className="text-muted">Sabang hingga Merauke</span>
                <Link to="/jelajah" className="text-ocean font-semibold hover:underline">
                  Lihat Peta →
                </Link>
              </div>
            </div>

          </div>

        </div>
      </div>
    </section>
  )
}
