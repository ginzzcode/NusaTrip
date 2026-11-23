import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Star, ArrowUpRight, Sparkles, TrendingUp, Compass, Calendar, Wallet, CheckCircle2, ShieldCheck } from 'lucide-react'
import { destinationById } from '../../data/destinations'

export default function Hero3dPerspectiveShowcase() {
  const [activeHover, setActiveHover] = useState(null)
  const ubud = destinationById['ubud-sawah']
  const bajo = destinationById['labuan-bajo']

  return (
    <div className="relative w-full pt-4 pb-8 overflow-hidden select-none">
      {/* Subtle Ambient Glow Behind 3D Arc */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[340px] w-[880px] rounded-full bg-gradient-to-r from-ocean/10 via-action/15 to-sky/10 blur-[90px] -z-10" />

      {/* 3D Perspective Curved Container */}
      <div className="perspective-container max-w-7xl mx-auto px-4 sm:px-6">
        <div className="preserve-3d flex items-center justify-center gap-3 sm:gap-4 md:gap-5 py-8 min-h-[360px] overflow-x-auto no-scrollbar scroll-smooth">
          
          {/* Card 1: Far Left (Rotated inward 3D) */}
          <div
            onMouseEnter={() => setActiveHover(0)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-1 shrink-0 w-[170px] sm:w-[190px] h-[260px] rounded-panel p-4 flex flex-col justify-between transition-all duration-300 cursor-pointer ${
              activeHover === 0 ? 'scale-105 z-30' : 'opacity-90'
            }`}
            style={{
              transform: activeHover === 0
                ? 'rotateY(0deg) translateZ(40px) scale(1.05)'
                : 'rotateY(26deg) translateZ(-35px) rotateZ(-1.5deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-bold uppercase tracking-wider text-ocean">AI Intelligence</span>
                <TrendingUp className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-2 text-xs font-bold text-navy leading-snug">Intelligence in Every Route</p>
              
              {/* Mini Sparkline Bars Graphic */}
              <div className="mt-4 flex items-end gap-1.5 h-14 bg-ice/60 rounded-btn p-2 border border-line/60">
                <div className="w-1/5 bg-ocean/40 rounded-t h-[40%]" />
                <div className="w-1/5 bg-ocean/60 rounded-t h-[65%]" />
                <div className="w-1/5 bg-ocean/80 rounded-t h-[50%]" />
                <div className="w-1/5 bg-action rounded-t h-[90%]" />
                <div className="w-1/5 bg-ocean rounded-t h-[100%]" />
              </div>
            </div>

            <div className="pt-2 border-t border-line/60">
              <p className="text-[0.68rem] text-muted">Akurasi Linimasa</p>
              <p className="text-sm font-extrabold text-navy">98.4% Optimal</p>
            </div>
          </div>

          {/* Card 2: Mid Left (Budget Breakdown) */}
          <div
            onMouseEnter={() => setActiveHover(1)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-2 shrink-0 w-[180px] sm:w-[200px] h-[270px] rounded-panel p-4 flex flex-col justify-between transition-all duration-300 cursor-pointer ${
              activeHover === 1 ? 'scale-105 z-30' : 'opacity-95'
            }`}
            style={{
              transform: activeHover === 1
                ? 'rotateY(0deg) translateZ(40px) scale(1.05)'
                : 'rotateY(16deg) translateZ(-15px) rotateZ(-0.8deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-bold uppercase tracking-wider text-muted">Estimasi Biaya</span>
                <Wallet className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-1 font-display text-lg text-navy">Rp 4.850.000</p>
              <p className="text-[0.68rem] text-muted">per orang · 4 Hari</p>

              {/* Cost breakdown bars */}
              <div className="mt-3.5 space-y-2">
                <div>
                  <div className="flex justify-between text-[0.65rem] text-body mb-0.5">
                    <span>Tiket & Feri</span>
                    <span className="text-navy font-semibold">Rp 1,7 Jt</span>
                  </div>
                  <div className="h-1.5 w-full bg-ice rounded-full overflow-hidden">
                    <div className="h-full bg-ocean rounded-full w-[70%]" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[0.65rem] text-body mb-0.5">
                    <span>Akomodasi</span>
                    <span className="text-navy font-semibold">Rp 2,1 Jt</span>
                  </div>
                  <div className="h-1.5 w-full bg-ice rounded-full overflow-hidden">
                    <div className="h-full bg-action rounded-full w-[85%]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 text-[0.65rem] font-medium text-emerald-400">
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span>Transparan tanpa biaya tersembunyi</span>
            </div>
          </div>

          {/* Card 3: Left-Center (Traveler Story & Portrait) */}
          <div
            onMouseEnter={() => setActiveHover(2)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-3 shrink-0 w-[180px] sm:w-[205px] h-[285px] rounded-panel p-3.5 flex flex-col justify-between transition-all duration-300 cursor-pointer overflow-hidden ${
              activeHover === 2 ? 'scale-105 z-30' : ''
            }`}
            style={{
              transform: activeHover === 2
                ? 'rotateY(0deg) translateZ(50px) scale(1.05)'
                : 'rotateY(8deg) translateZ(5px) rotateZ(-0.3deg)',
            }}
          >
            <div className="relative h-28 w-full rounded-btn overflow-hidden border border-line/60">
              <img
                src={bajo?.photo || 'https://images.unsplash.com/photo-1612421702125-efdb61f50f4b?auto=format&fit=crop&w=400&q=70'}
                alt="Traveler di Labuan Bajo"
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <span className="absolute top-2 left-2 rounded-pill bg-paper/80 backdrop-blur-md px-2 py-0.5 text-[0.6rem] font-bold text-ocean border border-ocean/30">
                Flores Trip
              </span>
            </div>

            <div className="py-1">
              <div className="flex items-center gap-1.5">
                <div className="h-6 w-6 rounded-full bg-ocean/20 flex items-center justify-center text-[0.7rem] font-bold text-ocean">
                  RS
                </div>
                <div>
                  <p className="text-xs font-bold text-navy leading-none">Rania Saraswati</p>
                  <p className="text-[0.65rem] text-muted">Solo Explorer · Jakarta</p>
                </div>
              </div>
              <p className="mt-2 text-[0.7rem] text-body italic line-clamp-2 leading-relaxed">
                "Rute kapal pinisi dan spot snorkeling Manta-nya pas banget waktu kunjungannya."
              </p>
            </div>

            <div className="flex items-center justify-between pt-1.5 border-t border-line/60 text-[0.68rem] text-ocean font-semibold">
              <span>Rating Linimasa</span>
              <span>★ 5.0 / 5.0</span>
            </div>
          </div>

          {/* Card 4: CENTER HERO (Main Highlight Card with slight scale & glow) */}
          <div
            onMouseEnter={() => setActiveHover(3)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-1 shrink-0 w-[220px] sm:w-[240px] h-[310px] rounded-panel p-4 flex flex-col justify-between transition-all duration-300 cursor-pointer border-2 border-ocean/50 shadow-lift relative ${
              activeHover === 3 ? 'scale-110 z-40 border-ocean shadow-2xl' : 'z-20'
            }`}
            style={{
              transform: activeHover === 3
                ? 'rotateY(0deg) translateZ(70px) scale(1.08)'
                : 'rotateY(0deg) translateZ(25px) scale(1.04)',
            }}
          >
            {/* Top Badge */}
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-pill bg-action/20 border border-action/40 px-2.5 py-0.5 text-[0.68rem] font-bold text-action">
                <Sparkles className="h-3 w-3" />
                AI Curated Top Pick
              </span>
              <span className="text-[0.7rem] font-bold text-ocean flex items-center gap-0.5">
                <Star className="h-3 w-3 fill-ocean text-ocean" /> 4.9
              </span>
            </div>

            {/* Destination Photo */}
            <div className="relative h-28 w-full rounded-btn overflow-hidden my-2 border border-line">
              <img
                src={ubud?.photo || 'https://images.unsplash.com/photo-1589631857180-20d1473a1604?auto=format&fit=crop&w=400&q=70'}
                alt="Ubud Bali"
                className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute bottom-2 left-2.5">
                <p className="text-xs font-bold text-white drop-shadow">Bali · Gianyar</p>
              </div>
            </div>

            <div>
              <h3 className="font-display text-base text-navy font-semibold leading-tight">
                Ubud & Terasering Sawah
              </h3>
              <p className="mt-1 text-[0.72rem] text-body line-clamp-2 leading-relaxed">
                Sawah bertingkat Tegallalang, pura tirta empul, dan seni pahat kayu otentik.
              </p>
            </div>

            {/* CTA inside center card */}
            <Link
              to="/rencana?destinasi=ubud-sawah"
              className="pressable mt-2 inline-flex items-center justify-center gap-1.5 w-full rounded-btn bg-action px-3 py-2 text-xs font-bold text-canvas hover:bg-action-hover transition-colors"
            >
              <span>Susun Rute Ini</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Card 5: Right-Center (Daily Timeline Preview) */}
          <div
            onMouseEnter={() => setActiveHover(4)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-2 shrink-0 w-[180px] sm:w-[205px] h-[285px] rounded-panel p-4 flex flex-col justify-between transition-all duration-300 cursor-pointer ${
              activeHover === 4 ? 'scale-105 z-30' : ''
            }`}
            style={{
              transform: activeHover === 4
                ? 'rotateY(0deg) translateZ(50px) scale(1.05)'
                : 'rotateY(-8deg) translateZ(5px) rotateZ(0.3deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-bold uppercase tracking-wider text-ocean">Linimasa Harian</span>
                <Calendar className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-1 text-xs font-bold text-navy">Ritme Santai & Berjarak</p>

              {/* Timeline stops preview */}
              <div className="mt-3 space-y-2.5">
                <div className="flex gap-2 text-[0.68rem]">
                  <span className="text-ocean font-mono font-semibold shrink-0">08:30</span>
                  <span className="text-body line-clamp-1">Trekking Terasering Pagi</span>
                </div>
                <div className="flex gap-2 text-[0.68rem]">
                  <span className="text-ocean font-mono font-semibold shrink-0">12:00</span>
                  <span className="text-body line-clamp-1">Kuliner Bebek Betutu</span>
                </div>
                <div className="flex gap-2 text-[0.68rem]">
                  <span className="text-ocean font-mono font-semibold shrink-0">15:30</span>
                  <span className="text-body line-clamp-1">Pura Tirta Empul & Melukat</span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-line/60 flex items-center justify-between text-[0.68rem]">
              <span className="text-muted">Total Kegiatan</span>
              <span className="font-semibold text-navy">6 Destinasi · 3 Hari</span>
            </div>
          </div>

          {/* Card 6: Mid Right (Data Training / Metrics) */}
          <div
            onMouseEnter={() => setActiveHover(5)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-3 shrink-0 w-[180px] sm:w-[200px] h-[270px] rounded-panel p-4 flex flex-col justify-between transition-all duration-300 cursor-pointer ${
              activeHover === 5 ? 'scale-105 z-30' : 'opacity-95'
            }`}
            style={{
              transform: activeHover === 5
                ? 'rotateY(0deg) translateZ(40px) scale(1.05)'
                : 'rotateY(-16deg) translateZ(-15px) rotateZ(0.8deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-bold uppercase tracking-wider text-muted">Kecerdasan AI</span>
                <Sparkles className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-2 text-xs font-bold text-navy leading-snug">Data-driven Travel Engine</p>
              
              <div className="mt-4 rounded-btn bg-ice/70 p-3 border border-line/60">
                <p className="text-[0.65rem] text-muted uppercase tracking-wider">Kalkulasi Bulanan</p>
                <p className="font-display text-2xl text-ocean font-bold mt-0.5">520k+</p>
                <p className="text-[0.65rem] text-body mt-1 leading-tight">Titik rute antarpulau & estimasi tarif teruji.</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[0.68rem] text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-ocean shrink-0" />
              <span>Dukungan 38 Provinsi</span>
            </div>
          </div>

          {/* Card 7: Far Right (Mobile Pass Card) */}
          <div
            onMouseEnter={() => setActiveHover(6)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-1 shrink-0 w-[170px] sm:w-[190px] h-[260px] rounded-panel p-4 flex flex-col justify-between transition-all duration-300 cursor-pointer ${
              activeHover === 6 ? 'scale-105 z-30' : 'opacity-90'
            }`}
            style={{
              transform: activeHover === 6
                ? 'rotateY(0deg) translateZ(40px) scale(1.05)'
                : 'rotateY(-26deg) translateZ(-35px) rotateZ(1.5deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-bold uppercase tracking-wider text-ocean">Travel Pass</span>
                <Compass className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-1 text-xs font-bold text-navy">Digital Boarding Pass</p>

              <div className="mt-3 rounded-btn border border-dashed border-ocean/40 bg-ice/50 p-2.5 text-center">
                <p className="text-[0.6rem] text-muted">KODE ITINERARY</p>
                <p className="font-mono text-xs font-bold text-ocean">#NUSA-2026</p>
                <div className="mt-2 flex items-center justify-between text-[0.65rem] text-body font-semibold px-1">
                  <span>JKT</span>
                  <span>✈</span>
                  <span>DPS</span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-line/60">
              <span className="inline-block rounded-pill bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[0.65rem] font-bold text-emerald-400">
                ● Rencana Siap
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* Social Proof Line (from reference: Rated 4.9/5 by 4,900+ clients ⭐⭐⭐⭐⭐) */}
      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5 text-xs text-body">
        <div className="flex -space-x-1.5 overflow-hidden">
          <div className="inline-block h-6 w-6 rounded-full bg-ocean/20 border-2 border-paper flex items-center justify-center text-[0.65rem] font-bold text-ocean">
            AD
          </div>
          <div className="inline-block h-6 w-6 rounded-full bg-action/20 border-2 border-paper flex items-center justify-center text-[0.65rem] font-bold text-action">
            RS
          </div>
          <div className="inline-block h-6 w-6 rounded-full bg-sky/20 border-2 border-paper flex items-center justify-center text-[0.65rem] font-bold text-sky">
            MF
          </div>
          <div className="inline-block h-6 w-6 rounded-full bg-paper border-2 border-paper flex items-center justify-center text-[0.65rem] font-bold text-navy">
            +4k
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-medium">
          <span className="text-navy font-semibold">Rated 4.9/5</span>
          <span className="text-muted">oleh 4.900+ wisatawan nusantara</span>
          <div className="flex items-center text-ocean">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="h-3 w-3 fill-ocean" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
