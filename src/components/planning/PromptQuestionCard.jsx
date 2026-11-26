import { useId, useState } from 'react'
import { Check, Minus, Plus, Sparkles } from 'lucide-react'
import { InlineError } from '../ui/States'
import { travellerOrigins } from '../../data/destinations'
import { formatRupiah } from '../../lib/format'
import { destinationForText } from '../../services/aiPlanningAdapter'

export default function PromptQuestionCard({
  question,
  prefs,
  customAnswers = {},
  onUpdateField,
  onCustomAnswer,
  error = '',
  headingLevel = 'h2',
}) {
  const originInputId = useId()
  const originHintId = useId()
  const destInputId = useId()
  const destHintId = useId()
  const customInputId = useId()
  const budgetInputId = useId()
  const budgetHintId = useId()
  const daysInputId = useId()
  const questionErrorId = useId()

  const [destDraft, setDestDraft] = useState(() =>
    prefs?.destination?.value === 'custom' ? prefs?.destination?.destinationText || '' : '',
  )

  if (!question) return null

  const field = question.targetField
  const hasError = Boolean(error)

  const renderControl = () => {
    if (field === 'origin' || question.inputType === 'origin') {
      const cities = question.options?.length
        ? question.options.map((opt) => opt.label || opt.value)
        : travellerOrigins
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {cities.map((city) => {
              const active = prefs.origin?.value === city
              return (
                <button
                  key={city}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateField('origin', { value: city, status: 'known' })}
                  className={`pressable flex items-center justify-between rounded-btn border p-3 text-left transition-all ${
                    active
                      ? 'border-ocean bg-ice text-navy'
                      : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                  }`}
                >
                  <span className="text-xs font-medium sm:text-sm">{city}</span>
                  {active ? <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ocean" /> : null}
                </button>
              )
            })}
          </div>
          <div>
            <label htmlFor={originInputId} className="mb-1 block text-xs font-medium text-navy">
              Atau tulis kota keberangkatan lainnya <span className="text-muted">(wajib diisi)</span>
            </label>
            <p id={originHintId} className="mb-1.5 text-[0.75rem] text-muted">
              Dipakai sebagai titik awal rute dan estimasi perjalanan di peta.
            </p>
            <input
              id={originInputId}
              name="origin"
              type="text"
              required={Boolean(question.required)}
              aria-invalid={hasError ? 'true' : 'false'}
              aria-describedby={hasError ? `${originHintId} ${questionErrorId}` : originHintId}
              placeholder={question.placeholder || 'Contoh: Malang, Palembang, Balikpapan'}
              value={prefs.origin?.value || ''}
              onChange={(event) => {
                const raw = event.target.value
                onUpdateField('origin', {
                  value: raw,
                  status: raw.trim() ? 'known' : 'unknown',
                })
              }}
              className={`field ${hasError ? 'field-error' : ''}`}
            />
          </div>
        </div>
      )
    }

    if (field === 'destination') {
      const options = question.options?.length
        ? question.options
        : [
            { value: 'open', label: 'Belum menentukan, carikan rekomendasi AI', description: 'AI mencarikan destinasi paling sesuai' },
            { value: 'ubud-sawah', label: 'Bali' },
            { value: 'labuan-bajo', label: 'Labuan Bajo' },
            { value: 'wayag', label: 'Raja Ampat' },
            { value: 'bromo', label: 'Gunung Bromo' },
            { value: 'prambanan', label: 'Yogyakarta' },
          ]
      const openOpt = options.find((opt) => opt.value === 'open')
      const destOpts = options.filter((opt) => opt.value !== 'open')

      return (
        <div className="space-y-4">
          {openOpt ? (
            <button
              type="button"
              aria-pressed={prefs.destination?.value === null && prefs.destination?.status === 'known'}
              onClick={() => {
                setDestDraft('')
                onUpdateField('destination', {
                  value: null,
                  destinationId: null,
                  destinationText: '',
                  label: openOpt.label,
                  status: 'known',
                })
              }}
              className={`pressable flex w-full items-center justify-between rounded-card border p-4 text-left transition-all ${
                prefs.destination?.value === null && prefs.destination?.status === 'known'
                  ? 'border-ocean bg-ice text-navy'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              <div>
                <p className="text-sm font-medium text-navy sm:text-base">{openOpt.label}</p>
                {openOpt.description ? <p className="mt-0.5 text-xs text-muted">{openOpt.description}</p> : null}
              </div>
              {prefs.destination?.value === null && prefs.destination?.status === 'known' ? (
                <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-ocean" />
              ) : null}
            </button>
          ) : null}

          {destOpts.length ? (
            <>
              <p className="pt-1 text-xs font-medium uppercase tracking-wider text-muted">
                Pilihan destinasi sesuai rencanamu:
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {destOpts.map((item) => {
                  const active =
                    prefs.destination?.value === item.value &&
                    prefs.destination?.destinationId === item.value &&
                    !destDraft
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setDestDraft('')
                        onUpdateField('destination', {
                          value: item.value,
                          destinationId: item.value,
                          destinationText: item.label,
                          label: item.label,
                          status: 'known',
                        })
                      }}
                      className={`pressable flex items-center justify-between gap-2 rounded-btn border p-3.5 text-left transition-all ${
                        active
                          ? 'border-ocean bg-ice text-navy'
                          : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-sm font-semibold text-navy">{item.label}</span>
                        {item.description ? <span className="mt-0.5 block text-xs text-muted">{item.description}</span> : null}
                      </div>
                      {active ? <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" /> : null}
                    </button>
                  )
                })}
              </div>
            </>
          ) : null}

          <div>
            <label htmlFor={destInputId} className="mb-1 block text-xs font-medium text-navy">
              Atau tulis kota / destinasi keinginanmu
            </label>
            <p id={destHintId} className="mb-1.5 text-[0.75rem] text-muted">
              Bisa kota mana saja di Indonesia, misalnya Bandung, Malang, Dieng, Karimunjawa, atau Solo.
            </p>
            <input
              id={destInputId}
              name="customDestination"
              type="text"
              aria-invalid={hasError ? 'true' : 'false'}
              aria-describedby={hasError ? `${destHintId} ${questionErrorId}` : destHintId}
              placeholder={question.placeholder || 'Contoh: Bandung, Malang, Dieng, Karimunjawa'}
              value={destDraft}
              onChange={(event) => {
                const raw = event.target.value
                setDestDraft(raw)
                const trimmed = raw.trim()
                if (!trimmed) {
                  onUpdateField('destination', {
                    value: null,
                    destinationId: null,
                    destinationText: '',
                    label: null,
                    status: 'unknown',
                  })
                  return
                }
                const matched = destinationForText(trimmed)
                if (matched) {
                  onUpdateField('destination', {
                    value: matched.id,
                    destinationId: matched.id,
                    destinationText: trimmed,
                    label: trimmed,
                    status: 'known',
                  })
                } else {
                  onUpdateField('destination', {
                    value: 'custom',
                    destinationId: '',
                    destinationText: trimmed,
                    label: trimmed,
                    status: 'known',
                  })
                }
              }}
              className={`field ${hasError ? 'field-error' : ''}`}
            />
          </div>
        </div>
      )
    }

    if (field === 'duration' || question.inputType === 'duration') {
      const options = question.options?.length
        ? question.options
        : [
            { value: '1', label: 'One Day Trip', description: '1 hari tanpa menginap' },
            { value: '3', label: '2–3 Hari', description: 'Cocok untuk liburan akhir pekan singkat' },
            { value: '5', label: '4–5 Hari', description: 'Jelajah santai dan eksplorasi lebih mendalam' },
            { value: '7', label: '1 Minggu', description: 'Petualangan pulau lengkap dan menyeluruh' },
          ]

      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {options.map((opt) => {
              const days = Math.min(30, Math.max(1, parseInt(opt.value, 10) || 3))
              const active = prefs.duration?.value === days
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateField('duration', { value: days })}
                  className={`pressable flex flex-col justify-between rounded-card border p-4 text-left transition-all ${
                    active
                      ? 'border-ocean bg-ice text-navy'
                      : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-base font-semibold text-navy">{opt.label}</span>
                    {active ? <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" /> : null}
                  </div>
                  {opt.description ? <p className="mt-1 text-xs text-muted">{opt.description}</p> : null}
                </button>
              )
            })}
          </div>
          <div className="rounded-card border border-line bg-subtle p-3.5">
            <label htmlFor={daysInputId} className="block text-xs font-semibold text-body">
              Atur tepat jumlah hari: <strong className="text-ocean">{prefs.duration?.value || 3} hari</strong>
            </label>
            <input
              id={daysInputId}
              type="range"
              min="1"
              max="21"
              value={prefs.duration?.value || 3}
              onChange={(event) => onUpdateField('duration', { value: Number(event.target.value) })}
              className="mt-3 w-full"
            />
          </div>
        </div>
      )
    }

    if (field === 'budget' || question.inputType === 'budget') {
      const options = question.options?.length
        ? question.options
        : [
            { value: '1500000', label: '< Rp 2 Juta', description: 'Hemat & ramah kantong' },
            { value: '3500000', label: 'Rp 2 – 5 Juta', description: 'Standar liburan nyaman' },
            { value: '7500000', label: 'Rp 5 – 10 Juta', description: 'Premium & fleksibel' },
            { value: '15000000', label: '> Rp 10 Juta', description: 'Eksklusif & resort mewah' },
          ]

      const travellersCount = Math.max(1, prefs.travellers?.value || (prefs.travelGroup?.value === 'pasangan' ? 2 : 1))
      const currentBudgetVal = Number(prefs.budget?.value) || 0
      const currentBasis = prefs.budget?.basis && prefs.budget.basis !== 'unknown' ? prefs.budget.basis : 'unknown'
      const previewTotal =
        currentBudgetVal > 0 && currentBasis !== 'unknown'
          ? currentBudgetVal * (currentBasis.includes('per_person') ? travellersCount : 1) * (currentBasis.includes('per_day') ? Math.max(1, prefs.duration?.value || 3) : 1)
          : 0

      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {options.map((opt) => {
              const numericVal = parseInt(String(opt.value).replace(/\D/g, ''), 10) || 3000000
              const active = prefs.budget?.value === numericVal
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onUpdateField('budget', {
                      value: numericVal,
                      basis: currentBasis !== 'unknown' ? currentBasis : 'total',
                      status: 'known',
                    })
                  }
                  className={`pressable flex flex-col justify-between rounded-card border p-4 text-left transition-all ${
                    active
                      ? 'border-ocean bg-ice text-navy'
                      : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-base font-semibold text-navy">{opt.label}</span>
                    {active ? <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" /> : null}
                  </div>
                  {opt.description ? <p className="mt-1 text-xs text-muted">{opt.description}</p> : null}
                </button>
              )
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-card border border-line bg-subtle p-3">
              <label htmlFor={budgetInputId} className="mb-1 block text-xs font-medium text-navy">
                Atau tulis nominal anggaran persis (Rp)
              </label>
              <p id={budgetHintId} className="mb-1.5 text-[0.72rem] text-muted">
                Ketik angka tanpa titik/huruf, misalnya 1500000 atau 5000000.
              </p>
              <input
                id={budgetInputId}
                name="budget"
                type="text"
                inputMode="numeric"
                required={Boolean(question.required)}
                aria-invalid={hasError ? 'true' : 'false'}
                aria-describedby={hasError ? `${budgetHintId} ${questionErrorId}` : budgetHintId}
                value={currentBudgetVal > 0 ? String(currentBudgetVal) : ''}
                placeholder="Contoh: 2500000"
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, '')
                  if (!digits) {
                    onUpdateField('budget', {
                      value: null,
                      status: 'unknown',
                    })
                    return
                  }
                  const val = parseInt(digits, 10)
                  onUpdateField('budget', {
                    value: val,
                    basis: currentBasis !== 'unknown' ? currentBasis : travellersCount === 1 ? 'total' : 'unknown',
                    status: val > 0 ? 'known' : 'unknown',
                  })
                }}
                className={`field min-h-[42px] py-2 text-sm ${hasError ? 'field-error' : ''}`}
              />
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-card border border-line bg-subtle p-3">
              <div>
                <span className="block text-xs font-medium text-navy">Hitung anggaran sebagai:</span>
                {currentBudgetVal > 0 && currentBasis === 'unknown' ? (
                  <p className="mt-0.5 text-[0.72rem] font-medium text-ocean">
                    Pilih apakah nominal {formatRupiah(currentBudgetVal)} untuk total semua atau per orang.
                  </p>
                ) : previewTotal > 0 ? (
                  <p className="mt-0.5 text-[0.72rem] text-muted">
                    Total biaya rencana: <strong className="text-navy">{formatRupiah(previewTotal)}</strong>
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={currentBasis === 'total'}
                  onClick={() =>
                    onUpdateField('budget', {
                      basis: 'total',
                      status: currentBudgetVal > 0 ? 'known' : prefs.budget?.status || 'unknown',
                    })
                  }
                  className={`min-h-[40px] rounded-pill px-3 py-1 text-xs font-semibold transition-all ${
                    currentBasis === 'total'
                      ? 'border border-ocean bg-ice text-ocean'
                      : 'border border-line bg-paper text-body hover:text-ocean'
                  }`}
                >
                  Total Perjalanan
                </button>
                <button
                  type="button"
                  aria-pressed={currentBasis === 'per_person'}
                  onClick={() =>
                    onUpdateField('budget', {
                      basis: 'per_person',
                      status: currentBudgetVal > 0 ? 'known' : prefs.budget?.status || 'unknown',
                    })
                  }
                  className={`min-h-[40px] rounded-pill px-3 py-1 text-xs font-semibold transition-all ${
                    currentBasis === 'per_person'
                      ? 'border border-ocean bg-ice text-ocean'
                      : 'border border-line bg-paper text-body hover:text-ocean'
                  }`}
                >
                  Per Orang
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    if (field === 'companions' || question.inputType === 'companions') {
      const options = question.options?.length
        ? question.options
        : [
            { value: 'sendiri', label: 'Sendiri', description: '1 orang' },
            { value: 'pasangan', label: 'Pasangan', description: '2 orang' },
            { value: 'teman', label: 'Teman', description: 'Bersama teman' },
            { value: 'keluarga', label: 'Keluarga', description: 'Bersama keluarga' },
            { value: 'rombongan', label: 'Rombongan', description: 'Grup besar' },
          ]

      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {options.map((item) => {
              const lower = item.value.toLowerCase()
              const normalizedGroup = lower.includes('sendiri') || lower.includes('solo')
                ? 'sendiri'
                : lower.includes('pasang')
                  ? 'pasangan'
                  : lower.includes('keluarga')
                    ? 'keluarga'
                    : lower.includes('rombongan') || lower.includes('grup')
                      ? 'rombongan'
                      : 'teman'
              const active = prefs.travelGroup?.value === normalizedGroup
              const defaultPax = normalizedGroup === 'sendiri' ? 1 : normalizedGroup === 'pasangan' ? 2 : normalizedGroup === 'keluarga' ? 4 : normalizedGroup === 'rombongan' ? 8 : 3
              return (
                <button
                  key={`${item.value}-${item.label}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onUpdateField('travelGroup', { value: normalizedGroup })
                    if (normalizedGroup === 'sendiri') onUpdateField('travellers', { value: 1 })
                    else if (normalizedGroup === 'pasangan') onUpdateField('travellers', { value: 2 })
                    else if (!prefs.travellers?.value) onUpdateField('travellers', { value: defaultPax })
                  }}
                  className={`pressable flex items-center justify-between gap-2 rounded-card border p-3.5 text-left transition-all ${
                    active
                      ? 'border-ocean bg-ice text-navy'
                      : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                  }`}
                >
                  <div>
                    <span className="block text-sm font-medium text-navy">{item.label}</span>
                    {item.description ? <span className="mt-0.5 block text-[0.72rem] text-muted">{item.description}</span> : null}
                  </div>
                  {active ? <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" /> : null}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-paper p-4">
            <div>
              <p className="text-sm font-medium text-navy">Jumlah peserta yang berangkat</p>
              <p className="text-xs text-muted">Total peserta termasuk kamu</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const cur = prefs.travellers?.value || 2
                  if (cur > 1) onUpdateField('travellers', { value: cur - 1 })
                }}
                className="pressable flex h-11 w-11 items-center justify-center rounded-btn border border-line bg-paper text-ocean hover:bg-ice"
                aria-label="Kurangi jumlah orang"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-8 text-center text-sm font-bold text-ocean">
                {prefs.travellers?.value || 1}
              </span>
              <button
                type="button"
                onClick={() => {
                  const cur = prefs.travellers?.value || 1
                  if (cur < 15) onUpdateField('travellers', { value: cur + 1 })
                }}
                className="pressable flex h-11 w-11 items-center justify-center rounded-btn border border-line bg-paper text-ocean hover:bg-ice"
                aria-label="Tambah jumlah orang"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )
    }

    if (field === 'interests' || question.inputType === 'multi') {
      const isCustom = field === 'custom'
      const currentValues = isCustom
        ? (Array.isArray(customAnswers[question.id]) ? customAnswers[question.id] : [])
        : (prefs.interests?.value || [])

      return (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {question.options.map((opt) => {
            const active = currentValues.includes(opt.value)
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  const next = active ? currentValues.filter((item) => item !== opt.value) : [...currentValues, opt.value]
                  if (isCustom) {
                    onCustomAnswer(question.id, question.title, next)
                  } else {
                    onUpdateField('interests', { value: next })
                  }
                }}
                className={`pressable flex flex-col justify-between rounded-card border p-3.5 text-left transition-all ${
                  active
                    ? 'border-ocean bg-ice text-navy'
                    : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-navy">{opt.label}</span>
                  {active ? <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" /> : null}
                </div>
                {opt.description ? <span className="mt-1 text-[0.72rem] text-muted">{opt.description}</span> : null}
              </button>
            )
          })}
        </div>
      )
    }

    if (question.inputType === 'text') {
      const value = typeof customAnswers[question.id] === 'string' ? customAnswers[question.id] : ''
      return (
        <div className="space-y-3">
          {question.options?.length ? (
            <div className="flex flex-wrap gap-2">
              {question.options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onCustomAnswer(question.id, question.title, opt.label)}
                  className={`pressable rounded-pill border px-3 py-1.5 text-xs transition-all ${
                    value === opt.label
                      ? 'border-ocean bg-ice text-ocean'
                      : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}
          <div>
            <label htmlFor={customInputId} className="sr-only">
              {question.title}
            </label>
            <textarea
              id={customInputId}
              rows={3}
              value={value}
              placeholder={question.placeholder || 'Tuliskan jawaban singkatmu di sini...'}
              onChange={(event) => onCustomAnswer(question.id, question.title, event.target.value)}
              className="field resize-y text-sm"
            />
          </div>
        </div>
      )
    }

    // Single select (travelStyle, transport, accommodation, or custom single)
    const isCustom = field === 'custom'
    const fieldKey = field === 'travelStyle' ? 'travelStyle' : field
    const currentSingle = isCustom ? customAnswers[question.id] : prefs[fieldKey]?.value

    return (
      <div className="space-y-2.5">
        {question.options.map((opt) => {
          const active = currentSingle === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (isCustom) {
                  onCustomAnswer(question.id, question.title, opt.value, opt.label)
                } else {
                  onUpdateField(fieldKey, { value: opt.value })
                }
              }}
              className={`pressable flex w-full items-center justify-between rounded-card border p-4 text-left transition-all ${
                active
                  ? 'border-ocean bg-ice text-navy'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              <div className="min-w-0">
                <span className="block text-sm font-semibold text-navy sm:text-base">{opt.label}</span>
                {opt.description ? <p className="mt-0.5 text-xs text-muted">{opt.description}</p> : null}
              </div>
              {active ? <Check aria-hidden="true" className="ml-3 h-5 w-5 shrink-0 text-ocean" /> : null}
            </button>
          )
        })}
      </div>
    )
  }

  const HeadingTag = headingLevel === 'h1' ? 'h1' : 'h2'

  return (
    <fieldset className="space-y-6 animate-rise">
      <legend className="sr-only">{question.title}</legend>
      <div className="text-center sm:text-left">
        {question.contextReason ? (
          <p className="inline-flex items-center gap-1.5 rounded-pill border border-ocean/25 bg-ice px-3 py-1 text-[0.72rem] font-medium text-ocean">
            <Sparkles aria-hidden="true" className="h-3 w-3" />
            <span>{question.contextReason}</span>
          </p>
        ) : null}
        <HeadingTag className="mt-3 font-display text-2xl font-normal leading-tight text-navy sm:text-3xl">
          {question.title}
        </HeadingTag>
        <p className="mt-2 text-sm leading-relaxed text-body sm:text-base">{question.subtitle}</p>
      </div>

      <div>{renderControl()}</div>

      {error ? (
        <div id={questionErrorId} className="pt-1">
          <InlineError>{error}</InlineError>
        </div>
      ) : null}
    </fieldset>
  )
}
