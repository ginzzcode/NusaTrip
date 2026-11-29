import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import { useAuth } from '../features/auth/useAuth'
import { isDemoAuthEnabled } from '../services/authService'
import { extractOAuthCallbackParams, formatGoogleAuthError, sanitizeReturnTo } from '../lib/authHelpers'

export default function LoginPage() {
  const { user, signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const searchParams = new URLSearchParams(location.search)
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'), '/rencana')

  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
  const showDemoAuth = isDemoAuthEnabled()

  useEffect(() => {
    const oauthParams = extractOAuthCallbackParams(location.search, location.hash)
    if (oauthParams.error || oauthParams.errorCode || oauthParams.errorDescription) {
      const cleanUrl = `${location.pathname}?returnTo=${encodeURIComponent(returnTo)}`
      window.history.replaceState(window.history.state, '', cleanUrl)
    }
  }, [location.hash, location.pathname, location.search, returnTo])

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
    if (!showDemoAuth) return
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
    <section className="page-view active" data-route="/login" data-access="public" data-page-name="LoginPage">
      <div className="mx-auto max-w-[960px]">
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-coffee hover:text-cafe-noir"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Kembali ke beranda</span>
          </Link>
        </div>

        <div className="grid-2 items-stretch">
          <DepthCard
            variant="plain"
            className="flex flex-col justify-between gap-8 rounded-[28px] p-9 text-old-lace shadow-soft"
            style={{ background: 'linear-gradient(145deg, #5B6F4B, #465739)' }}
          >
            <div>
              <span className="badge badge-light">
                <Sparkles aria-hidden="true" className="h-[13px] w-[13px]" />
                <span>Selamat Datang</span>
              </span>
              <h1 className="my-4 text-[34px] font-semibold leading-[1.15] text-old-lace">
                Mulai Petualangan Nusantara Bersama AI
              </h1>
              <p className="text-[14px] font-light leading-relaxed text-old-lace/90">
                Simpan itinerary, sinkronkan rencana perjalananmu, dan dapatkan rekomendasi personal dari asisten AI.
              </p>
            </div>

            <div className="social-proof-pill">
              <ShieldCheck aria-hidden="true" className="h-[22px] w-[22px] shrink-0" />
              <div className="text-[12px] leading-snug">
                <strong>Gratis &amp; Terintegrasi</strong>
                <br />
                <span>Akses penuh ke Trip Builder &amp; PDF Export</span>
              </div>
            </div>
          </DepthCard>

          <DepthCard className="p-8">
            <div className="mb-5 flex gap-2 rounded-pill bg-old-lace p-1.5">
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setErrorMsg('')
                }}
                aria-pressed={mode === 'signin'}
                className={`btn btn-sm flex-1 ${
                  mode === 'signin'
                    ? 'btn-ebony'
                    : 'bg-transparent text-coffee shadow-none hover:bg-ebony/10'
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
                aria-pressed={mode === 'signup'}
                className={`btn btn-sm flex-1 ${
                  mode === 'signup'
                    ? 'btn-ebony'
                    : 'bg-transparent text-coffee shadow-none hover:bg-ebony/10'
                }`}
              >
                Daftar Akun
              </button>
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-[14px] border border-[#C26D53] bg-[#FAEDEA] p-3 text-xs font-medium text-danger"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            {successMsg ? (
              <div
                role="status"
                className="mb-4 flex items-start gap-2.5 rounded-[14px] border border-ebony/45 bg-[#EEF3EA] p-3 text-xs font-medium text-success"
              >
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isBusy}
              className="btn btn-outline mb-4 w-full"
            >
              {googleLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-cafe-noir/25 border-t-ebony" />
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

            <div className="my-3.5 text-center text-xs font-medium text-coffee">
              atau gunakan email &amp; password
            </div>

            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3.5">
              {mode === 'signup' ? (
                <div>
                  <label htmlFor="fullname" className="mb-1.5 block text-[13px] font-semibold text-cafe-noir">
                    Nama Lengkap
                  </label>
                  <input
                    id="fullname"
                    name="fullname"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="next"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama lengkapmu"
                    className="input"
                  />
                </div>
              ) : null}

              <div>
                <label htmlFor="email" className="mb-1.5 block text-[13px] font-semibold text-cafe-noir">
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
                  className="input"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="password" className="text-[13px] font-semibold text-cafe-noir">
                    Kata sandi
                  </label>
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-coffee hover:text-cafe-noir"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Sembunyikan</span>
                      </>
                    ) : (
                      <>
                        <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Lihat</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  enterKeyHint="done"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="input"
                />
              </div>

              <button type="submit" disabled={isBusy} className="btn btn-dark mt-1.5 w-full">
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-old-lace/30 border-t-old-lace" />
                    <span>Memproses...</span>
                  </span>
                ) : (
                  <span>{mode === 'signup' ? 'Daftar ke NusaTrip →' : 'Masuk ke NusaTrip →'}</span>
                )}
              </button>
            </form>

            {showDemoAuth ? (
              <div className="card-cream mt-5 p-3.5 text-center">
                <p className="text-[11.5px] font-medium text-coffee">
                  Mode Pratinjau / Pengujian Pengembang aktif.
                </p>
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  disabled={isBusy}
                  className="mt-1.5 inline-flex min-h-[36px] items-center text-xs font-semibold text-ebony underline decoration-ebony/40 underline-offset-4 hover:text-cafe-noir"
                >
                  Gunakan Akun Demo Pengujian Cepat
                </button>
              </div>
            ) : null}
          </DepthCard>
        </div>
      </div>
    </section>
  )
}
