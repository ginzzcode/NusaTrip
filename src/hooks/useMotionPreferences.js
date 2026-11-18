import { createContext, useContext } from 'react'

export const MotionPreferencesContext = createContext(null)

export function useMotionPreferences() {
  return useContext(MotionPreferencesContext)
}
