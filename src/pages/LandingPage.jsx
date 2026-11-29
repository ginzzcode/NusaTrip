import { Suspense, lazy, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  FileDown,
  Map as MapIcon,
  MapPin,
  Mountain,
  Palmtree,
  Plane,
  Ship,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  Wallet,
  X,
} from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import { destinationById } from '../data/destinations'
import { useAuth } from '../features/auth/useAuth'
import { formatRupiah } from '../lib/format'
import { responsivePhoto } from '../lib/responsivePhoto'

const Monas3D = lazy(() => import('../components/home/Monas3D'))

const PROMPT_CHIPS = [
  {
    id: 'bali',
    label: 'Bali 4H3M · Rp 2,5jt',
    prompt: 'Liburan 4 hari 3 malam ke Bali dari Jakarta, budget Rp 2.500.000 untuk 2 orang suka pantai dan budaya',
    icon: Palmtree,
  },
  {
    id: 'bromo',
    label: 'Bromo & Malang 3H2M',
    prompt: 'Liburan 3 hari 2 malam ke Bromo dan Malang dari Surabaya untuk 2 orang suka gunung dan alam',
    icon: Mountain,
  },
  {
    id: 'bajo',
    label: 'Labuan Bajo Sailing',
    prompt: 'Sailing trip 4 hari ke Labuan Bajo dan Pulau Komodo dari Jakarta untuk 2 orang suka bahari',
    icon: Ship,
  },
  {
    id: 'bandung',
    label: 'Wisata Kuliner Bandung',
    prompt: 'Wisata kuliner 3 hari ke Bandung dari Jakarta untuk 2 orang budget 2 juta',
    icon: Utensils,
  },
]

const POPULAR_CITIES = [
  {
    id: 'prambanan',
    region: 'DI Yogyakarta',
    title: 'Yogyakarta',
    blurb: 'Candi, seni batik, dan kuliner legendaris.',
    fallbackPrice: 'Rp 850rb',
  },
  {
    id: 'labuan-bajo',
    region: 'NTT',
    title: 'Labuan Bajo',
    blurb: 'Pulau Padar, Komodo, dan Pink Beach.',
    fallbackPrice: 'Rp 4,85jt',
  },
  {
    id: 'bromo',
    region: 'Jawa Timur',
    title: 'Bromo & Malang',
    blurb: 'Sunrise Penanjakan dan lautan pasir.',
    fallbackPrice: 'Rp 1,25jt',
  },
  {
    id: 'wayag',
    region: 'Papua Barat Daya',
    title: 'Raja Ampat',
    blurb: 'Wayag, Piaynemo, dan snorkeling tropis.',
    fallbackPrice: 'Rp 11,5jt',
  },
]

export default function LandingPage() {
  const heroRef = useRef(null)
  const [prompt, setPrompt] = useState('')
  const navigate = useNavigate()
  const { user } = useAuth()

  const clearSavedPlanPrompt = () => {
    try {
      window.sessionStorage.removeItem('nusatrip:builder-session')
      window.sessionStorage.removeItem('nusatrip:onboarding-prefs')
    } catch {
      // Abaikan
    }
  }

  const goToPlanWithAuth = (targetPath, promptText = '') => {
    const trimmed = promptText.trim()
    if (!trimmed) clearSavedPlanPrompt()

    if (!user) {
      if (trimmed) {
        try {
          window.sessionStorage.setItem('nusatrip:initial-prompt', trimmed)
        } catch {
          // Abaikan
        }
      }
      navigate(`/login?returnTo=${encodeURIComponent(targetPath)}`)
    } else {
      navigate(targetPath, trimmed ? undefined : { state: { freshPlan: true } })
    }
  }

  const handlePromptSubmit = (event) => {
    event.preventDefault()
    const trimmed = prompt.trim()
    const target = trimmed ? `/rencana?prompt=${encodeURIComponent(trimmed)}` : '/rencana'
    goToPlanWithAuth(target, trimmed)
  }

  const handleChipClick = (chipPrompt) => {
    setPrompt(chipPrompt)
    goToPlanWithAuth(`/rencana?prompt=${encodeURIComponent(chipPrompt)}`, chipPrompt)
  }

  const tanahLot = destinationById['tanah-lot']
  const borobudur = destinationById['borobudur']
  const wayag = destinationById['wayag']
  const ubud = destinationById['ubud-sawah']

  return (
    <section className="page-view active" data-route="/" data-access="public" data-page-name="LandingPage">
      {/* HERO SECTION WITH EXTRA-LARGE POP-UP 3D MONAS */}
      <div className="hero-wrapper" id="heroSection" ref={heroRef} data-ai-component="HeroSection">
        <div className="hero-top-typo">
          <div className="hero-typo-left">
            <p className="hero-eyebrow">Rencanakan Bersama</p>
            <p className="display-word">NUSATRIP</p>
          </div>
          <div aria-hidden="true" />
          <div className="hero-typo-right">
            <p className="hero-eyebrow">
              <span>Jelajahi</span>
              <span className="hero-sparkle" aria-hidden="true">
                <Sparkles className="h-7 w-7" />
              </span>
            </p>
            <p className="display-word">NUSANTARA</p>
          </div>
        </div>

        <div className="hero-banner">
          <div className="hero-blobs" aria-hidden="true">
            <svg viewBox="0 0 1120 440" preserveAspectRatio="none">
              <path
                className="hero-blob hero-blob--left"
                d="M-110,140 C110,115 190,315 80,500 L-110,500 Z"
                fill="#677D56"
                opacity="0.54"
              />
              <path
                className="hero-blob hero-blob--center"
                d="M520,-60 C695,30 755,215 625,355 C495,485 420,215 520,-60 Z"
                fill="#3F4F33"
                opacity="0.52"
              />
              <path
                className="hero-blob hero-blob--right"
                d="M840,220 C975,145 1140,245 1220,500 L785,500 Z"
                fill="#677D56"
                opacity="0.54"
              />
            </svg>
          </div>

          {/* LEFT: Info about places in Indonesia */}
          <div className="hero-left-info" data-ai-component="HeroIndonesiaInfo">
            <div>
              <div className="hero-kicker">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Asisten Perjalanan AI Indonesia</span>
              </div>
              <h1>
                Pesona Alam &amp;<br />
                Budaya Nusantara
              </h1>
              <p>
                Dari pantai eksotis Bali, warisan candi Yogyakarta, hingga surga bawah laut Raja Ampat.
                Susun rute liburan otomatis sesuai gaya dan anggaranmu.
              </p>
              <button
                type="button"
                className="hero-cta-btn"
                onClick={() => goToPlanWithAuth('/onboarding')}
              >
                <span>Jelajahi Sekarang</span>
                <span className="arrow-circle" aria-hidden="true">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>

            <DepthCard variant="plain" className="social-proof-pill">
              <div className="avatar-stack">
                <img
                  className="avatar-img"
                  src={tanahLot?.photo}
                  {...responsivePhoto(tanahLot?.photo, '64px', 1)}
                  alt="Bali"
                />
                <img
                  className="avatar-img"
                  src={borobudur?.photo}
                  {...responsivePhoto(borobudur?.photo, '64px', 1)}
                  alt="Borobudur"
                />
                <img
                  className="avatar-img"
                  src={wayag?.photo}
                  {...responsivePhoto(wayag?.photo, '64px', 1)}
                  alt="Raja Ampat"
                />
              </div>
              <div className="text-[11.5px] leading-[1.3]">
                <strong>38 Provinsi &amp; 500+ Destinasi</strong>
                <br />
                <span className="opacity-85">Dipercaya 20K+ Traveler</span>
              </div>
            </DepthCard>
          </div>

          {/* CENTER: EXTRA-LARGE PURE-CODE 3D POP-UP MONAS */}
          <Suspense
            fallback={
              <div className="hero-monas-slot" aria-hidden="true">
                <div className="monas-3d-stage">
                  <div className="monas-back-glow" />
                </div>
              </div>
            }
          >
            <Monas3D heroRef={heroRef} />
          </Suspense>

          {/* RIGHT: 3 Features + Recommended City Card */}
          <div className="hero-right-col">
            <div className="hero-mini-features">
              <div className="mini-feat-item">
                <div className="mini-feat-icon" aria-hidden="true">
                  <Bot className="h-[17px] w-[17px]" />
                </div>
                <span>
                  Itinerary
                  <br />
                  Otomatis
                </span>
              </div>
              <div className="mini-feat-item">
                <div className="mini-feat-icon" aria-hidden="true">
                  <Wallet className="h-[17px] w-[17px]" />
                </div>
                <span>
                  Estimasi
                  <br />
                  Budget
                </span>
              </div>
              <div className="mini-feat-item">
                <div className="mini-feat-icon" aria-hidden="true">
                  <MapPin className="h-[17px] w-[17px]" />
                </div>
                <span>
                  Rute Peta
                  <br />
                  Terpadu
                </span>
              </div>
            </div>

            <div className="featured-city-wrap" data-ai-component="RecommendedCityCard">
              <div className="featured-city-label">Kota Rekomendasi</div>
              <DepthCard variant="plain" as="article" className="featured-city-card">
                <div className="city-photo-box">
                  <img
                    src={ubud?.photo || tanahLot?.photo}
                    {...responsivePhoto(ubud?.photo || tanahLot?.photo, '240px')}
                    alt="Ubud dan Tanah Lot, Bali"
                  />
                </div>
                <div className="city-card-title">Ubud &amp; Tanah Lot, Bali</div>
                <div className="city-card-sub">Alam, Pantai &amp; Budaya · 4H3M</div>
                <button
                  type="button"
                  className="city-price-pill"
                  onClick={() =>
                    goToPlanWithAuth(
                      '/rekomendasi?asal=Jakarta&anggaran=1850000&hari=4&orang=2&transport=pesawat&minat=budaya,pantai&destinasi=ubud-sawah',
                    )
                  }
                >
                  <Plane aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Mulai Rp 1.850.000</span>
                </button>
              </DepthCard>
            </div>
          </div>
        </div>
      </div>

      {/* AI PROMPT INPUT BAR */}
      <DepthCard variant="plain" reveal="soft" className="ai-prompt-box" data-ai-component="LandingAIPrompt">
        <form onSubmit={handlePromptSubmit}>
          <label
            htmlFor="landing-ai-prompt"
            className="mb-2.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-ebony"
          >
            <Sparkles aria-hidden="true" className="h-[15px] w-[15px]" />
            <span>Tanya Asisten AI NusaTrip — Tulis rencana liburan impianmu:</span>
          </label>
          <div className="ai-prompt-row">
            <div className="relative flex-1">
              <input
                id="landing-ai-prompt"
                name="prompt"
                className="input pr-10"
                type="text"
                maxLength={2000}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.nativeEvent.isComposing) {
                    e.preventDefault()
                  }
                }}
                placeholder="Contoh: Liburan 4 hari ke Yogyakarta dari Bandung, budget 3 juta untuk 2 orang suka kuliner & sejarah..."
              />
              {prompt ? (
                <button
                  type="button"
                  onClick={() => setPrompt('')}
                  aria-label="Bersihkan input"
                  className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-coffee hover:bg-old-lace hover:text-cafe-noir"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              ) : null}
            </div>
            <button type="submit" className="btn btn-dark whitespace-nowrap">
              <span>{user ? 'Buat Rencana' : 'Buat Rencana'}</span>
              <ArrowRight aria-hidden="true" className="h-[15px] w-[15px]" />
            </button>
          </div>
        </form>

        <div className="ai-prompt-chips">
          {PROMPT_CHIPS.map((chip) => {
            const Icon = chip.icon
            return (
              <button
                key={chip.id}
                type="button"
                className="chip"
                onClick={() => handleChipClick(chip.prompt)}
              >
                <Icon aria-hidden="true" className="h-[13px] w-[13px]" />
                <span>{chip.label}</span>
              </button>
            )
          })}
        </div>
      </DepthCard>

      {/* LAYANAN PINTAR */}
      <div className="section-header" data-scroll-reveal="soft">
        <div>
          <span className="badge">Layanan Pintar</span>
          <h2 className="section-title mt-2">
            Semua Kebutuhan Perjalanan dalam <span>Satu Platform</span>
          </h2>
        </div>
      </div>

      <div className="mb-7 grid-3 sm:mb-[42px]">
        <DepthCard as="article" reveal className="flex items-start gap-3.5 sm:block">
          <div className="badge shrink-0 p-2.5 sm:mb-3">
            <SlidersHorizontal aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="mb-1 text-[15.5px] font-semibold text-cafe-noir sm:mb-1.5 sm:text-[16px]">Onboarding Adaptif AI</h3>
            <p className="muted">
              AI menyesuaikan pertanyaan berdasarkan gaya liburan, durasi, peserta, dan anggaranmu.
            </p>
          </div>
        </DepthCard>

        <DepthCard as="article" reveal className="flex items-start gap-3.5 sm:block">
          <div className="badge shrink-0 p-2.5 sm:mb-3">
            <MapIcon aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="mb-1 text-[15.5px] font-semibold text-cafe-noir sm:mb-1.5 sm:text-[16px]">Itinerary &amp; Peta Rute</h3>
            <p className="muted">
              Timeline aktivitas harian lengkap dengan estimasi biaya, penginapan, dan petunjuk jalan.
            </p>
          </div>
        </DepthCard>

        <DepthCard as="article" reveal className="flex items-start gap-3.5 sm:block">
          <div className="badge shrink-0 p-2.5 sm:mb-3">
            <FileDown aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="mb-1 text-[15.5px] font-semibold text-cafe-noir sm:mb-1.5 sm:text-[16px]">Edit via AI &amp; Ekspor PDF</h3>
            <p className="muted">
              Ubah jadwal kapan saja lewat asisten AI lalu simpan atau unduh sebagai dokumen PDF.
            </p>
          </div>
        </DepthCard>
      </div>

      {/* DESTINASI POPULER */}
      <div className="section-header" data-scroll-reveal="soft">
        <div>
          <span className="badge">Destinasi Populer</span>
          <h2 className="section-title mt-2">
            Inspirasi Kota <span>Terfavorit</span>
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => navigate('/jelajah')}
        >
          Lihat Semua Destinasi →
        </button>
      </div>

      <div className="grid-4" data-ai-component="PopularDestinationsCarousel">
        {POPULAR_CITIES.map((city) => {
          const item = destinationById[city.id]
          const priceLabel = item ? formatRupiah(item.budgetFrom, { compact: true }) : city.fallbackPrice
          return (
            <DepthCard key={city.id} as="article" reveal className="flex items-center gap-3.5 sm:block">
              <div className="dest-photo !mb-0 h-24 w-24 shrink-0 sm:!mb-3.5 sm:h-[158px] sm:w-full">
                <img
                  src={item?.photo}
                  {...responsivePhoto(item?.photo, '(min-width: 980px) 260px, 40vw')}
                  alt={item?.alt || city.title}
                  loading="lazy"
                />
                <span className="badge hidden sm:inline-flex">{city.region}</span>
              </div>
              <div className="min-w-0 flex-1">
                <span className="mb-0.5 block text-[10.5px] font-semibold uppercase tracking-wide text-ebony sm:hidden">
                  {city.region}
                </span>
                <h3 className="text-[15.5px] font-bold text-cafe-noir sm:text-[16px]">{city.title}</h3>
                <p className="muted my-0.5 mb-2 text-[12.5px] sm:my-1 sm:mb-3 sm:text-[13.5px]">{city.blurb}</p>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[14px] text-cafe-noir sm:text-[15px]">{priceLabel}</strong>
                  <button
                    type="button"
                    className="btn btn-ebony btn-sm"
                    onClick={() => goToPlanWithAuth(`/rencana?destinasi=${city.id}`)}
                  >
                    Pilih
                  </button>
                </div>
              </div>
            </DepthCard>
          )
        })}
      </div>
    </section>
  )
}
