import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export const COLORS = [
  { id: 'blue', hex: '#0075ff' },
  { id: 'purple', hex: '#7950d8' },
  { id: 'green', hex: '#14825d' },
  { id: 'orange', hex: '#c45b0b' },
  { id: 'pink', hex: '#c73670' },
] as const
export const FONTS = [
  { id: 'cairo', label: 'Cairo', family: "'Cairo Variable'" },
  { id: 'noto', label: 'Noto Sans Arabic', family: "'Noto Sans Arabic Variable'" },
  { id: 'tajawal', label: 'Tajawal', family: "'Tajawal'" },
  { id: 'dubai', label: 'Dubai', family: "'Dubai Web','Tajawal'" },
] as const

export type Theme = { mode: 'light' | 'dark'; color: (typeof COLORS)[number]['id']; font: (typeof FONTS)[number]['id'] }
const KEY = 'ay.theme'
const pick = <T extends string>(v: string | undefined, ok: readonly { id: T }[], d: T) => ok.find((o) => o.id === v)?.id ?? d

const Ctx = createContext<{ theme: Theme; set: (t: Partial<Theme>) => void } | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  // القيم الأولية حطها السكريبت اللي في index.html
  const [theme, setTheme] = useState<Theme>(() => {
    const d = document.documentElement.dataset
    return { mode: d.mode === 'dark' ? 'dark' : 'light', color: pick(d.color, COLORS, 'purple'), font: pick(d.font, FONTS, 'noto') }
  })
  useEffect(() => {
    Object.assign(document.documentElement.dataset, theme)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme.mode === 'dark' ? '#0d1420' : '#f3f4f9')
  }, [theme])
  const value = useMemo(() => ({
    theme,
    set: (t: Partial<Theme>) => setTheme((old) => {
      const next = { ...old, ...t }
      try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* وضع خاص */ }
      return next
    }),
  }), [theme])
  return <Ctx value={value}>{children}</Ctx>
}
export const useTheme = () => useContext(Ctx)!
