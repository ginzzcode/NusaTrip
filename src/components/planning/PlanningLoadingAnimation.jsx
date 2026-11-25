import { useEffect, useState } from 'react'
import { Check, Compass, Sparkles } from 'lucide-react'

const QUESTION_STAGES = [
  {
    id: 'analyze',
    title: 'Membaca cerita & preferensi perjalananmu',
    detail: 'Mengekstrak tujuan, durasi, anggaran, rombongan, dan gaya liburan dari prompt.',
  },
  {
    id: 'match',
    title: 'Menyelaraskan konteks dengan rute Nusantara',
    detail: 'Memeriksa bagian rencana yang sudah jelas dan kebutuhan informasi yang tersisa.',
  },
  {
    id: 'questions',
    title: 'Merangkai pertanyaan khusus sesuai rencanamu',
    detail: 'Menyiapkan pilihan jawaban yang paling relevan agar rencana lebih akurat.',
  },
]

const TIMELINE_STAGES = [
  {
    id: 'recommending',
    title: 'Menentukan destinasi terbaik sesuai jawabanmu',
    detail: 'Menyelaraskan prompt awal, anggaran, dan minat ke destinasi paling realistis.',
  },
  {
    id: 'timeline',
    title: 'Menyusun timeline harian pagi hingga malam',
    detail: 'Mengatur jam aktivitas, durasi kunjungan, akomodasi, serta estimasi biaya.',
  },
  {
    id: 'saving',
    title: 'Menyiapkan rute peta & petunjuk jalan',
    detail: 'Menyimpan rencana dan menghitung jalur perjalanan dari titik keberangkatan.',
  },
]

export default function PlanningLoadingAnimation({ promptText = '', mode = 'questions', liveStage = '' }) {
  const [autoIndex, setAutoIndex] = useState(0)

  const stages = mode === 'timeline' ? TIMELINE_STAGES : QUESTION_STAGES

  useEffect(() => {
    const t1 = window.setTimeout(() => setAutoIndex(1), 420)
    const t2 = window.setTimeout(() => setAutoIndex(2), 900)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [promptText, mode])

  const liveIndex = liveStage ? stages.findIndex((item) => item.id === liveStage) : -1
  const stageIndex = liveIndex >= 0 ? Math.max(liveIndex, 0) : autoIndex

  const progressValues = [34, 68, 92]
  const progressValue = progressValues[stageIndex] ?? 92
  const badgeText = mode === 'timeline' ? 'Menyusun Timeline Lengkap AI' : 'Menyusun Rencana Planning AI'
  const headingText =
    mode === 'timeline'
      ? 'Menyusun timeline & rute perjalananmu...'
      : 'Sedang membuat rencana sesuai ceritamu...'
  const statusText =
    mode === 'timeline'
      ? 'AI sedang menyusun jadwal harian lengkap, peta rute, dan petunjuk jalan.'
      : 'AI sedang membaca preferensi dan menyesuaikan pertanyaan perencanaan berdasarkan prompt kamu.'

  return (
    <section
      aria-labelledby="planning-loading-title"
      className="rounded-panel border border-ocean/40 bg-paper p-6 shadow-panel sm:p-8 animate-rise"
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <progress
            className="planning-spinner"
            aria-label={headingText}
          />
          <Compass
            aria-hidden="true"
            className="pointer-events-none absolute h-6 w-6 text-ocean"
            strokeWidth={1.75}
          />
        </div>

        <span className="mt-5 inline-flex items-center gap-1.5 rounded-pill border border-ocean/30 bg-ice px-3 py-1 text-[0.7rem] font-bold uppercase tracking-wider text-ocean">
          <Sparkles aria-hidden="true" className="h-3 w-3" />
          {badgeText}
        </span>

        <h1 id="planning-loading-title" className="mt-3 font-display text-2xl leading-tight text-navy sm:text-3xl">
          {headingText}
        </h1>

        <p role="status" className="mt-2 max-w-lg text-sm text-body">
          {statusText}
        </p>

        {promptText ? (
          <blockquote className="mt-4 max-w-xl rounded-input border border-line bg-ice px-4 py-2.5 text-xs italic text-navy sm:text-sm">
            &ldquo;{promptText}&rdquo;
          </blockquote>
        ) : null}

        <div className="mt-6 w-full max-w-md">
          <progress
            className="planning-progress-bar h-2 w-full"
            max={100}
            value={progressValue}
            aria-label="Kemajuan pembuatan rencana AI"
          />
          <div className="mt-2 flex items-center justify-between text-[0.72rem] text-muted">
            <span>Tahap {stageIndex + 1} dari {stages.length}</span>
            <span>{progressValue}%</span>
          </div>
        </div>
      </div>

      <ol className="mt-7 space-y-2.5" aria-label="Tahapan analisis rencana AI">
        {stages.map((stage, index) => {
          const isDone = index < stageIndex
          const isCurrent = index === stageIndex
          return (
            <li
              key={stage.id}
              className={`flex items-start gap-3 rounded-card border p-3.5 transition-colors duration-300 ${
                isCurrent
                  ? 'planning-card-pulse border-ocean/60 bg-ice text-navy'
                  : isDone
                    ? 'border-line bg-subtle text-navy'
                    : 'border-line/60 bg-paper/60 text-muted'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-pill border text-xs font-bold ${
                  isDone
                    ? 'border-success/50 bg-success-soft text-success'
                    : isCurrent
                      ? 'border-ocean bg-ocean/20 text-ocean'
                      : 'border-line bg-subtle text-muted'
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : index + 1}
              </span>
              <div className="min-w-0 text-left">
                <p className={`text-sm font-semibold ${isCurrent || isDone ? 'text-navy' : 'text-muted'}`}>
                  {stage.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-body">{stage.detail}</p>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="mt-6 grid grid-cols-2 gap-3 opacity-60 sm:grid-cols-3" aria-hidden="true">
        <div className="h-12 rounded-card border border-line bg-subtle/60 p-3">
          <div className="h-2.5 w-2/3 rounded-pill bg-ivory/15" />
          <div className="mt-2 h-2 w-1/2 rounded-pill bg-ivory/10" />
        </div>
        <div className="h-12 rounded-card border border-line bg-subtle/60 p-3">
          <div className="h-2.5 w-3/4 rounded-pill bg-ivory/15" />
          <div className="mt-2 h-2 w-2/5 rounded-pill bg-ivory/10" />
        </div>
        <div className="hidden h-12 rounded-card border border-line bg-subtle/60 p-3 sm:block">
          <div className="h-2.5 w-1/2 rounded-pill bg-ivory/15" />
          <div className="mt-2 h-2 w-3/4 rounded-pill bg-ivory/10" />
        </div>
      </div>
    </section>
  )
}
