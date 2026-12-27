import { ApiError, fieldHint } from './errors'
import { claims, session, type Tokens } from './session'

export const API_URL: string = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')

type Options = { query?: Record<string, string | number | undefined>; body?: unknown; form?: FormData; auth?: boolean; signal?: AbortSignal }
export type Reply<T> = { data: T; extra?: string }

async function raw(method: string, path: string, o: Options, token?: string) {
  const url = new URL(API_URL + path)
  for (const [k, v] of Object.entries(o.query ?? {})) if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
  const headers: Record<string, string> = {}
  if (token) headers.authorization = `Bearer ${token}`
  if (o.body !== undefined) headers['content-type'] = 'application/json'
  let res: Response
  try {
    res = await fetch(url, { method, headers, body: o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined), signal: o.signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'network')
  }
  const json = await res.json().catch(() => ({}))
  if (res.ok) return json
  const fields: Record<string, string> = {}
  if (Array.isArray(json.cause)) for (const i of json.cause) { const k = String(i?.path?.[0] ?? ''); if (k) fields[k] ??= fieldHint(k) }
  throw new ApiError(res.status, String(json.err_message ?? json.message ?? ''), fields)
}

/* التوكن المنتهي أو التالف بيرجع من الباك بكود 500، فبنعرفه من نص الرسالة */
const isAuthError = (e: unknown): e is ApiError =>
  e instanceof ApiError && (e.status === 401 && /logged out|unauthorized account/i.test(e.raw) || /^(jwt |invalid (token|signature|algorithm|account$))/i.test(e.raw))

/* الباك بيرفض التجديد لو فاضل أكتر من 5 دقايق، فبنجدد في آخر 5 دقايق بس */
function nearExpiry(token: string) {
  const { exp, iat } = claims(token)
  if (!exp || !iat) return true
  return exp - Date.now() / 1000 < Math.min(290, (exp - iat) * 0.2)
}

let inflight: Promise<string> | null = null
function rotate(used: string): Promise<string> {
  return (inflight ??= withLock(async () => {
    const now = session.reload()
    if (!now) throw new ApiError(401, 'logged out')
    if (now.access_token !== used) return now.access_token // تاب تاني جدّده
    try {
      const { data } = await raw('POST', '/user/rotate-token', {}, now.refresh_token) as Reply<Tokens>
      session.set(data)
      return data.access_token
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) return used // لسه صالح
      if (isAuthError(e)) session.set(null)
      throw e
    }
  }).finally(() => { inflight = null }))
}
const withLock = <T,>(fn: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request('ay-rotate', fn) as Promise<T> : fn())

/** توكن صالح للاستخدام، بيتجدد لوحده */
export async function freshToken(force = false): Promise<string> {
  const s = session.get()
  if (!s) throw new ApiError(401, 'logged out')
  return force || nearExpiry(s.access_token) ? rotate(s.access_token) : s.access_token
}

export async function api<T>(method: string, path: string, o: Options = {}): Promise<Reply<T>> {
  if (o.auth === false) return raw(method, path, o)
  const token = await freshToken()
  try {
    return await raw(method, path, o, token)
  } catch (e) {
    if (!isAuthError(e)) throw e
    const latest = session.get()?.access_token
    const next = latest && latest !== token ? latest : await rotate(token)
    if (next === token) { session.set(null); throw e }
    return raw(method, path, o, next)
  }
}

/** الصور متخزنة كـ key، ما عدا صور Google فهي رابط كامل */
export const fileUrl = (key?: string | null) =>
  !key ? undefined : /^https?:\/\//.test(key) ? key : `${API_URL}/user/image/${key.split('/').map(encodeURIComponent).join('/')}`

/** الباك بيحط البحث في regex زي ما هو، فلازم نهرب الرموز */
export const escapeSearch = (s: string) => s.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100)

/** نص بيبدأ بـ $ بيضيع عند التعديل في الباك، ومسافة قبله بتحميه */
export const safeText = (s: string) => { const t = s.trim(); return t.startsWith('$') ? ` ${t}` : t }
