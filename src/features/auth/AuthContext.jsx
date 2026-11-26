import { useEffect, useState } from 'react'
import { authService } from '../../services/authService'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    // Dapatkan sesi awal
    authService.getSession().then((initialSession) => {
      if (mounted) {
        setSession(initialSession)
        setLoading(false)
      }
    })

    // Berlangganan perubahan status otentikasi
    const { unsubscribe } = authService.onAuthStateChange((_event, currentSession) => {
      if (mounted) {
        setSession(currentSession)
        setLoading(false)
      }
    })

    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  const value = {
    user: session?.user ?? null,
    session,
    loading,
    isConfigured: authService.isConfigured(),
    signInWithEmail: (email, pass) => authService.signInWithEmail(email, pass),
    signUpWithEmail: (email, pass, meta) => authService.signUpWithEmail(email, pass, meta),
    signInWithMagicLink: (email) => authService.signInWithMagicLink(email),
    signInWithGoogle: (redirect) => authService.signInWithGoogle(redirect),
    signOut: () => authService.signOut(),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
