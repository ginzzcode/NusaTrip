import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Calendar, Compass, MapPin, Star, Wallet } from 'lucide-react'
import { destinationById } from '../../data/destinations'

export default function Hero3dPerspectiveShowcase() {
  const [activeHover, setActiveHover] = useState(null)
  const ubud = destinationById['ubud-sawah']
  const bajo = destinationById['labuan-bajo']
  const bromo = destinationById['bromo']

  return (
    <div className="relative w-full select-none overflow-hidden pb-6 pt-3">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 perspective-container">
        <div className="no-scrollbar preserve-3d flex min-h-[340px] items-center justify-center gap-3 overflow-x-auto scroll-smooth py-6 sm:gap-4 md:gap-5">
          {/* Card 1: Far Left — Pilihan Moda */}
          <div
            onMouseEnter={() => setActiveHover(0)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-1 flex h-[250px] w-[172px] shrink-0 flex-col justify-between rounded-panel p-4 sm:w-[192px] ${
              activeHover === 0 ? 'z-30' : 'opacity-90'
            }`}
            style={{
              transform:
                activeHover === 0
                  ? 'rotateY(0deg) translateZ(36px) scale(1.04)'
                  : 'rotateY(22deg) translateZ(-30px) rotateZ(-1deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-ocean">
                  Rute Multi-Moda
                </span>
                <Compass aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-2 text-xs font-semibold leading-snug text-navy">
                Darat, Kereta, Laut &amp; Pesawat
              </p>

              <div className="mt-4 space-y-2 rounded-btn border border-line/70 bg-ice/60 p-2.5 text-[0.68rem] text-body">
                <div className="flex justify-between">
                  <span>Jakarta → Bali</span>
                  <span className="font-semibold text-ocean">Pesawat</span>
                </div>
                <div className="flex justify-between">
                  <span>Bali → Lombok</span>
                  <span className="font-semibold text-ocean">Kapal</span>
                </div>
                <div className="flex justify-between">
                  <span>Lokal Area</span>
                  <span className="font-semibold text-ocean">Sewa / Umum</span>
                </div>
              </div>
            </div>

            <div className="border-t border-line/60 pt-2 text-[0.68rem] text-muted">
              Menyesuaikan kota asal Anda
            </div>
          </div>

          {/* Card 2: Mid Left — Anggaran Terbuka */}
          <div
            onMouseEnter={() => setActiveHover(1)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-2 flex h-[265px] w-[182px] shrink-0 flex-col justify-between rounded-panel p-4 sm:w-[202px] ${
              activeHover === 1 ? 'z-30' : 'opacity-95'
            }`}
            style={{
              transform:
                activeHover === 1
                  ? 'rotateY(0deg) translateZ(36px) scale(1.04)'
                  : 'rotateY(14deg) translateZ(-12px) rotateZ(-0.5deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted">
                  Contoh Rincian
                </span>
                <Wallet aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-1 font-display text-lg text-navy">Rp 4.850.000</p>
              <p className="text-[0.68rem] text-muted">per orang · 4 Hari</p>

              <div className="mt-3.5 space-y-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-[0.66rem] text-body">
                    <span>Transportasi</span>
                    <span className="font-semibold text-navy">Rp 1,7 Jt</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div className="h-full w-[42%] rounded-full bg-ocean" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[0.66rem] text-body">
                    <span>Inap &amp; Aktivitas</span>
                    <span className="font-semibold text-navy">Rp 3,15 Jt</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div className="h-full w-[68%] rounded-full bg-action" />
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-line/60 pt-2 text-[0.66rem] text-muted">
              Perhitungan proporsional target budget
            </div>
          </div>

          {/* Card 3: Left-Center — Labuan Bajo Preview */}
          <div
            onMouseEnter={() => setActiveHover(2)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-3 flex h-[280px] w-[184px] shrink-0 flex-col justify-between overflow-hidden rounded-panel p-3.5 sm:w-[204px] ${
              activeHover === 2 ? 'z-30' : ''
            }`}
            style={{
              transform:
                activeHover === 2
                  ? 'rotateY(0deg) translateZ(44px) scale(1.04)'
                  : 'rotateY(7deg) translateZ(6px)',
            }}
          >
            <div className="relative h-28 w-full overflow-hidden rounded-btn border border-line/70">
              <img
                src={bajo?.photo || 'https://images.unsplash.com/photo-1612421702125-efdb61f50f4b?auto=format&fit=crop&w=400&q=70'}
                alt="Labuan Bajo dan Pulau Komodo"
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <span className="absolute left-2 top-2 rounded-pill border border-line/80 bg-paper/90 px-2 py-0.5 text-[0.6rem] font-semibold text-ocean">
                NTT
              </span>
            </div>

            <div className="py-1">
              <h3 className="font-display text-sm text-navy">Labuan Bajo &amp; Komodo</h3>
              <p className="mt-1.5 line-clamp-3 text-[0.7rem] leading-relaxed text-body">
                Pelayaran kepulauan, trekking Bukit Padar, dan pengamatan terumbu karang di perairan Flores.
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-line/60 pt-1.5 text-[0.68rem] text-ocean">
              <span>Bahari &amp; Alam</span>
              <span>3–5 Hari</span>
            </div>
          </div>

          {/* Card 4: CENTER FEATURE — Ubud Bali */}
          <div
            onMouseEnter={() => setActiveHover(3)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-1 relative flex h-[304px] w-[222px] shrink-0 flex-col justify-between rounded-panel border border-ocean/45 p-4 shadow-lift sm:w-[242px] ${
              activeHover === 3 ? 'z-40 border-ocean' : 'z-20'
            }`}
            style={{
              transform:
                activeHover === 3
                  ? 'rotateY(0deg) translateZ(56px) scale(1.05)'
                  : 'rotateY(0deg) translateZ(20px) scale(1.02)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-pill border border-ocean/35 bg-ice px-2.5 py-0.5 text-[0.66rem] font-semibold text-ocean">
                Contoh Destinasi
              </span>
              <span className="flex items-center gap-1 text-[0.68rem] font-semibold text-ocean">
                <Star aria-hidden="true" className="h-3 w-3 fill-ocean text-ocean" />
                Budaya &amp; Alam
              </span>
            </div>

            <div className="relative my-2 h-28 w-full overflow-hidden rounded-btn border border-line">
              <img
                src={ubud?.photo || 'https://images.unsplash.com/photo-1589631857180-20d1473a1604?auto=format&fit=crop&w=400&q=70'}
                alt="Ubud dan Terasering Sawah Bali"
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-canvas/70 via-transparent to-transparent" />
              <div className="absolute bottom-2 left-2.5">
                <p className="text-xs font-semibold text-ivory">Bali · Gianyar</p>
              </div>
            </div>

            <div>
              <h3 className="font-display text-base leading-tight text-navy">
                Ubud &amp; Terasering Tegallalang
              </h3>
              <p className="mt-1 line-clamp-2 text-[0.72rem] leading-relaxed text-body">
                Jelajah persawahan subak, sumber mata air sejarah, serta kuliner khas Bali tengah.
              </p>
            </div>

            <Link
              to="/rencana?destinasi=ubud-sawah"
              state={{ freshPlan: true }}
              className="pressable mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-btn border border-ocean/45 bg-ice px-3 py-2 text-xs font-semibold text-ocean hover:border-ocean hover:bg-subtle hover:text-navy"
            >
              <span>Susun Rute Ini</span>
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Card 5: Right-Center — Linimasa Kronologis */}
          <div
            onMouseEnter={() => setActiveHover(4)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-2 flex h-[280px] w-[184px] shrink-0 flex-col justify-between rounded-panel p-4 sm:w-[204px] ${
              activeHover === 4 ? 'z-30' : ''
            }`}
            style={{
              transform:
                activeHover === 4
                  ? 'rotateY(0deg) translateZ(44px) scale(1.04)'
                  : 'rotateY(-7deg) translateZ(6px)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-ocean">
                  Linimasa Harian
                </span>
                <Calendar aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-1 text-xs font-semibold text-navy">Ritme Pagi hingga Malam</p>

              <div className="mt-3 space-y-2.5">
                <div className="flex gap-2 text-[0.68rem]">
                  <span className="shrink-0 font-mono font-semibold text-ocean">08:30</span>
                  <span className="line-clamp-1 text-body">Jalan pagi kawasan sawah</span>
                </div>
                <div className="flex gap-2 text-[0.68rem]">
                  <span className="shrink-0 font-mono font-semibold text-ocean">12:30</span>
                  <span className="line-clamp-1 text-body">Makan siang kuliner lokal</span>
                </div>
                <div className="flex gap-2 text-[0.68rem]">
                  <span className="shrink-0 font-mono font-semibold text-ocean">16:00</span>
                  <span className="line-clamp-1 text-body">Kunjungan kawasan budaya</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-line/60 pt-2 text-[0.68rem]">
              <span className="text-muted">Struktur waktu</span>
              <span className="font-semibold text-navy">Bisa disunting</span>
            </div>
          </div>

          {/* Card 6: Mid Right — Bromo Preview */}
          <div
            onMouseEnter={() => setActiveHover(5)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-3 flex h-[265px] w-[182px] shrink-0 flex-col justify-between rounded-panel p-3.5 sm:w-[202px] ${
              activeHover === 5 ? 'z-30' : 'opacity-95'
            }`}
            style={{
              transform:
                activeHover === 5
                  ? 'rotateY(0deg) translateZ(36px) scale(1.04)'
                  : 'rotateY(-14deg) translateZ(-12px) rotateZ(0.5deg)',
            }}
          >
            <div className="relative h-24 w-full overflow-hidden rounded-btn border border-line/70">
              <img
                src={bromo?.photo || 'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=400&q=70'}
                alt="Gunung Bromo Jawa Timur"
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>

            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-ocean">
                Jawa Timur
              </p>
              <p className="mt-1 font-display text-sm text-navy">Bromo &amp; Kawah Ijen</p>
              <p className="mt-1 line-clamp-2 text-[0.68rem] text-body">
                Kaldera vulkanik dan jalur darat mudah dari Malang maupun Surabaya.
              </p>
            </div>

            <div className="border-t border-line/60 pt-2 text-[0.66rem] text-muted">
              Gunung &amp; Petualangan
            </div>
          </div>

          {/* Card 7: Far Right — Peta & Navigasi */}
          <div
            onMouseEnter={() => setActiveHover(6)}
            onMouseLeave={() => setActiveHover(null)}
            className={`glass-card-3d animate-float-1 flex h-[250px] w-[172px] shrink-0 flex-col justify-between rounded-panel p-4 sm:w-[192px] ${
              activeHover === 6 ? 'z-30' : 'opacity-90'
            }`}
            style={{
              transform:
                activeHover === 6
                  ? 'rotateY(0deg) translateZ(36px) scale(1.04)'
                  : 'rotateY(-22deg) translateZ(-30px) rotateZ(1deg)',
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-ocean">
                  Navigasi Rute
                </span>
                <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
              </div>
              <p className="mt-1.5 text-xs font-semibold text-navy">Petunjuk Arah Langsung</p>

              <div className="mt-3 rounded-btn border border-line/80 bg-ice/60 p-2.5 text-center">
                <p className="text-[0.62rem] text-muted">SEGMEN ANTAR TITIK</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-ocean">JKT → YOG → BALI</p>
                <p className="mt-1.5 text-[0.66rem] text-body">
                  Integrasi Google Maps &amp; jarak segmen otomatis
                </p>
              </div>
            </div>

            <div className="border-t border-line/60 pt-2 text-[0.68rem] text-ocean">
              Siap dibuka di Google Maps
            </div>
          </div>
        </div>
      </div>

      <p className="mt-2 text-center text-xs text-muted">
        Disusun sesuai kota keberangkatan, lama hari, moda perjalanan, serta anggaran pilihanmu.
      </p>
    </div>
  )
}
