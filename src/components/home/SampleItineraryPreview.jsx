import { CalendarDays, MapPin, MoveRight, Users, Wallet } from 'lucide-react'
import Button from '../ui/Button'
import Photo from '../ui/Photo'
import { destinationById } from '../../data/destinations'
import { formatRupiah } from '../../lib/format'

export default function SampleItineraryPreview() {
  const sample = destinationById['labuan-bajo']

  return (
    <section className="py-16 sm:py-24 border-t border-line" aria-labelledby="judul-contoh-itinerary">
      <div className="shell">
        <div className="max-w-2xl">
          <p className="eyebrow">Contoh Hasil Itinerary</p>
          <h2 id="judul-contoh-itinerary" className="mt-4 font-display text-[2rem] leading-tight sm:text-[2.6rem]">
            Lihat wujud itinerary yang disusun oleh NusaTrip AI
          </h2>
          <p className="mt-4 text-[0.98rem] leading-relaxed text-graphite">
            Setiap rencana yang dihasilkan memuat urutan hari yang terstruktur, waktu tempuh, rekomendasi kegiatan,
            hingga perkiraan biaya yang transparan.
          </p>
        </div>

        {/* Featured Itinerary Box */}
        <div className="mt-10 overflow-hidden rounded-panel border border-line bg-shell shadow-panel">
          <div className="grid gap-0 lg:grid-cols-[1.3fr_1fr]">
            {/* Left Column: Itinerary Details */}
            <div className="flex flex-col p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.08em]">
                <span className="rounded-pill bg-action px-2.5 py-0.5 text-canvas">Contoh Rencana</span>
                <span className="text-muted">Bahari &amp; Petualangan</span>
              </div>

              <h3 className="mt-3 font-display text-[1.65rem] leading-snug sm:text-[1.85rem]">
                4 Hari Menjelajahi Labuan Bajo &amp; Gugusan Komodo
              </h3>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">
                Rute berlayar pinisi melewati Pulau Padar, Pink Beach, dan titik penyelaman Manta, dirancang untuk
                peserta 2 orang dengan keberangkatan dari Denpasar.
              </p>

              {/* Key Metrics */}
              <div className="mt-6 grid grid-cols-2 gap-3 rounded-card border border-line/80 bg-sand/40 p-4 sm:grid-cols-4">
                <div>
                  <p className="text-[0.72rem] font-semibold text-muted flex items-center gap-1">
                    <Wallet className="h-3 w-3 text-clay" /> Total Biaya
                  </p>
                  <p className="mt-1 font-semibold text-[0.95rem] text-ink">{formatRupiah(4850000)}</p>
                  <p className="text-[0.72rem] text-muted">per orang</p>
                </div>
                <div>
                  <p className="text-[0.72rem] font-semibold text-muted flex items-center gap-1">
                    <CalendarDays className="h-3 w-3 text-clay" /> Durasi
                  </p>
                  <p className="mt-1 font-semibold text-[0.95rem] text-ink">4 Hari 3 Malam</p>
                  <p className="text-[0.72rem] text-muted">Waktu optimal</p>
                </div>
                <div>
                  <p className="text-[0.72rem] font-semibold text-muted flex items-center gap-1">
                    <Users className="h-3 w-3 text-clay" /> Peserta
                  </p>
                  <p className="mt-1 font-semibold text-[0.95rem] text-ink">2 Orang</p>
                  <p className="text-[0.72rem] text-muted">Kabin privat</p>
                </div>
                <div>
                  <p className="text-[0.72rem] font-semibold text-muted flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-clay" /> Titik Awal
                  </p>
                  <p className="mt-1 font-semibold text-[0.95rem] text-ink">Denpasar</p>
                  <p className="text-[0.72rem] text-muted">Pesawat 1 jam</p>
                </div>
              </div>

              {/* Sample Timeline Stops */}
              <div className="mt-7 space-y-3">
                <p className="text-[0.78rem] font-bold uppercase tracking-[0.08em] text-muted">Ringkasan Linimasa</p>

                <div className="flex gap-3 text-[0.86rem]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-pill border border-line bg-ice text-[0.72rem] text-ocean font-bold">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-ink">Hari 1: Mendarat di Labuan Bajo &amp; Senja di Bukit Sylvia</p>
                    <p className="text-[0.8rem] text-muted">Check-in penginapan lokal, santap kuliner laut di Kampung Ujung.</p>
                  </div>
                </div>

                <div className="flex gap-3 text-[0.86rem]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-pill border border-line bg-ice text-[0.72rem] text-ocean font-bold">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-ink">Hari 2: Naik Kapal ke Pulau Padar &amp; Pink Beach</p>
                    <p className="text-[0.8rem] text-muted">Trekking pagi menikmati pemandangan tiga teluk, snorkeling terumbu karang.</p>
                  </div>
                </div>

                <div className="flex gap-3 text-[0.86rem]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-pill border border-line bg-ice text-[0.72rem] text-ocean font-bold">
                    3
                  </span>
                  <div>
                    <p className="font-semibold text-ink">Hari 3: Menyelam di Manta Point &amp; Mengamati Komodo</p>
                    <p className="text-[0.8rem] text-muted">Dipandu ranger berlisensi di Pulau Komodo, bermalam di kapal pinisi.</p>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-8 pt-4 border-t border-line/70 flex flex-col sm:flex-row gap-3">
                <Button to="/rencana?destinasi=labuan-bajo" variant="accent">
                  Susun rencana seperti ini
                  <MoveRight aria-hidden="true" className="h-4 w-4" />
                </Button>
                <Button to="/jelajah?destinasi=labuan-bajo" variant="outline">
                  Lihat detail destinasi
                </Button>
              </div>
            </div>

            {/* Right Column: Visual Photo */}
            <div className="p-3 sm:p-4 lg:p-6 bg-sand/30 flex items-center justify-center">
              <div className="w-full">
                <Photo
                  src={sample?.photo || 'https://images.unsplash.com/photo-1612421702125-efdb61f50f4b?auto=format&fit=crop&w=900&q=70'}
                  alt="Perahu di perairan biru dengan latar perbukitan Labuan Bajo"
                  ratio="aspect-[4/3] lg:aspect-[5/4]"
                  radius="card"
                  caption="Suasana perairan Labuan Bajo dan Pulau Komodo. Foto ilustratif dari Unsplash."
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
