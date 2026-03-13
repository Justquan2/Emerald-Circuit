import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface ThemeState {
  accentColor: string
  textColor: string
  logoLightUrl?: string
  logoDarkUrl?: string
  setTheme: (theme: Partial<ThemeState>) => void
  applyTheme: () => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      accentColor: '#059669',
      textColor: '#ffffff',
      setTheme: (t) => { set(t as Partial<ThemeState>); get().applyTheme() },
      applyTheme: () => {
        const { accentColor, textColor } = get()
        document.documentElement.style.setProperty('--accent', accentColor)
        document.documentElement.style.setProperty('--accent-text', textColor)
      }
    }),
    { name: 'theme-storage' }
  )
)
