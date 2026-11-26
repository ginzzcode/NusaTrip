import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Compass, ShieldCheck } from 'lucide-react'
import { destinationById } from '../../data/destinations'

export default function HomeBentoAboutSection() {
  const wayag = destinationById['wayag']

  return (
    <section
      className="relative overflow-hidden border-t border-line/60 py-16 sm:py-24"
      aria-labelledby="about-bento-title"
    >
      <div className="shell">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ocean">
            Pendekatan NusaTrip
          </p>

          <h2
            id="about-bento-title"
            className="mt-3.5 font-display text-[1.95rem] leading-[1.16] tracking-[-0.025em] text-ivory sm:text-[2.65rem]"
          >
            Merencanakan liburan kepulauan tanpa menebak jarak dan anggaran
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-body sm:text-base">
            Kami memadukan kurasi destinasi Indonesia dengan penyusunan rute berbasis hari, moda transportasi, dan jumlah peserta agar rencana terasa realistis sejak awal.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-12">
          {/* Card 1: Katalog & Kurasi */}
          <div className="group relative flex min-h-[360px] flex-col justify-between overflow-hidden rounded-panel border border-line bg-paper p-6 shadow-soft lg:col-span-4 lg:min-h-[410px]">
            <div className="absolute inset-0 -z-10 overflow-hidden">
              <img
                src={wayag?.photo || 'https://images.unsplash.com/photo-1576078137358-d330f3642834?auto=format&fit=crop&w=800&q=70'}
                alt="Kepulauan Raja Ampat"
                className="h-full w-full object-cover transition-transform duration-700 ease-natural group-hover:scale-105"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/55 to-canvas/20" />
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-line/80 bg-paper/90 px-3 py-1 text-xs font-semibold text-ivory backdrop-blur-sm">
                <Compass aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
                Katalog Terkurasi
              </span>
            </div>

            <div className="rounded-card border border-line/80 bg-paper/92 p-5 shadow-lift backdrop-blur-md">
              <p className="font-display text-3xl text-navy sm:text-4xl">Destinasi Pilihan</p>
              <p className="mt-2 text-xs leading-relaxed text-body sm:text-sm">
                Dilengkapi rekomendasi musim kunjungan, durasi ideal singgah, serta aksesibilitas dari berbagai kota asal.
              </p>
              <Link
                to="/jelajah"
                className="link-subtle mt-3.5 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-ocean hover:text-action"
              >
                <span>Jelajahi seluruh destinasi</span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Rincian Anggaran & Jadwal */}
          <div className="flex flex-col justify-between rounded-panel border border-line bg-paper p-6 shadow-soft transition-colors duration-200 hover:border-ocean/45 sm:p-7 lg:col-span-4">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  Estimasi Terperinci
                </p>
                <ShieldCheck aria-hidden="true" className="h-4 w-4 text-ocean" />
              </div>

              <h3 className="mt-3 font-display text-2xl leading-snug text-navy sm:text-3xl">
                Anggaran diselaraskan dengan keinginan Anda
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-body">
                Setiap rencana memisahkan perkiraan biaya transportasi, penginapan, dan aktivitas sesuai kapasitas total atau anggaran per orang.
              </p>

              <div className="mt-6 space-y-2.5 rounded-card border border-line/80 bg-subtle/70 p-4 text-xs">
                <div className="flex items-center justify-between text-body">
                  <span>Transportasi antarkota</span>
                  <span className="font-semibold text-navy">Dihitung sesuai moda</span>
                </div>
                <div className="flex items-center justify-between text-body">
                  <span>Inap &amp; kunjungan lokal</span>
                  <span className="font-semibold text-navy">Mengikuti lama hari</span>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-2 text-body">
                  <span>Edit mandiri &amp; asisten AI</span>
                  <span className="font-semibold text-ocean">Bisa diubah kapan saja</span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-line/70 pt-4 text-xs text-muted">
              Estimasi bersifat perencanaan awal; tarif sebenarnya mengikuti tanggal pemesanan.
            </div>
          </div>

          {/* Card 3: Stack Timeline + Wilayah */}
          <div className="flex flex-col gap-5 lg:col-span-4">
            <div className="flex flex-1 flex-col justify-between rounded-panel border border-ocean/30 bg-ice p-6 shadow-soft sm:p-7">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ocean">
                    Linimasa Harian
                  </span>
                  <CalendarDays aria-hidden="true" className="h-4 w-4 text-ocean" />
                </div>
                <h3 className="mt-3 font-display text-2xl text-navy">
                  Jadwal kronologis dari pagi hingga malam
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-body">
                  Dilengkapi jam kegiatan, lokasi singgah, saran perpindahan lokal, serta peninjauan peta dan petunjuk arah antartitik.
                </p>
              </div>

              <div className="mt-5 border-t border-line/70 pt-3 text-xs font-medium text-ocean">
                Siap diedit per aktivitas, per hari, maupun via asisten
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between rounded-panel border border-line bg-paper p-6 shadow-soft transition-colors duration-200 hover:border-ocean/45 sm:p-7">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  Fleksibilitas Kota Asal &amp; Tujuan
                </span>
                <p className="mt-3 font-display text-2xl text-navy sm:text-3xl">
                  Indonesia Luas &amp; Adaptif
                </p>
                <p className="mt-2 text-sm leading-relaxed text-body">
                  Mendukung kota keberangkatan kustom maupun destinasi pilihan pengguna di luar katalog standar melalui pencocokan lokasi.
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-line/70 pt-3 text-xs">
                <span className="text-muted">Peta rute &amp; tautan Google Maps</span>
                <Link
                  to="/jelajah"
                  className="inline-flex min-h-[44px] items-center font-semibold text-ocean hover:underline"
                >
                  Lihat destinasi →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
