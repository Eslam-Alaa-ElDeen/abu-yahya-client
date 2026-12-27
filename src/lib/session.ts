export type Tokens = { access_token: string; refresh_token: string }
const KEY = 'ay.session'
const listeners = new Set<() => void>()

let current: Tokens | null = read()
function read(): Tokens | null {
  try { const t = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return t?.access_token && t?.refresh_token ? t : null } catch { return null }
}
export const session = {
  get: () => current,
  /** بتقرا من التخزين مباشرة: ممكن تاب تاني يكون جدّد التوكن */
  reload: () => (current = read()),
  set(t: Tokens | null) {
    current = t
    try { if (t) localStorage.setItem(KEY, JSON.stringify(t)); else localStorage.removeItem(KEY) } catch { /* وضع خاص */ }
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
}
window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { current = read(); listeners.forEach((l) => l()) } })

export function claims(token: string): { sub?: string; exp?: number; iat?: number } {
  try { return JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) } catch { return {} }
}
export const myId = () => (current ? claims(current.access_token).sub ?? '' : '')
