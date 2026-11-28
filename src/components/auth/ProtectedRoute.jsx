import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <progress className="planning-spinner" aria-label="Memeriksa sesi pengguna" />
          <p className="text-xs font-semibold uppercase tracking-widest text-coffee">Memeriksa sesi...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    const returnTo = location.pathname + location.search
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />
  }

  return children
}
