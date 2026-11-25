import { Link } from 'react-router-dom'
import { ArrowUpRight, Compass, Sparkles } from 'lucide-react'
import AmbientMarqueeCarousel from '../components/home/AmbientMarqueeCarousel'
import UnifiedAiChatInput from '../components/home/UnifiedAiChatInput'
import Hero3dPerspectiveShowcase from '../components/home/Hero3dPerspectiveShowcase'
import TravelPartnerStrip from '../components/home/TravelPartnerStrip'
import HomeBentoAboutSection from '../components/home/HomeBentoAboutSection'

export default function LandingPage() {
  return (
    <div className="landing-page relative overflow-x-clip">
      {/* 1. HERO SECTION */}
      <section aria-labelledby="hero-title" className="relative pt-10 sm:pt-14 lg:pt-18 pb-6">
        
        {/* Atmospheric Ambient Radial Backgrounds */}
        <div className="amber-radial-1 opacity-70 animate-glow-subtle" aria-hidden="true" />
        <div className="amber-radial-2 opacity-50" aria-hidden="true" />
        <div className="amber-radial-3 opacity-40" aria-hidden="true" />

        <div className="shell landing-entrance text-center relative z-10" style={{ '--entrance-delay': '50ms' }}>
          
          {/* Top Pill Eyebrow (from reference) */}
          <div className="inline-flex items-center gap-2 rounded-pill border border-ocean/40 bg-ice/80 px-3.5 py-1.5 text-xs font-semibold text-ocean backdrop-blur-md mb-5 shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-ocean" />
            <span>Asisten AI Perencana Liburan Nusantara #1</span>
          </div>

          {/* Main Headline */}
          <h1
            id="hero-title"
            className="hero-title mx-auto max-w-4xl font-display text-[clamp(2.5rem,5.5vw,5rem)] leading-[1.08] tracking-[-0.035em] text-ivory"
          >
            Ke mana perjalananmu<br className="hidden sm:block" />{' '}
            <span className="text-ocean italic">selanjutnya bersama AI?</span>
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-5 max-w-xl text-[0.95rem] leading-relaxed text-body sm:text-base">
            Ceritakan liburan impianmu dalam bahasa sehari-hari. Asisten AI kami akan menyusun rute teroptimal, estimasi biaya transparan, dan linimasa harian antarpulau di Indonesia.
          </p>

          {/* Fast CTA Action Buttons (from reference: VIEW DEMO & GET STARTED) */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/rencana"
              state={{ freshPlan: true }}
              className="pressable inline-flex min-h-[46px] items-center gap-2 rounded-btn bg-action px-6 py-2.5 text-sm font-bold text-canvas hover:bg-action-hover transition-all duration-200 shadow-soft"
            >
              <span>Mulai Susun Rencana</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>

            <Link
              to="/jelajah"
              className="pressable inline-flex min-h-[46px] items-center gap-2 rounded-btn border border-line bg-paper/80 backdrop-blur-md px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-ice hover:border-ocean/40 transition-all duration-200"
            >
              <Compass className="h-4 w-4 text-ocean" />
              <span>Jelajahi Katalog</span>
            </Link>
          </div>
        </div>

        {/* AI Unified Chat Input Bar */}
        <div className="shell landing-entrance relative z-20 mt-8 sm:mt-10" style={{ '--entrance-delay': '160ms' }}>
          <UnifiedAiChatInput />
        </div>

        {/* 3D Curved Perspective Carousel Arc (Directly from reference) */}
        <div className="landing-entrance relative z-10 mt-6 sm:mt-8" style={{ '--entrance-delay': '240ms' }}>
          <Hero3dPerspectiveShowcase />
        </div>
      </section>

      {/* 2. PARTNERS & REGIONS TICKER STRIP (Logoipsum strip in reference) */}
      <TravelPartnerStrip />

      {/* 3. ABOUT US & BENTO GRID SECTION (Bottom half of reference) */}
      <HomeBentoAboutSection />

      {/* 4. DESTINATION REEL / MARQUEE CAROUSEL */}
      <section className="py-12 border-t border-line/50 bg-paper/30" aria-label="Destinasi Populer Nusantara">
        <div className="shell mb-6 text-center">
          <p className="eyebrow">Destinasi Unggulan</p>
          <h3 className="mt-2 font-display text-2xl sm:text-3xl font-normal text-navy">
            Jelajahi Pulau &amp; Keajaiban Nusantara
          </h3>
        </div>
        <div className="landing-entrance pb-7 sm:pb-10" style={{ '--entrance-delay': '300ms' }}>
          <AmbientMarqueeCarousel />
        </div>
      </section>
    </div>
  )
}
