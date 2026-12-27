import { TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../i18n/i18n'
import { errorText } from '../lib/errors'

export function Modal({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t } = useI18n()
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])
  return (
    <dialog ref={ref} className={`modal ${className}`} aria-label={title} onClose={(e) => { if (e.target === e.currentTarget) onClose() }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <div className="modal-box">
        <header><h2>{title}</h2><button type="button" className="icon-btn boxed" aria-label={t.common.close} onClick={() => ref.current?.close()}><X size={19} /></button></header>
        {children}
      </div>
    </dialog>
  )
}

type Ask = { title: string; body?: string; action: string; danger?: boolean }
type Ui = { toast: (text: string, bad?: boolean) => void; fail: (e: unknown) => void; ask: (a: Ask) => Promise<boolean> }
const Ctx = createContext<Ui | null>(null)
export const useUi = () => useContext(Ctx)!

export function UiProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useI18n()
  const [note, setNote] = useState<{ text: string; bad: boolean; n: number } | null>(null)
  const [q, setQ] = useState<(Ask & { done: (v: boolean) => void }) | null>(null)
  const pop = useRef<HTMLDivElement>(null)
  const toast = useCallback((text: string, bad = false) => setNote((o) => ({ text, bad, n: (o?.n ?? 0) + 1 })), [])
  // popover عشان الرسالة تظهر فوق أي نافذة مفتوحة
  useEffect(() => {
    const el = pop.current
    if (!note || !el) return
    if (el.matches(':popover-open')) el.hidePopover()
    el.showPopover()
    const tm = setTimeout(() => setNote(null), note.bad ? 5500 : 3000)
    return () => clearTimeout(tm)
  }, [note])
  const ui = useMemo<Ui>(() => ({
    toast, fail: (e) => toast(errorText(e, lang), true),
    ask: (a) => new Promise((done) => setQ({ ...a, done })),
  }), [toast, lang])
  const close = (v: boolean) => { q?.done(v); setQ(null) }
  return (
    <Ctx value={ui}>
      {children}
      <div role="status" aria-live="polite">{note && <div ref={pop} popover="manual" className={note.bad ? 'toast bad' : 'toast'}>{note.bad && <TriangleAlert size={18} aria-hidden />}{note.text}</div>}</div>
      {q && (
        <Modal title={q.title} onClose={() => close(false)} className="small">
          {q.body && <p className="muted">{q.body}</p>}
          <footer><button className={q.danger ? 'btn danger' : 'btn'} onClick={() => close(true)}>{q.action}</button><button className="btn ghost" onClick={() => close(false)}>{t.common.cancel}</button></footer>
        </Modal>
      )}
    </Ctx>
  )
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n()
  return <div className="spinner" role="status" aria-label={label ?? t.common.loading}><i /></div>
}
export const Empty = ({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) => <div className="empty"><span>{icon}</span><h3>{title}</h3>{children && <div>{children}</div>}</div>
export function Failed({ error, retry }: { error: unknown; retry?: () => void }) {
  const { lang, t } = useI18n()
  return <Empty icon={<TriangleAlert size={26} />} title={errorText(error, lang)}>{retry && <button className="btn ghost" onClick={retry}>{t.common.retry}</button>}</Empty>
}

/** بيحمّل الصفحة التالية لما القارئ يقرّب من الآخر */
export function More({ has, busy, load, error }: { has: boolean; busy: boolean; load: () => void; error?: unknown }) {
  const ref = useRef<HTMLDivElement>(null)
  const go = useRef(load); go.current = load
  useEffect(() => {
    if (!has || busy || error || !ref.current) return
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) go.current() }, { rootMargin: '600px' })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [has, busy, error])
  if (error) return <Failed error={error} retry={load} />
  return has ? <div ref={ref} className="more">{busy && <Spinner />}</div> : null
}
export function useDebounced<T>(v: T, ms = 350) {
  const [d, set] = useState(v)
  useEffect(() => { const t = setTimeout(() => set(v), ms); return () => clearTimeout(t) }, [v, ms])
  return d
}
export function useTitle(t: string) { useEffect(() => { document.title = `${t} · Abu-Yahya` }, [t]) }
