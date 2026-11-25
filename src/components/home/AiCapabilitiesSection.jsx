import { ArrowRight, Compass, CalendarRange, Sliders, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NOTICE } from '../../lib/config'

export default function AiCapabilitiesSection() {
  return (
    <section className="border-t border-line bg-shell/60 py-16 sm:py-24" aria-labelledby="judul-keunggulan">
      <div className="shell">
        <div className="max-w-2xl">
          <p className="eyebrow">Tiga Kemampuan Inti</p>
          <h2 id="judul-keunggulan" className="mt-4 font-display text-[2rem] leading-tight sm:text-[2.6rem]">
            Sistem perencana perjalanan yang bekerja untuk Anda
          </h2>
          <p className="mt-4 text-[0.98rem] leading-relaxed text-graphite">
            NusaTrip AI dirancang untuk memecahkan kebingungan terbesar saat merencanakan liburan di Indonesia:
            luasnya kepulauan, jarak antartitik yang jauh, dan estimasi biaya yang tidak pasti.
          </p>
        </div>

        {/* 3 Core Capabilities Grid */}
        <div className="mt-12 grid gap-8 lg:grid-cols-3">
          {/* 1. DISCOVER */}
          <div className="flex flex-col justify-between rounded-panel border border-line bg-shell p-6 shadow-soft transition-all duration-220 hover:-translate-y-1 hover:shadow-lift">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-display text-[1.4rem] font-normal text-clay">01</span>
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-sand/60 px-2.5 py-1 text-[0.72rem] font-semibold text-graphite">
                  <Compass aria-hidden="true" className="h-3 w-3 text-clay" />
                  Discover
                </span>
              </div>

              <h3 className="mt-4 font-display text-[1.35rem] leading-snug">
                Temukan destinasi tanpa harus tahu nama tempatnya
              </h3>
              <p className="mt-2.5 text-[0.88rem] leading-relaxed text-muted">
                Banyak orang tahu ingin menyelam atau mendaki, tapi bingung memilih pulau mana. Sistem mencocokkan
                minat dan anggaran Anda dengan musim terbaik di tiap daerah.
              </p>

              {/* Visual Storytelling Snippet */}
              <div className="mt-6 rounded-card border border-line/80 bg-sand/40 p-4 text-[0.8rem]">
                <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-muted">Contoh Parameter</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-pill bg-deep px-2.5 py-0.5 text-sand">Minat: Bahari</span>
                  <span className="rounded-pill border border-line bg-shell px-2.5 py-0.5 text-ink">4 Hari</span>
                  <span className="rounded-pill border border-line bg-shell px-2.5 py-0.5 text-ink">Rp 5 Juta</span>
                </div>
                <div className="mt-3.5 border-t border-line/60 pt-3">
                  <p className="flex items-center gap-1.5 font-semibold text-ink">
                    <CheckCircle2 className="h-3.5 w-3.5 text-deep shrink-0" />
                    Labuan Bajo &amp; Pulau Komodo
                  </p>
                  <p className="mt-0.5 text-[0.75rem] text-muted">
                    Skor kecocokan tinggi · Musim terbaik April–September
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-2">
              <Link
                to="/jelajah"
                className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-ink hover:text-clay"
              >
                Jelajahi katalog destinasi
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* 2. PLAN */}
          <div className="flex flex-col justify-between rounded-panel border border-line bg-shell p-6 shadow-soft transition-all duration-220 hover:-translate-y-1 hover:shadow-lift">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-display text-[1.4rem] font-normal text-clay">02</span>
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-sand/60 px-2.5 py-1 text-[0.72rem] font-semibold text-graphite">
                  <CalendarRange aria-hidden="true" className="h-3 w-3 text-clay" />
                  Plan
                </span>
              </div>

              <h3 className="mt-4 font-display text-[1.35rem] leading-snug">
                Susun rute dan linimasa harian yang masuk akal
              </h3>
              <p className="mt-2.5 text-[0.88rem] leading-relaxed text-muted">
                Bukan sekadar daftar nama tempat. Sistem menghitung durasi ideal singgah, moda perpindahan antar
                titik (darat, laut, pesawat), dan estimasi biaya per orang.
              </p>

              {/* Visual Storytelling Snippet */}
              <div className="mt-6 space-y-2 rounded-card border border-line/80 bg-sand/40 p-4 text-[0.8rem]">
                <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-muted">Linimasa Terstruktur</p>
                <div className="space-y-1.5 pt-1 text-[0.78rem]">
                  <div className="flex items-center justify-between border-b border-line/50 pb-1.5">
                    <span>Hari 1–2: Labuan Bajo</span>
                    <span className="text-muted">Stay &amp; Sunset</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-line/50 pb-1.5">
                    <span>Hari 3–4: Pulau Padar</span>
                    <span className="text-muted">Trek &amp; Kapal 2 jam</span>
                  </div>
                  <div className="flex items-center justify-between pt-0.5 font-medium text-ink">
                    <span>Estimasi Biaya:</span>
                    <span className="font-semibold text-clay">Rp 4,85 jt / orang</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-2">
              <Link
                to="/rencana"
                state={{ freshPlan: true }}
                className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-ink hover:text-clay"
              >
                Mulai bangun rencana
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* 3. ADAPT */}
          <div className="flex flex-col justify-between rounded-panel border border-line bg-shell p-6 shadow-soft transition-all duration-220 hover:-translate-y-1 hover:shadow-lift">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-display text-[1.4rem] font-normal text-clay">03</span>
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-sand/60 px-2.5 py-1 text-[0.72rem] font-semibold text-graphite">
                  <Sliders aria-hidden="true" className="h-3 w-3 text-clay" />
                  Adapt
                </span>
              </div>

              <h3 className="mt-4 font-display text-[1.35rem] leading-snug">
                Ubah dan sesuaikan itinerary tanpa mulai dari nol
              </h3>
              <p className="mt-2.5 text-[0.88rem] leading-relaxed text-muted">
                Ingin menurunkan biaya, membuat ritme lebih santai, atau menggeser urutan hari? Sampaikan
                permintaan Anda, dan perubahan akan dihitung ulang secara konsisten.
              </p>

              {/* Visual Storytelling Snippet */}
              <div className="mt-6 rounded-card border border-line/80 bg-sand/40 p-4 text-[0.8rem]">
                <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-muted">Asisten Penyesuaian</p>
                <div className="mt-2 rounded-btn bg-shell p-2.5 text-[0.76rem] italic text-graphite border border-line/60">
                  &ldquo;Turunkan biaya sekitar 15%&rdquo;
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[0.76rem] text-deep font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  2 penyesuaian ditinjau &amp; siap diterapkan
                </div>
              </div>
            </div>

            <div className="mt-6 pt-2">
              <Link
                to="/perjalanan"
                className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-ink hover:text-clay"
              >
                Lihat perjalanan tersimpan
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Kejujuran Prototipe / Disclaimer */}
        <div className="mt-8 rounded-card border border-line bg-sand/70 p-4 text-[0.82rem] leading-relaxed text-muted">
          <p>
            <strong className="text-ink">Catatan Transparansi Rekomendasi:</strong> {NOTICE.ai} {NOTICE.budget} Prototipe
            ini menghitung kecocokan menggunakan aturan lokal dan matriks jarak Indonesia, tanpa memerlukan API pihak ketiga.
          </p>
        </div>
      </div>
    </section>
  )
}
