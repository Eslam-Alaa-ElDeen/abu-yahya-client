import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { ar, type Dictionary } from './ar'
import { en } from './en'
import type { Dir, Lang } from './types'

export const LANG_KEY = 'ay.lang'
export const LANGUAGES: readonly { id: Lang; nativeName: string; dir: Dir }[] = [
  { id: 'ar', nativeName: 'العربية', dir: 'rtl' },
  { id: 'en', nativeName: 'English', dir: 'ltr' },
]

const DICTS: Record<Lang, Dictionary> = { ar, en }
const listeners = new Set<() => void>()

export const isLang = (v: unknown): v is Lang => v === 'ar' || v === 'en'
export const dirOf = (lang: Lang): Dir => (lang === 'ar' ? 'rtl' : 'ltr')

function readLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY)
    if (isLang(stored)) return stored
  } catch { /* private browsing */ }
  const docLang = typeof document !== 'undefined' ? document.documentElement.lang : ''
  return isLang(docLang) ? docLang : 'ar'
}

let currentLang: Lang = readLang()

function applyDocLang(lang: Lang) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const dir = dirOf(lang)
  if (root.lang !== lang) root.lang = lang
  if (root.dir !== dir) root.dir = dir
  const meta = document.querySelector('meta[name="description"]')
  if (meta) meta.setAttribute('content', DICTS[lang].meta.description)
}

export const langStore = {
  get: (): Lang => currentLang,
  set(lang: Lang) {
    if (currentLang === lang) {
      applyDocLang(lang)
      return
    }
    currentLang = lang
    try { localStorage.setItem(LANG_KEY, lang) } catch { /* private browsing */ }
    applyDocLang(lang)
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => { listeners.delete(l) }
  },
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === LANG_KEY || e.key === null) {
      const next = readLang()
      if (next !== currentLang) {
        currentLang = next
        applyDocLang(next)
        listeners.forEach((l) => l())
      }
    }
  })
}

export const getLang = () => langStore.get()
export const getDict = (lang: Lang = currentLang): Dictionary => DICTS[lang]

type I18nCtx = {
  lang: Lang
  dir: Dir
  t: Dictionary
  setLang: (lang: Lang) => void
}

const Ctx = createContext<I18nCtx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(langStore.subscribe, langStore.get)
  useEffect(() => { applyDocLang(lang) }, [lang])
  const value = useMemo<I18nCtx>(() => ({
    lang,
    dir: dirOf(lang),
    t: DICTS[lang],
    setLang: langStore.set,
  }), [lang])
  return <Ctx value={value}>{children}</Ctx>
}

export const useI18n = () => useContext(Ctx)!
