import { useEffect, useSyncExternalStore } from 'react'
import { MotionPreferencesContext } from '../../hooks/useMotionPreferences'

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
const subscribe = (callback) => {
  motionQuery.addEventListener('change', callback)
  return () => motionQuery.removeEventListener('change', callback)
}
const getSnapshot = () => motionQuery.matches

export function MotionPreferencesProvider({ children }) {
  const reduceMotion = useSyncExternalStore(subscribe, getSnapshot)

  useEffect(() => {
    document.documentElement.dataset.motion = reduceMotion ? 'paused' : 'playing'
  }, [reduceMotion])

  return (
    <MotionPreferencesContext.Provider value={{ reduceMotion }}>
      {children}
    </MotionPreferencesContext.Provider>
  )
}
