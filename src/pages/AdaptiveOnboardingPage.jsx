import { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  MapPin,
  Calendar,
  Wallet,
  Users,
  Heart,
  Sparkles,
  Edit2,
  Plus,
  Minus,
} from 'lucide-react'
import {
  extractPreferences,
  getActiveQuestions,
} from '../services/adaptiveExtractor'
import { tripService } from '../services/tripService'
import { adaptivePreferences } from '../services/aiPlanningAdapter'
import { usePlanningExtraction } from '../hooks/usePlanningExtraction'
import { ai } from '../services/ai'
import PlanningExtractionStatus from '../components/PlanningExtractionStatus'

const STORAGE_ONBOARDING_KEY = 'nusatrip:onboarding-prefs'

export default function AdaptiveOnboardingPage() {
  const location = useLocation()
  const navigate = useNavigate()

  // Ambil prompt dari query string jika ada
  const searchParams = new URLSearchParams(location.search)
  const initialPrompt = searchParams.get('prompt') || ''

  const [promptInput, setPromptInput] = useState(() => initialPrompt || '')
  const [activePrompt, setActivePrompt] = useState(() => initialPrompt || '')
  const [isEditingPrompt, setIsEditingPrompt] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  // Inisialisasi state preferensi
  const [prefs, setPrefs] = useState(() => {
    // Coba baca dari sessionStorage
    try {
      const saved = window.sessionStorage.getItem(STORAGE_ONBOARDING_KEY)
      if (saved) return JSON.parse(saved)
    } catch {
      // Abaikan
    }
    // Jika ada prompt teks dari chat awal, ekstrak
    return { ...extractPreferences(initialPrompt), rawPrompt: initialPrompt }
  })

  const extraction = usePlanningExtraction(activePrompt)
  const edited = useRef(new Set())
  useEffect(() => {
    if (!extraction.data) return
    const next = adaptivePreferences(extraction.data, { ...extractPreferences(''), rawPrompt: activePrompt })
    setPrefs((current) => ({ ...current, ...Object.fromEntries(Object.entries(next).filter(([key]) => !edited.current.has(key))) }))
  }, [extraction.data, activePrompt])

  const handleAnalyzePrompt = async (textToAnalyze) => {
    const text = (typeof textToAnalyze === 'string' ? textToAnalyze : promptInput).trim()
    if (!text) return
    setIsAnalyzing(true)
    setPromptInput(text)
    setActivePrompt(text)

    // 1. Ekstraksi lokal cepat (optimistic update untuk respons instan)
    const localResult = extractPreferences(text)
    const localPatch = adaptivePreferences(localResult, { ...extractPreferences(''), rawPrompt: text })
    setPrefs((current) => ({
      ...current,
      rawPrompt: text,
      ...Object.fromEntries(Object.entries(localPatch).filter(([, v]) => v?.status === 'known'))
    }))
    setIsEditingPrompt(false)
    setCurrentStep(0)

    // 2. Ekstraksi mendalam via Supabase AI Edge Function
    try {
      const aiData = await ai.extractPreferences({ text })
      if (aiData) {
        const aiPatch = adaptivePreferences(aiData, { ...extractPreferences(''), rawPrompt: text })
        setPrefs((current) => ({
          ...current,
          ...Object.fromEntries(Object.entries(aiPatch).filter(([k, v]) => !edited.current.has(k) && v?.status === 'known'))
        }))
      }
    } catch (err) {
      console.warn('AI extraction remote warning:', err.message)
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Simpan setiap perubahan ke sessionStorage
  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_ONBOARDING_KEY, JSON.stringify(prefs))
    } catch {
      // Abaikan
    }
  }, [prefs])

  // Hitung daftar pertanyaan aktif yang masih perlu dijawab
  const activeQuestions = useMemo(() => {
    return getActiveQuestions(prefs)
  }, [prefs])

  // Current step index (0 to activeQuestions.length; length means Review screen)
  const [currentStep, setCurrentStep] = useState(0)

  // Pastikan currentStep tidak keluar dari jangkauan jika jumlah pertanyaan aktif berkurang
  useEffect(() => {
    if (currentStep > activeQuestions.length) {
      setCurrentStep(activeQuestions.length)
    }
  }, [activeQuestions.length, currentStep])

  const isReviewScreen = currentStep >= activeQuestions.length
  const currentQuestion = !isReviewScreen ? activeQuestions[currentStep] : null

  // Helper untuk update state preferensi
  const updatePref = (field, updates) => {
    edited.current.add(field)
    setPrefs((prev) => {
      const current = prev[field] || {}
      return {
        ...prev,
        [field]: {
          ...current,
          ...updates,
          status: 'known',
        },
      }
    })
  }

  // Navigasi lanjut
  const handleNext = () => {
    if (currentStep < activeQuestions.length) {
      setCurrentStep((prev) => prev + 1)
      window.scrollTo(0, 0)
    }
  }

  // Navigasi kembali
  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1)
      window.scrollTo(0, 0)
    } else {
      navigate('/')
    }
  }

  // Navigasi lompat ke pertanyaan tertentu dari layar Review
  const handleEditFromReview = (questionId) => {
    edited.current.add(questionId)
    // Reset status field menjadi unknown agar muncul kembali
    setPrefs((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        status: 'unknown',
      },
    }))
    // Temukan index pertanyaan baru
    setTimeout(() => {
      setCurrentStep(0)
    }, 50)
  }

  // Tombol Submit dari Review Screen -> Menuju ke Rekomendasi
  const handleFinalSubmit = () => {
    // Format preferensi menjadi objek standar untuk recommendation engine & trip builder
    const travellers = prefs.travellers?.value || (prefs.travelGroup?.value === 'pasangan' ? 2 : 1)
    const days = prefs.duration?.value || 3
    const basis = prefs.budget?.basis || 'total'
    const standardPrefs = {
      origin: prefs.origin?.value || 'Jakarta',
      destinationId: prefs.destination?.value || null,
      days,
      budget: (prefs.budget?.value || 3000000) * (basis.includes('per_person') ? travellers : 1) * (basis.includes('per_day') ? days : 1),
      travellers,
      interests: prefs.interests?.value?.length ? prefs.interests.value : ['pantai', 'alam'],
      travelStyle: prefs.travelStyle?.value || 'seimbang',
      transport: prefs.transport?.value || 'sewa',
      dates: prefs.dates?.value || null,
      companions: prefs.travelGroup?.value || null,
      accommodation: prefs.accommodation?.value || null,
      promptText: prefs.rawPrompt || '',
    }

    // Simpan ke draf tripService
    tripService.writeDraft(standardPrefs)

    // Arahkan ke /rekomendasi
    navigate('/rekomendasi')
  }

  // Menghitung progress persentase
  const totalSteps = activeQuestions.length + 1 // + 1 untuk Review
  const progressPercent = Math.min(100, Math.round(((currentStep + 1) / totalSteps) * 100))

  return (
    <div className="amber-glow-container relative min-h-[calc(100dvh-65px)] flex flex-col justify-between py-6 px-4 sm:px-6 lg:px-8">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 animate-glow-pulse" aria-hidden="true" />
      <div className="amber-radial-2 animate-glow-pulse" aria-hidden="true" />
      <div className="amber-radial-3" aria-hidden="true" />

      {/* TOP BAR: Navigation, Progress Indicator, Exit */}
      <header className="relative z-20 mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between gap-4 py-2">
          <button
            type="button"
            onClick={handleBack}
            className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-btn border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-body hover:bg-ice hover:text-navy"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{currentStep === 0 ? 'Beranda' : 'Kembali'}</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="font-sans text-xs font-semibold uppercase tracking-wider text-ocean">
              {isReviewScreen ? 'Tinjauan Akhir' : `Langkah ${currentStep + 1} dari ${activeQuestions.length}`}
            </span>
          </div>

          <Link
            to="/"
            className="pressable min-h-11 rounded-btn border border-line bg-paper px-3 py-1.5 text-xs text-muted hover:text-ocean"
          >
            Keluar
          </Link>
        </div>

        {/* Progress Bar Duolingo-style */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-sky transition-[width] duration-300 ease-natural"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* CENTER CONTENT: Dynamic Question or Final Review */}
      <main className="relative z-10 mx-auto my-auto w-full max-w-2xl py-8">
        <PlanningExtractionStatus {...extraction} />

        {/* Kotak Prompt / Cerita Rencana AI */}
        {(!prefs.rawPrompt || isEditingPrompt) ? (
          <div className="mb-8 rounded-panel border-2 border-ocean/30 bg-paper p-5 sm:p-6 shadow-soft animate-rise">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-btn bg-ice text-ocean">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h2 className="font-sans text-sm font-bold text-navy">
                  Ceritakan Liburan Impianmu ke Asisten AI
                </h2>
              </div>
              <span className="rounded-control border border-ocean/30 bg-ice px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-ocean">
                AI Planner
              </span>
            </div>
            <p className="text-xs text-body leading-relaxed mb-3">
              Tuliskan tujuan, lama liburan, rombongan, atau anggaran dengan gayamu sendiri. Asisten AI NusaTrip akan menganalisisnya dan otomatis menyesuaikan pertanyaan di bawah.
            </p>
            <textarea
              id="onboarding-prompt-input"
              rows={3}
              maxLength={2000}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Contoh: Mau liburan 4 hari ke Bali bareng teman 3 orang dari Surabaya, budget 6 juta, suka pantai dan kuliner..."
              className="field resize-none text-sm w-full"
            />
            {/* Quick Inspiration Chips */}
            <div className="mt-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-wider text-muted mb-1.5">
                Inspirasi cepat:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Eksplorasi Pulau Dewata 4 hari bareng teman 3 orang dari Surabaya budget 6jt',
                  'Akhir pekan santai di Jogja 3 hari berdua naik kereta',
                  'Petualangan alam Bromo & Ijen 3 hari dari Malang',
                  'Wisata keluarga ke Flores & Komodo 5 hari dari Jakarta',
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setPromptInput(chip)
                      handleAnalyzePrompt(chip)
                    }}
                    className="pressable rounded-pill border border-line bg-ice px-2.5 py-1 text-[0.72rem] text-body hover:border-ocean hover:text-navy transition-all"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
              <span className="text-[0.72rem] text-muted">
                {promptInput.length}/2000 karakter
              </span>
              <div className="flex items-center gap-2">
                {prefs.rawPrompt ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingPrompt(false)}
                    className="pressable rounded-btn border border-line px-3 py-1.5 text-xs text-muted hover:text-navy"
                  >
                    Batal
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={!promptInput.trim() || isAnalyzing}
                  onClick={() => handleAnalyzePrompt(promptInput)}
                  className="pressable inline-flex min-h-[40px] items-center gap-2 rounded-btn bg-action px-4 py-2 text-xs font-semibold text-canvas hover:bg-action-hover disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isAnalyzing ? 'Menganalisis...' : 'Analisis & Sesuaikan Pertanyaan'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-6 rounded-btn border border-line bg-ice p-3 sm:px-4 sm:py-2.5 text-xs text-body flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-rise">
            <div className="flex items-center gap-2 overflow-hidden text-ellipsis">
              <Sparkles className="h-4 w-4 shrink-0 text-ocean" />
              <span className="truncate">
                Rencana awal: <span className="text-navy italic">"{prefs.rawPrompt}"</span>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <span className="font-medium text-ocean text-[0.7rem] uppercase tracking-wider">
                Adaptif
              </span>
              <button
                type="button"
                onClick={() => {
                  setPromptInput(prefs.rawPrompt || '')
                  setIsEditingPrompt(true)
                }}
                className="pressable inline-flex items-center gap-1 rounded-control border border-line bg-paper px-2.5 py-1 text-[0.7rem] font-medium text-navy hover:border-ocean hover:text-ocean"
                title="Sunting cerita dan analisis ulang dengan AI"
              >
                <Edit2 className="h-3 w-3" />
                <span>Ubah cerita</span>
              </button>
            </div>
          </div>
        )}

        {/* 1. REVIEW SCREEN */}
        {isReviewScreen ? (
          <div className="space-y-6 animate-rise">
            <div className="text-center">
              <span className="eyebrow mx-auto">Siap untuk petualangan</span>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl font-normal text-navy">
                Periksa rencana perjalananmu
              </h1>
              <p className="mt-2 text-sm text-body">
                Pastikan seluruh preferensi di bawah sudah sesuai sebelum kami menyusun rekomendasi terbaik.
              </p>
            </div>

            <div className="overflow-hidden rounded-panel border border-line bg-paper p-5 sm:p-7 shadow-soft space-y-4">
              {/* Item: Destinasi */}
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
                    <Compass className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted">Destinasi Pilihan</p>
                    <p className="text-sm font-medium text-navy">
                      {prefs.destination?.label ||
                        (prefs.destination?.value ? 'Destinasi Terpilih' : 'Terbuka untuk Rekomendasi')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleEditFromReview('destination')}
                  className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
                  aria-label="Ubah destinasi"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
              </div>

              {/* Item: Titik Berangkat */}
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted">Kota Keberangkatan</p>
                    <p className="text-sm font-medium text-navy">{prefs.origin?.value || 'Jakarta'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleEditFromReview('origin')}
                  className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
                  aria-label="Ubah kota keberangkatan"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
              </div>

              {/* Item: Durasi */}
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted">Durasi Perjalanan</p>
                    <p className="text-sm font-medium text-navy">{prefs.duration?.value || 3} Hari</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleEditFromReview('duration')}
                  className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
                  aria-label="Ubah durasi"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
              </div>

              {/* Item: Anggaran */}
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted">Estimasi Anggaran</p>
                    <p className="text-sm font-medium text-navy">
                      Rp {(prefs.budget?.value || 3000000).toLocaleString('id-ID')}
                      <span className="text-xs text-muted ml-1.5">
                        ({prefs.budget?.basis === 'per_person' ? 'per orang' : 'total perjalanan'})
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleEditFromReview('budget')}
                  className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
                  aria-label="Ubah anggaran"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
              </div>

              {/* Item: Peserta */}
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted">Rekan & Jumlah Peserta</p>
                    <p className="text-sm font-medium text-navy">
                      {prefs.travellers?.value || 1} orang
                      {prefs.travelGroup?.value ? ` (${prefs.travelGroup.value})` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleEditFromReview('companions')}
                  className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
                  aria-label="Ubah peserta"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
              </div>

              {/* Item: Minat */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-btn bg-ice text-ocean">
                    <Heart className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted">Minat Wisata</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {prefs.interests?.value?.length ? (
                        prefs.interests.value.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-control bg-ice border border-line px-2.5 py-0.5 text-[0.7rem] font-medium text-ocean capitalize"
                          >
                            {tag}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-navy">Pantai & Alam</span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleEditFromReview('interests')}
                  className="pressable min-h-11 min-w-11 p-1.5 text-xs text-ocean hover:text-navy"
                  aria-label="Ubah minat"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* CTA Utama Review */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="pressable flex w-full min-h-[52px] items-center justify-center gap-2 rounded-btn bg-action px-6 py-3.5 text-base font-semibold text-canvas hover:bg-action-hover active:scale-[0.98]"
              >
                <span>Temukan perjalanan saya</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
              </button>
            </div>
          </div>
        ) : (
          /* 2. DYNAMIC QUESTION SCREEN */
          currentQuestion && (
            <div key={currentQuestion.id} className="space-y-6 animate-rise">
              <div className="text-center">
                <h1 className="font-display text-2xl sm:text-4xl font-normal text-navy">
                  {currentQuestion.title}
                </h1>
                <p className="mt-2.5 text-sm sm:text-base text-body max-w-lg mx-auto">
                  {currentQuestion.subtitle}
                </p>
              </div>

              {/* Render Question Input Controls */}
              <div className="mt-6">
                {/* QUESTION A: DESTINATION */}
                {currentQuestion.id === 'destination' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() =>
                        updatePref('destination', {
                          value: null,
                          destinationId: null,
                          label: 'Belum menentukan (Cari rekomendasi)',
                        })
                      }
                      className={`pressable flex w-full items-center justify-between rounded-card border p-4 text-left transition-all ${
                        prefs.destination?.value === null && prefs.destination?.status === 'known'
                          ? 'border-ocean bg-ice text-navy'
                          : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                      }`}
                    >
                      <div>
                        <p className="font-medium text-sm sm:text-base text-navy">
                          Belum, bantu aku menemukan tempat
                        </p>
                        <p className="text-xs text-muted mt-0.5">
                          AI akan mencarikan destinasi terbaik sesuai minat dan budgetmu
                        </p>
                      </div>
                      {prefs.destination?.value === null && prefs.destination?.status === 'known' && (
                        <Check className="h-5 w-5 text-ocean" />
                      )}
                    </button>

                    <p className="text-xs text-muted pt-2 font-medium uppercase tracking-wider">
                      Atau pilih destinasi unggulan:
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'ubud-sawah', label: 'Bali' },
                        { id: 'labuan-bajo', label: 'Labuan Bajo' },
                        { id: 'wayag', label: 'Raja Ampat' },
                        { id: 'bromo', label: 'Gunung Bromo' },
                        { id: 'prambanan', label: 'Yogyakarta' },
                        { id: 'danau-toba', label: 'Danau Toba' },
                      ].map((item) => {
                        const isSelected = prefs.destination?.value === item.id
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              updatePref('destination', {
                                value: item.id,
                                destinationId: item.id,
                                label: item.label,
                              })
                            }
                            className={`pressable flex items-center justify-between rounded-btn border p-3.5 text-left transition-all ${
                              isSelected
                                ? 'border-ocean bg-ice text-navy'
                                : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                            }`}
                          >
                            <span className="text-sm font-medium">{item.label}</span>
                            {isSelected && <Check className="h-4 w-4 text-ocean" />}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* QUESTION B: ORIGIN */}
                {currentQuestion.id === 'origin' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {['Jakarta', 'Surabaya', 'Bandung', 'Denpasar', 'Medan', 'Yogyakarta', 'Semarang', 'Makassar'].map(
                        (city) => {
                          const isSelected = prefs.origin?.value === city
                          return (
                            <button
                              key={city}
                              type="button"
                              onClick={() => updatePref('origin', { value: city })}
                              className={`pressable flex items-center justify-between rounded-btn border p-3 text-left transition-all ${
                                isSelected
                                  ? 'border-ocean bg-ice text-navy'
                                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                              }`}
                            >
                              <span className="text-xs sm:text-sm font-medium">{city}</span>
                              {isSelected && <Check className="h-3.5 w-3.5 text-ocean" />}
                            </button>
                          )
                        }
                      )}
                    </div>
                    <div>
                      <label htmlFor="custom-origin" className="block text-xs text-muted mb-1.5">
                        Kota keberangkatan lainnya:
                      </label>
                      <input
                        id="custom-origin"
                        type="text"
                        placeholder="Contoh: Malang, Palembang, Balikpapan"
                        value={prefs.origin?.value || ''}
                        onChange={(e) => updatePref('origin', { value: e.target.value })}
                        className="field"
                      />
                    </div>
                  </div>
                )}

                {/* QUESTION C: DURATION */}
                {currentQuestion.id === 'duration' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { days: 1, label: 'One Day Trip', desc: '1 hari tanpa menginap' },
                      { days: 3, label: '2–3 Hari', desc: 'Cocok untuk liburan akhir pekan singkat' },
                      { days: 5, label: '4–5 Hari', desc: 'Jelajah santai dan eksplorasi lebih mendalam' },
                      { days: 7, label: '1 Minggu', desc: 'Petualangan pulau lengkap dan menyeluruh' },
                    ].map((opt) => {
                      const isSelected = prefs.duration?.value === opt.days
                      return (
                        <button
                          key={opt.days}
                          type="button"
                          onClick={() => updatePref('duration', { value: opt.days })}
                          className={`pressable flex flex-col justify-between rounded-card border p-4 text-left transition-all ${
                            isSelected
                              ? 'border-ocean bg-ice text-navy'
                              : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-base font-semibold text-navy">{opt.label}</span>
                            {isSelected && <Check className="h-4 w-4 text-ocean" />}
                          </div>
                          <p className="mt-1 text-xs text-muted">{opt.desc}</p>
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* QUESTION D: BUDGET */}
                {currentQuestion.id === 'budget' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { val: 1500000, label: '< Rp 2 Juta', desc: 'Hemat & ramah kantong' },
                        { val: 3500000, label: 'Rp 2 – 5 Juta', desc: 'Standar liburan nyaman' },
                        { val: 7500000, label: 'Rp 5 – 10 Juta', desc: 'Premium & fleksibel' },
                        { val: 15000000, label: '> Rp 10 Juta', desc: 'Eksklusif & resort mewah' },
                      ].map((opt) => {
                        const isSelected = prefs.budget?.value === opt.val
                        return (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => updatePref('budget', { value: opt.val, basis: prefs.budget?.basis || 'total' })}
                            className={`pressable flex flex-col justify-between rounded-card border p-4 text-left transition-all ${
                              isSelected
                                ? 'border-ocean bg-ice text-navy'
                                : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="text-base font-semibold text-navy">{opt.label}</span>
                              {isSelected && <Check className="h-4 w-4 text-ocean" />}
                            </div>
                            <p className="mt-1 text-xs text-muted">{opt.desc}</p>
                          </button>
                        )
                      })}
                    </div>

                    {/* Basis Toggle: Per Orang vs Total */}
                    <div className="rounded-card border border-line bg-subtle p-3 flex flex-wrap gap-3 items-center justify-between">
                      <span className="text-xs text-body">Hitung anggaran ini sebagai:</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => updatePref('budget', { basis: 'total' })}
                          className={`rounded-pill px-3 py-1 text-xs font-semibold transition-all ${
                            prefs.budget?.basis !== 'per_person'
                              ? 'bg-action text-canvas'
                              : 'bg-paper text-body hover:text-ocean'
                          }`}
                        >
                          Total Perjalanan
                        </button>
                        <button
                          type="button"
                          onClick={() => updatePref('budget', { basis: 'per_person' })}
                          className={`rounded-pill px-3 py-1 text-xs font-semibold transition-all ${
                            prefs.budget?.basis === 'per_person'
                              ? 'bg-action text-canvas'
                              : 'bg-paper text-body hover:text-ocean'
                          }`}
                        >
                          Per Orang
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* QUESTION E: TRAVEL COMPANIONS */}
                {currentQuestion.id === 'companions' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {[
                        { group: 'sendiri', label: 'Sendiri', pax: 1 },
                        { group: 'pasangan', label: 'Pasangan', pax: 2 },
                        { group: 'teman', label: 'Teman', pax: 3 },
                        { group: 'keluarga', label: 'Keluarga', pax: 4 },
                        { group: 'rombongan', label: 'Rombongan', pax: 8 },
                      ].map((item) => {
                        const isSelected = prefs.travelGroup?.value === item.group
                        return (
                          <button
                            key={item.group}
                            type="button"
                            onClick={() => {
                              updatePref('travelGroup', { value: item.group })
                              if (item.group === 'sendiri') updatePref('travellers', { value: 1 })
                              else if (item.group === 'pasangan') updatePref('travellers', { value: 2 })
                              else if (!prefs.travellers?.value) updatePref('travellers', { value: item.pax })
                            }}
                            className={`pressable flex items-center justify-between rounded-card border p-3.5 text-left transition-all ${
                              isSelected
                                ? 'border-ocean bg-ice text-navy'
                                : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                            }`}
                          >
                            <span className="text-sm font-medium">{item.label}</span>
                            {isSelected && <Check className="h-4 w-4 text-ocean" />}
                          </button>
                        )
                      })}
                    </div>

                    {/* Counter Jumlah Orang jika grup bukan sendiri/pasangan */}
                    <div className="rounded-card border border-line bg-paper p-4 flex flex-wrap gap-4 items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-navy">Berapa jumlah orang yang ikut?</p>
                        <p className="text-xs text-muted">Total peserta termasuk kamu</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            const cur = prefs.travellers?.value || 2
                            if (cur > 1) updatePref('travellers', { value: cur - 1 })
                          }}
                          className="pressable flex h-11 w-11 items-center justify-center rounded-btn border border-line bg-paper text-ocean hover:bg-ice"
                          aria-label="Kurangi jumlah orang"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold text-ocean">
                          {prefs.travellers?.value || 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = prefs.travellers?.value || 1
                            if (cur < 15) updatePref('travellers', { value: cur + 1 })
                          }}
                          className="pressable flex h-11 w-11 items-center justify-center rounded-btn border border-line bg-paper text-ocean hover:bg-ice"
                          aria-label="Tambah jumlah orang"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* QUESTION F: INTERESTS (MULTI SELECT) */}
                {currentQuestion.id === 'interests' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { id: 'alam', label: 'Alam', desc: 'Hutan & danau' },
                      { id: 'pantai', label: 'Pantai', desc: 'Pasir & laut' },
                      { id: 'kuliner', label: 'Kuliner', desc: 'Cita rasa lokal' },
                      { id: 'budaya', label: 'Budaya', desc: 'Candi & tradisi' },
                      { id: 'sejarah', label: 'Sejarah', desc: 'Situs bersejarah' },
                      { id: 'petualangan', label: 'Petualangan', desc: 'Trek & diving' },
                      { id: 'relaksasi', label: 'Relaksasi', desc: 'Spa & santai' },
                      { id: 'wisata_keluarga', label: 'Keluarga', desc: 'Ramah anak' },
                    ].map((opt) => {
                      const cur = prefs.interests?.value || []
                      const isSelected = cur.includes(opt.id)
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const next = isSelected ? cur.filter((i) => i !== opt.id) : [...cur, opt.id]
                            updatePref('interests', { value: next })
                          }}
                          className={`pressable flex flex-col justify-between rounded-card border p-3.5 text-left transition-all ${
                            isSelected
                              ? 'border-ocean bg-ice text-navy'
                              : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-sm font-semibold text-navy">{opt.label}</span>
                            {isSelected && <Check className="h-4 w-4 text-ocean" />}
                          </div>
                          <span className="text-[0.7rem] text-muted mt-1">{opt.desc}</span>
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* QUESTION G: TRAVEL STYLE */}
                {currentQuestion.id === 'style' && (
                  <div className="space-y-3">
                    {[
                      { id: 'santai', label: 'Santai, tidak terburu-buru', desc: '1–2 tempat per hari dengan waktu rehat luang' },
                      { id: 'seimbang', label: 'Seimbang', desc: 'Perpaduan seimbang antara petualangan dan waktu santai' },
                      { id: 'padat', label: 'Padat, ingin mengunjungi banyak tempat', desc: 'Itinerary maksimal dari fajar hingga malam' },
                    ].map((opt) => {
                      const isSelected = prefs.travelStyle?.value === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePref('travelStyle', { value: opt.id })}
                          className={`pressable flex items-center justify-between rounded-card border p-4 text-left transition-all ${
                            isSelected
                              ? 'border-ocean bg-ice text-navy'
                              : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                          }`}
                        >
                          <div>
                            <span className="text-sm sm:text-base font-semibold text-navy">{opt.label}</span>
                            <p className="text-xs text-muted mt-0.5">{opt.desc}</p>
                          </div>
                          {isSelected && <Check className="h-5 w-5 text-ocean shrink-0 ml-3" />}
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* QUESTION H: TRANSPORTATION */}
                {currentQuestion.id === 'transport' && (
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: 'pribadi', label: 'Kendaraan Pribadi' },
                      { id: 'motor', label: 'Sepeda Motor' },
                      { id: 'sewa', label: 'Mobil Sewaan / Rental' },
                      { id: 'umum', label: 'Transportasi Umum (Kereta/Bus)' },
                      { id: 'pesawat', label: 'Pesawat Terbang' },
                      { id: 'belum_tahu', label: 'Belum Menentukan' },
                    ].map((opt) => {
                      const isSelected = prefs.transport?.value === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePref('transport', { value: opt.id })}
                          className={`pressable flex items-center justify-between rounded-card border p-3.5 text-left transition-all ${
                            isSelected
                              ? 'border-ocean bg-ice text-navy'
                              : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                          }`}
                        >
                          <span className="text-xs sm:text-sm font-medium">{opt.label}</span>
                          {isSelected && <Check className="h-4 w-4 text-ocean shrink-0" />}
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* QUESTION I: ACCOMMODATION */}
                {currentQuestion.id === 'accommodation' && (
                  <div className="space-y-3">
                    {[
                      { id: 'ya', label: 'Ya, perlu penginapan', desc: 'Kami rekomendasikan hotel atau resort yang pas' },
                      { id: 'tidak', label: 'Tidak, pulang di hari yang sama', desc: 'Perjalanan satu hari langsung kembali' },
                      { id: 'belum_tahu', label: 'Belum tahu', desc: 'Tentukan nanti saat itinerary selesai' },
                    ].map((opt) => {
                      const isSelected = prefs.accommodation?.value === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePref('accommodation', { value: opt.id })}
                          className={`pressable flex items-center justify-between rounded-card border p-4 text-left transition-all ${
                            isSelected
                              ? 'border-ocean bg-ice text-navy'
                              : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
                          }`}
                        >
                          <div>
                            <span className="text-sm sm:text-base font-semibold text-navy">{opt.label}</span>
                            <p className="text-xs text-muted mt-0.5">{opt.desc}</p>
                          </div>
                          {isSelected && <Check className="h-5 w-5 text-ocean shrink-0 ml-3" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </main>

      {/* BOTTOM ACTION BAR */}
      {!isReviewScreen && (
        <footer className="relative z-20 mx-auto w-full max-w-2xl pt-4">
          <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
            {!currentQuestion?.isRequired ? (
              <button
                type="button"
                onClick={handleNext}
                className="pressable min-h-11 text-xs sm:text-sm font-medium text-muted hover:text-ocean"
              >
                Lewati pertanyaan ini
              </button>
            ) : (
              <span className="text-xs text-muted">* Pertanyaan wajib</span>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-btn bg-action px-6 py-3 text-sm font-semibold text-canvas hover:bg-action-hover active:scale-[0.98]"
            >
              <span>{currentStep === activeQuestions.length - 1 ? 'Lihat ringkasan' : 'Lanjut'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </footer>
      )}
    </div>
  )
}
