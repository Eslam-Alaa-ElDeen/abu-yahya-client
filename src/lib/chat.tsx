import { useInfiniteQuery, useQueries, type InfiniteData } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { io, type Socket } from 'socket.io-client'
import { getDict } from '../i18n/i18n'
import { api, API_URL, freshToken } from './api'
import { translate } from './errors'
import { qc, seedPeople, toPerson, useMe, usePerson } from './people'
import { session } from './session'
import type { Message, Person, RawUser } from './types'

/** thread: "u:<userId>" محادثة خاصة أو "g:<groupId>" مجموعة */
export type Thread = `u:${string}` | `g:${string}`
export const PAGE = 30
const split = (t: Thread) => [t[0] as 'u' | 'g', t.slice(2)] as const
export const senderId = (m: Message) => (typeof m.createdBy === 'string' ? m.createdBy : m.createdBy?._id ?? '')

async function fetchMessages(t: Thread, page: number, limit = PAGE, signal?: AbortSignal): Promise<Message[]> {
  const [kind, id] = split(t)
  const r = await api<{ data: { messages: Message[] } | null }>('GET', kind === 'u' ? `/auth/${id}/chat` : `/chat/group/${id}`, { query: { page, limit }, signal })
  const list = r.data.data?.messages ?? []
  seedPeople(list.flatMap((m) => (m.createdBy && typeof m.createdBy === 'object' ? [toPerson(m.createdBy)] : [])))
  return list
}

type Pages = InfiniteData<Message[], number>
export const useMessages = (t: Thread) => useInfiniteQuery({
  queryKey: ['thread', t], initialPageParam: 1, staleTime: 0,
  queryFn: ({ pageParam, signal }) => fetchMessages(t, pageParam, PAGE, signal),
  /* الباك بيكرر أقدم رسائل لما الصفحات تخلص بدل ما يرجّع فاضي: لو أقدم رسالة ما اتغيرتش يبقى وصلنا للبداية */
  getNextPageParam: (last, all, page) => (last.length < PAGE || (all.length > 1 && all.at(-2)![0]?._id === last[0]?._id) ? undefined : page + 1),
})
export function flatten(d: Pages | undefined): Message[] {
  const map = new Map<string, Message>()
  for (const p of d?.pages ?? []) for (const m of p) map.set(m._id, m)
  return [...map.values()].sort((a, b) => a._id.localeCompare(b._id))
}
async function refreshLatest(t: Thread) {
  const latest = await fetchMessages(t, 1)
  qc.setQueryData<Pages>(['thread', t], (d) => {
    if (!d) return d
    const map = new Map([...(d.pages[0] ?? []), ...latest].map((m) => [m._id, m]))
    return { ...d, pages: [[...map.values()], ...d.pages.slice(1)] }
  })
  if (latest.length) qc.setQueryData(['last', t], latest.at(-1))
  return latest
}

export type Pending = { id: string; thread: Thread; content: string; at: number; failed?: string }
type Ctx = { online: boolean; pending: Pending[]; send: (t: Thread, content: string) => void; retry: (p: Pending) => void; discard: (id: string) => void; recents: string[]; seen: Record<string, number>; markSeen: (t: Thread, at?: string) => void }
const ChatCtx = createContext<Ctx | null>(null)
export const useChat = () => useContext(ChatCtx)!

const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T } catch { return d } }
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* وضع خاص */ } }

export function ChatProvider({ me, children }: { me: string; children: ReactNode }) {
  const sock = useRef<Socket | null>(null)
  const [online, setOnline] = useState(false)
  const [pending, setPending] = useState<Pending[]>([])
  const pendingRef = useRef(pending); pendingRef.current = pending
  const [recents, setRecents] = useState<string[]>(() => load(`ay.recents.${me}`, []))
  // أول مرة على الجهاز: اللي قبل كده يتحسب مقروء
  const [seen, setSeen] = useState<Record<string, number>>(() => load(`ay.seen.${me}`, { base: Date.now() }))
  useEffect(() => save(`ay.recents.${me}`, recents), [recents, me])
  useEffect(() => save(`ay.seen.${me}`, seen), [seen, me])
  const remember = useCallback((id: string) => setRecents((r) => (r[0] === id ? r : [id, ...r.filter((x) => x !== id)].slice(0, 40))), [])

  /** الرسالة وصلت لو لقيناها في السيرفر بعد وقت الإرسال (مع سماحية لفرق الساعات) */
  const settle = useCallback(async (t: Thread) => {
    const list = await refreshLatest(t).catch(() => null)
    if (!list) return
    setPending((ps) => {
      const free = list.filter((m) => senderId(m) === me)
      return ps.filter((p) => {
        if (p.thread !== t || p.failed) return true
        const i = free.findLastIndex((m) => m.content === p.content && new Date(m.createdAt).getTime() > p.at - 120_000)
        if (i < 0) return true
        free.splice(i, 1)
        return false
      })
    })
  }, [me])

  useEffect(() => {
    let dead = false, timer: number | undefined, wait = 800
    const s = io(API_URL, { autoConnect: false, transports: ['websocket', 'polling'], auth: (cb) => { freshToken().then((t) => cb({ authorization: `Bearer ${t}` }), () => cb({})) } })
    sock.current = s
    const again = () => { clearTimeout(timer); timer = window.setTimeout(() => { if (!dead && session.get()) s.connect() }, wait); wait = Math.min(wait * 2, 30_000) }
    // "hi" بتيجي قبل ما السيرفر يسجّل باقي الأحداث بلحظة، فبعدها بس نقدر نبعت
    s.on('hi', () => { wait = 800; setOnline(true); void qc.invalidateQueries({ queryKey: ['thread'] }); void qc.invalidateQueries({ queryKey: ['last'] }) })
    s.on('disconnect', (why) => { setOnline(false); if (why === 'io server disconnect') again() })
    s.on('connect_error', (e) => { setOnline(false); if (!s.active) { if (/^jwt|logged out/.test(e.message)) void freshToken(true).catch(() => {}); again() } })
    s.on('newMessage', (m: { from?: RawUser; groupId?: string }) => {
      if (m.from) seedPeople([toPerson(m.from)])
      const t: Thread = m.groupId ? `g:${m.groupId}` : `u:${m.from!._id}`
      if (!m.groupId) remember(m.from!._id)
      void refreshLatest(t).catch(() => {})
    })
    s.on('successMessage', (m: { sendTo?: string; groupId?: string }) => { if (m.sendTo) remember(m.sendTo); void settle(m.groupId ? `g:${m.groupId}` : `u:${m.sendTo!}`) })
    s.on('custom_error', (e: { message?: string }) => setPending((ps) => {
      const i = ps.findIndex((p) => !p.failed)
      return ps.map((p, n) => (n === i ? { ...p, failed: translate(e.message ?? '') } : p))
    }))
    s.connect()
    return () => { dead = true; clearTimeout(timer); s.disconnect() }
  }, [me, remember, settle])

  // لازم ندخل أوضة كل مجموعة بعد كل اتصال عشان رسائلها توصل لحظيًا
  const groups = useMe().data?.groups
  useEffect(() => { if (online) groups?.forEach((g) => sock.current?.emit('join_room', { roomId: g.roomId })) }, [online, groups])

  const push = useCallback((p: Pending) => {
    const [kind, id] = split(p.thread)
    if (!sock.current?.connected) { setPending((ps) => ps.map((x) => (x.id === p.id ? { ...x, failed: getDict().messages.offlineFail } : x))); return }
    if (kind === 'u') sock.current.emit('sendMessage', { content: p.content, sendTo: id })
    else sock.current.emit('sendGroupMessage', { content: p.content, groupId: id })
    window.setTimeout(async () => {
      if (!pendingRef.current.some((x) => x.id === p.id && !x.failed)) return
      await settle(p.thread)
      setPending((ps) => ps.map((x) => (x.id === p.id && !x.failed ? { ...x, failed: getDict().messages.noAckFail } : x)))
    }, 6000)
  }, [settle])
  const value = useMemo<Ctx>(() => ({
    online, pending, recents, seen,
    send(thread, content) { const p: Pending = { id: crypto.randomUUID(), thread, content, at: Date.now() }; setPending((ps) => [...ps, p]); push(p) },
    retry(old) { const p: Pending = { ...old, at: Date.now(), failed: undefined }; setPending((ps) => ps.map((x) => (x.id === p.id ? p : x))); push(p) },
    discard: (id) => setPending((ps) => ps.filter((p) => p.id !== id)),
    markSeen: (t, at) => setSeen((s) => { const v = Math.max(s[t] ?? 0, at ? new Date(at).getTime() : 0); return s[t] === v ? s : { ...s, [t]: v } }),
  }), [online, pending, recents, seen, push])
  return <ChatCtx value={value}>{children}</ChatCtx>
}

export type Conversation = { thread: Thread; last?: Message; unread: boolean; personId?: string; name?: string; image?: string | null }
/* مفيش endpoint لقائمة المحادثات الخاصة، فبنجمعها من الأصدقاء وآخر ناس اتراسلنا معاهم على الجهاز ده */
export function useConversations() {
  const me = useMe().data
  const { recents, seen } = useChat()
  const ids = useMemo(() => [...new Set([...recents, ...(me?.friends.map((f) => f._id) ?? [])])].slice(0, 60), [recents, me])
  const lasts = useQueries({
    queries: ids.map((id) => ({ queryKey: ['last', `u:${id}`], staleTime: 60_000, queryFn: async ({ signal }: { signal: AbortSignal }) => (await fetchMessages(`u:${id}`, 1, 1, signal)).at(-1) ?? null })),
  })
  const groups = useQueries({
    queries: (me?.groups ?? []).map((g) => ({ queryKey: ['last', `g:${g._id}`], staleTime: 60_000, queryFn: async ({ signal }: { signal: AbortSignal }) => (await fetchMessages(`g:${g._id}`, 1, 1, signal)).at(-1) ?? null })),
  })
  const row = (thread: Thread, last: Message | null | undefined): Conversation => ({
    thread, last: last ?? undefined,
    unread: !!last && senderId(last) !== me?.user._id && new Date(last.createdAt).getTime() > Math.max(seen[thread] ?? 0, seen.base ?? 0),
  })
  const all = [
    ...ids.map((id, i) => ({ ...row(`u:${id}`, lasts[i]?.data), personId: id })),
    ...(me?.groups ?? []).map((g, i) => ({ ...row(`g:${g._id}`, groups[i]?.data), name: g.group, image: g.groupImage ?? null })),
  ]
  const when = (c: Conversation) => (c.last ? new Date(c.last.createdAt).getTime() : 0)
  return {
    active: all.filter((c) => c.last || c.thread[0] === 'g').sort((a, b) => when(b) - when(a)),
    idle: all.filter((c) => !c.last && c.thread[0] === 'u'),
    unread: all.filter((c) => c.unread).length,
    loading: !me || lasts.some((l) => l.isLoading),
  }
}
export function useThreadHead(t: Thread): Person | undefined {
  const [kind, id] = split(t)
  const person = usePerson(kind === 'u' ? id : undefined)
  const g = useMe().data?.groups.find((x) => x._id === id)
  return kind === 'u' ? person : g && { _id: g._id, name: g.group, image: g.groupImage ?? null }
}
export const isGone = (p?: Person) => !!p?.gone
