import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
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

    if (callbackParams.error || callbackParams.errorCode || callbackParams.errorDescription) {
      authService.clearOAuthReturnTo()
      navigate(`/login?returnTo=${encodeURIComponent(returnTarget)}`, {
        replace: true,
        state: { authError: formatGoogleAuthError(callbackParams) },
      })
      return undefined
    }

    if (!loading && user) {
      authService.clearOAuthReturnTo()
      navigate(returnTarget, { replace: true })
      return undefined
    }

    if (!loading && !user) {
      const hasTokenHints = Boolean(callbackParams.code || callbackParams.accessToken)
      const waitMs = hasTokenHints ? 6500 : 1200
      const timer = window.setTimeout(() => {
        authService.clearOAuthReturnTo()
        setErrorMessage(
          hasTokenHints
            ? 'Gagal menyelesaikan verifikasi akun Google. Pastikan tautan callback valid dan dibuka pada peramban yang sama.'
            : 'Tautan autentikasi tidak ditemukan atau sudah kedaluwarsa. Silakan masuk ulang melalui halaman login.',
        )
      }, waitMs)
      return () => window.clearTimeout(timer)
    }

    return undefined
  }, [loading, location.hash, location.search, navigate, returnTarget, user])

  return (
    <section
      className="page-view active"
      data-route="/auth/callback"
      data-access="public"
      data-page-name="AuthCallbackPage"
    >
      <DepthCard className="mx-auto my-12 max-w-[520px] p-10 text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-[20px] bg-ebony/15 text-ebony">
          <KeyRound aria-hidden="true" className="h-7 w-7" />
        </div>

        <span className="badge">Google OAuth Callback</span>

        {errorMessage ? (
          <div className="mt-4">
            <h1 className="text-2xl font-semibold text-cafe-noir">Autentikasi Google Gagal</h1>
            <div
              role="alert"
              className="card-cream mt-5 border-[#C26D53] text-left"
              data-ai-state="auth-error"
            >
              <strong className="text-[13px] text-[#8B3422]">Verifikasi Autentikasi Tidak Selesai</strong>
              <p className="mt-1 text-xs leading-relaxed text-coffee">{errorMessage}</p>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link
                to={`/login?returnTo=${encodeURIComponent(returnTarget)}`}
                className="btn btn-ebony btn-sm"
              >
                Kembali ke Login
              </Link>
              <Link to="/" className="btn btn-outline btn-sm">
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        ) : (
          <div role="status" aria-live="polite" className="mt-4">
            <h1 className="text-2xl font-semibold text-cafe-noir">Memverifikasi Autentikasi...</h1>
            <p className="muted mt-2 mb-6">
              Sedang memproses sesi Google OAuth kamu. Kamu akan diarahkan otomatis ke halaman tujuan.
            </p>
            <progress
              className="planning-spinner mx-auto"
              aria-label="Memverifikasi sesi Google Anda"
            />
            <div className="mt-6 flex justify-center gap-2.5">
              <Link to="/login" className="btn btn-outline btn-sm">
                Kembali ke Login
              </Link>
            </div>
          </div>
        )}
      </DepthCard>
    </section>
  )
}
