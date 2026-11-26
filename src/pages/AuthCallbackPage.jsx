import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ShieldCheck } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth'
import { authService } from '../services/authService'
import { extractOAuthCallbackParams, formatGoogleAuthError, sanitizeReturnTo } from '../lib/authHelpers'

export default function AuthCallbackPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [returnTarget] = useState(() => {
    const searchParams = new URLSearchParams(location.search)
    const fallbackNext = sanitizeReturnTo(searchParams.get('next'), '/rencana')
    return authService.peekOAuthReturnTo(fallbackNext)
  })
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    const callbackParams = extractOAuthCallbackParams(location.search, location.hash)

    // 1. Jika Google atau Supabase mengembalikan galat OAuth di URL callback
    if (callbackParams.error || callbackParams.errorCode || callbackParams.errorDescription) {
      authService.clearOAuthReturnTo()
      navigate(`/login?returnTo=${encodeURIComponent(returnTarget)}`, {
        replace: true,
        state: { authError: formatGoogleAuthError(callbackParams) },
      })
      return undefined
    }

    // 2. Sesi aktif berhasil terbentuk (oleh PKCE exchange / AuthContext)
    if (!loading && user) {
      authService.clearOAuthReturnTo()
      navigate(returnTarget, { replace: true })
      return undefined
    }

    // 3. Jika inisialisasi AuthContext selesai tanpa user, tunggu PKCE token exchange selesai lalu tampilkan error yang jelas
    if (!loading && !user) {
      const hasTokenHints = Boolean(callbackParams.code || callbackParams.accessToken)
      const waitMs = hasTokenHints ? 6500 : 1200
      const timer = window.setTimeout(() => {
        authService.clearOAuthReturnTo()
        setErrorMessage(
          hasTokenHints
            ? 'Gagal menyelesaikan verifikasi akun Google. Pastikan tautan callback valid dan dibuka pada peramban yang sama.'
            : 'Tautan autentikasi tidak ditemukan atau sudah kedaluwarsa. Silakan masuk ulang melalui halaman login.'
        )
      }, waitMs)
      return () => window.clearTimeout(timer)
    }

    return undefined
  }, [loading, location.hash, location.search, navigate, returnTarget, user])

  return (
    <div className="amber-glow-container relative flex min-h-[calc(100dvh-65px)] flex-col items-center justify-center px-4 py-12">
      <div className="amber-radial-1 animate-glow-pulse" aria-hidden="true" />
      <div className="amber-radial-2 animate-glow-pulse" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md rounded-panel border border-line bg-paper p-7 shadow-panel">
        {errorMessage ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-btn border border-danger/30 bg-danger-soft p-4 text-sm text-danger" role="alert">
              <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h1 className="font-display text-xl font-normal text-ivory">
                  Autentikasi Google tidak selesai
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-danger">
                  {errorMessage}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Link
                to={`/login?returnTo=${encodeURIComponent(returnTarget)}`}
                className="pressable inline-flex min-h-[44px] flex-1 items-center justify-center rounded-btn bg-action px-4 py-2.5 text-sm font-semibold text-canvas hover:bg-action-hover"
              >
                Kembali ke halaman masuk
              </Link>
              <Link
                to="/"
                className="pressable inline-flex min-h-[44px] items-center justify-center gap-2 rounded-btn border border-line bg-canvas px-4 py-2.5 text-sm font-medium text-body hover:border-ocean hover:text-ivory"
              >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                <span>Beranda</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center" role="status" aria-live="polite">
            <progress
              className="planning-spinner h-10 w-10"
              aria-label="Memverifikasi sesi Google Anda"
            />
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-pill border border-ocean/30 bg-ice px-3 py-1 text-[0.72rem] font-semibold text-ocean">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Verifikasi Google OAuth</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-normal text-ivory">
              Menyelesaikan masuk dengan Google...
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-body">
              Mohon tunggu sebentar, kami sedang menyiapkan sesi NusaTrip AI Anda.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
