import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'
import { useAuth } from '../features/auth/AuthContext'
import { extractOAuthCallbackParams, formatGoogleAuthError, sanitizeReturnTo } from '../lib/authHelpers'

export default function LoginPage() {
  const { user, signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Ambil & validasi returnTo dari search params agar selalu same-origin
  const searchParams = new URLSearchParams(location.search)
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'), '/rencana')

  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(() => {
    if (location.state?.authError) return location.state.authError
    const oauthParams = extractOAuthCallbackParams(location.search, location.hash)
    if (oauthParams.error || oauthParams.errorCode || oauthParams.errorDescription) {
      return formatGoogleAuthError(oauthParams)
    }
    return ''
  })
  const [successMsg, setSuccessMsg] = useState('')

  const isBusy = loading || googleLoading

  // Bersihkan parameter error OAuth di URL bila ada agar tidak terulang saat refresh
  useEffect(() => {
    const oauthParams = extractOAuthCallbackParams(location.search, location.hash)
    if (oauthParams.error || oauthParams.errorCode || oauthParams.errorDescription) {
      const cleanUrl = `${location.pathname}?returnTo=${encodeURIComponent(returnTo)}`
      window.history.replaceState(window.history.state, '', cleanUrl)
    }
  }, [location.hash, location.pathname, location.search, returnTo])

  // Jika sudah ada sesi aktif, otomatis arahkan ke returnTo
  useEffect(() => {
    if (user) {
      navigate(returnTo, { replace: true })
    }
  }, [user, returnTo, navigate])

  const handleEmailSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (!email || !email.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.')
      return
    }
    if (!password || password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail(email, password, { full_name: fullName })
        if (res?.data?.session) {
          navigate(returnTo, { replace: true })
        } else {
          setSuccessMsg('Pendaftaran berhasil! Silakan periksa email Anda untuk verifikasi atau masuk langsung.')
        }
      } else {
        await signInWithEmail(email, password)
        navigate(returnTo, { replace: true })
      }
    } catch (err) {
      setErrorMsg(err.message || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setErrorMsg('')
    setSuccessMsg('')
    setGoogleLoading(true)
    try {
      await signInWithGoogle(returnTo)
    } catch (err) {
      setErrorMsg(err.message || 'Gagal masuk dengan Google.')
      setGoogleLoading(false)
    }
  }

  const handleQuickDemo = async () => {
    setErrorMsg('')
    setLoading(true)
    try {
      await signInWithEmail('traveler@nusatrip.ai', 'password123')
      navigate(returnTo, { replace: true })
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="amber-glow-container relative flex min-h-[calc(100dvh-65px)] flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 animate-glow-pulse" aria-hidden="true" />
      <div className="amber-radial-2 animate-glow-pulse" aria-hidden="true" />
      <div className="amber-radial-3" aria-hidden="true" />

      <div className="relative z-10 mx-auto w-full max-w-md">
        {/* Tombol Kembali ke Beranda */}
        <div className="mb-6">
          <Link
            to="/"
            className="pressable inline-flex min-h-11 items-center gap-2 text-sm text-body hover:text-ocean transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke beranda</span>
          </Link>
        </div>

        {/* Card Kontainer Login */}
        <div className="relative overflow-hidden rounded-panel border border-line bg-paper p-6 sm:p-8 shadow-panel">
          {/* Header Editorial */}
          <div className="text-center">
            <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-navy">
              Mulai perjalananmu.
            </h1>
            <p className="mt-3 font-sans text-sm sm:text-[0.95rem] leading-relaxed text-body">
              Masuk untuk menyimpan rencana perjalanan dan mendapatkan rekomendasi yang sesuai denganmu.
            </p>
          </div>

          {/* Feedback Pesan Error / Sukses */}
          {errorMsg ? (
            <div
              role="alert"
              className="mt-5 flex items-start gap-3 rounded-btn border border-danger/30 bg-danger-soft p-3.5 text-xs sm:text-sm text-danger"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-danger mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {successMsg ? (
            <div
              role="status"
              className="mt-5 flex items-start gap-3 rounded-btn border border-success/30 bg-success-soft p-3.5 text-xs sm:text-sm text-success"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success mt-0.5" />
              <span>{successMsg}</span>
            </div>
          ) : null}

          {/* 1. Continue with Google */}
          <div className="mt-6">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isBusy}
              className="pressable flex w-full min-h-[48px] items-center justify-center gap-3 rounded-btn border border-line bg-paper px-4 py-3 text-sm font-medium text-navy transition-colors duration-180 hover:border-ocean hover:bg-ice active:scale-[0.98] disabled:opacity-50"
            >
              {googleLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-navy/30 border-t-ocean" />
                  <span>Menghubungkan ke Google...</span>
                </span>
              ) : (
                <>
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.2 8.9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.6h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.9z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.7c-.2-.7-.4-1.5-.4-2.7s.1-2 .4-2.7L1.6 6.4C.6 8.3 0 10.1 0 12s.6 3.7 1.6 5.6l3.7-2.9z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.2-6.7-5.3L1.6 16C3.5 19.8 7.4 23 12 23z"
                    />
                  </svg>
                  <span>Lanjutkan dengan Google</span>
                </>
              )}
            </button>
          </div>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-line" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-paper px-3 font-sans text-muted">atau dengan email</span>
            </div>
          </div>

          {/* Tab Mode: Masuk / Daftar */}
          <div className="flex rounded-control border border-line bg-subtle p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('signin')
                setErrorMsg('')
              }}
              className={`flex-1 rounded-[8px] py-1.5 text-xs font-semibold transition-colors duration-180 ${
                mode === 'signin'
                  ? 'bg-ice text-ocean shadow-hair'
                  : 'text-body hover:text-ocean'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup')
                setErrorMsg('')
              }}
              className={`flex-1 rounded-[8px] py-1.5 text-xs font-semibold transition-colors duration-180 ${
                mode === 'signup'
                  ? 'bg-ice text-ocean shadow-hair'
                  : 'text-body hover:text-ocean'
              }`}
            >
              Daftar akun
            </button>
          </div>

          {/* 2. Continue with Email Form */}
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === 'signup' ? (
              <div>
                <label htmlFor="fullname" className="block text-xs font-medium text-body mb-1.5">
                  Nama lengkap
                </label>
                <input
                  id="fullname"
                  name="fullname"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama Anda"
                  className="field"
                />
              </div>
            ) : null}

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-body mb-1.5">
                Alamat email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-body mb-1.5">
                Kata sandi
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                enterKeyHint="done"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="field"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="pressable mt-2 flex w-full min-h-[46px] items-center justify-center rounded-btn bg-action px-4 py-3 text-sm font-semibold text-canvas hover:bg-action-hover active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-canvas/30 border-t-canvas" />
                  <span>Memproses...</span>
                </span>
              ) : (
                <span>{mode === 'signup' ? 'Daftar dan lanjutkan' : 'Masuk sekarang'}</span>
              )}
            </button>
          </form>

          {/* Petunjuk akun demo pengujian cepat */}
          <div className="mt-6 rounded-btn border border-line bg-ice p-3 text-center">
            <p className="text-[0.72rem] text-body">
              Mode Pratinjau / Pengujian Pengembang aktif.
            </p>
            <button
              type="button"
              onClick={handleQuickDemo}
              className="inline-flex min-h-11 items-center mt-1.5 text-xs font-medium text-ocean hover:text-navy underline"
            >
              Gunakan Akun Demo Pengujian Cepat
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
