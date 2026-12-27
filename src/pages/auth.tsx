import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { LogoScene } from '../brand/Logo'
import { useI18n } from '../i18n/i18n'
import { LanguageSelector } from '../i18n/LanguageSelector'
import { api } from '../lib/api'
import { ApiError, errorText, fieldHint } from '../lib/errors'
import { qc } from '../lib/people'
import { session, type Tokens } from '../lib/session'
import { useTitle, useUi } from '../ui/kit'

const DOMAINS = ['gmail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com', 'icloud.com', 'proton.me', 'protonmail.com']
const CHECK: Record<string, (v: string, all: Record<string, string>) => boolean> = {
  email: (v) => /^[^\s@]+@[^\s@]+$/.test(v) && DOMAINS.includes(v.split('@')[1]!.toLowerCase()),
  password: (v) => v.length <= 128 && /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(v),
  newPassword: (v, a) => CHECK.password!(v, a),
  cPassword: (v, a) => v === (a.password ?? a.newPassword),
  fName: (v) => v.trim().length >= 2 && v.trim().length <= 30, lName: (v) => v.trim().length >= 2 && v.trim().length <= 30,
  age: (v) => /^\d+$/.test(v) && +v >= 20 && +v <= 80, phone: (v) => /^\d{11}$/.test(v), otp: (v) => /^\d{6}$/.test(v),
}
/** أرقام عربية ← إنجليزية */
const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
export const readForm = (f: HTMLFormElement) => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, /otp|age|phone/.test(k) ? digits(String(v)).trim() : k.toLowerCase().includes('password') ? String(v) : String(v).trim()]))
export function validateKeys(v: Record<string, string>, optional: string[] = []) {
  const keys: string[] = []
  for (const k in v) if (CHECK[k] && !(optional.includes(k) && !v[k]) && !CHECK[k](v[k]!, v)) keys.push(k)
  return keys
}

export function useForm(submit: (v: Record<string, string>) => Promise<void>, optional?: string[]) {
  const { lang } = useI18n()
  const [errState, setErrState] = useState<{ fieldKeys: string[]; apiError?: unknown }>({ fieldKeys: [] })
  const [busy, setBusy] = useState(false)
  const onSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const form = ev.currentTarget, v = readForm(form), bad = validateKeys(v, optional)
    setErrState({ fieldKeys: bad })
    const first = bad[0]
    if (first) { form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return }
    setBusy(true)
    try { await submit(v) }
    catch (e) {
      setErrState(e instanceof ApiError && Object.keys(e.fields).length ? { fieldKeys: Object.keys(e.fields) } : { fieldKeys: [], apiError: e })
    } finally { setBusy(false) }
  }
  const errors = useMemo(() => {
    const out: Record<string, string> = {}
    for (const k of errState.fieldKeys) out[k] = fieldHint(k, lang)
    if (errState.apiError !== undefined) out._ = errorText(errState.apiError, lang)
    return out
  }, [errState, lang])
  return { errors, busy, form: { onSubmit, noValidate: true } }
}

export function Field({ label, name, error, hint, type = 'text', ...rest }: { label: string; name: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  const secret = type === 'password'
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="input-wrap">
        <input id={name} name={name} type={secret && show ? 'text' : type} aria-invalid={!!error} aria-describedby={error || hint ? `${name}-note` : undefined} {...rest} />
        {secret && <button type="button" className="icon-btn" aria-label={show ? t.auth.hidePassword : t.auth.showPassword} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>}
      </div>
      {(error || hint) && <small id={`${name}-note`} className={error ? 'bad' : ''}>{error ?? hint}</small>}
    </div>
  )
}

function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  const { t } = useI18n()
  return <button className="btn wide" disabled={busy}>{busy ? t.auth.pleaseWait : children}</button>
}
const FormError = ({ text }: { text?: string }) => (text ? <p className="form-error" role="alert">{text}</p> : null)

function Frame({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  const { t } = useI18n()
  useTitle(title)
  return (
    <div className="auth">
      <aside><svg className="wave top" viewBox="0 0 430 275" aria-hidden><path d="M0 0H430C370 80 290 120 215 133C120 150 60 180 0 275Z" fill="var(--brand-deep)" /><path d="M0 0H263C240 50 200 90 130 108C70 122 30 130 0 168Z" fill="var(--primary)" /></svg><LogoScene /><p>{t.auth.tagline}</p>
        <svg className="wave bottom" viewBox="0 0 430 275" aria-hidden><path d="M430 275H0C60 195 140 155 215 142C310 125 370 95 430 0Z" fill="var(--brand-deep)" /><path d="M430 275H167C190 225 230 185 300 167C360 153 400 145 430 107Z" fill="var(--primary)" /></svg></aside>
      <main><div className="auth-box"><div className="auth-top"><LanguageSelector variant="compact" /></div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}{children}</div></main>
    </div>
  )
}

export function enter(t: Tokens) { qc.clear(); session.set(t) }

export function Login() {
  const { t } = useI18n()
  const nav = useNavigate(), loc = useLocation()
  const { errors, busy, form } = useForm(async (v) => {
    try { enter((await api<Tokens>('POST', '/auth/login', { auth: false, body: { email: v.email, password: v.password } })).data) } catch (e) {
      if (e instanceof ApiError && e.status === 403) { nav('/verify', { state: { email: v.email, password: v.password, resend: true } }); return }
      throw e
    }
  })
  return (
    <Frame title={t.auth.loginTitle} sub={<>{t.auth.noAccount} <Link to="/signup">{t.auth.createAccountLink}</Link></>}>
      <form {...form}>
        <FormError text={errors._} />
        <Field label={t.auth.email} name="email" type="email" dir="ltr" autoComplete="email" defaultValue={loc.state?.email} error={errors.email} />
        <Field label={t.auth.password} name="password" type="password" dir="ltr" autoComplete="current-password" error={errors.password} />
        <Link className="side-link" to="/forgot">{t.auth.forgotLink}</Link>
        <Submit busy={busy}>{t.auth.loginSubmit}</Submit>
      </form>
      <GoogleButton />
    </Frame>
  )
}

export function Signup() {
  const { lang, t } = useI18n()
  const nav = useNavigate()
  const { errors, busy, form } = useForm(async (v) => {
    await api('POST', '/auth/signup', { auth: false, body: { ...v, age: Number(v.age) } })
    nav('/verify', { state: { email: v.email, password: v.password } })
  })
  return (
    <Frame title={t.auth.signupTitle} sub={<>{t.auth.hasAccount} <Link to="/login">{t.auth.signInLink}</Link></>}>
      <form {...form}>
        <FormError text={errors._} />
        <div className="two"><Field label={t.auth.firstName} name="fName" autoComplete="given-name" error={errors.fName} /><Field label={t.auth.lastName} name="lName" autoComplete="family-name" error={errors.lName} /></div>
        <Field label={t.auth.email} name="email" type="email" dir="ltr" autoComplete="email" error={errors.email} />
        <div className="two"><Field label={t.auth.age} name="age" inputMode="numeric" error={errors.age} hint={t.auth.ageHint} /><Field label={t.auth.phone} name="phone" inputMode="tel" dir="ltr" autoComplete="tel-national" error={errors.phone} hint={t.auth.phoneHint} /></div>
        <fieldset className="choice"><legend>{t.auth.gender}</legend><label><input type="radio" name="gender" value="male" defaultChecked />{t.auth.male}</label><label><input type="radio" name="gender" value="female" />{t.auth.female}</label></fieldset>
        <Field label={t.auth.password} name="password" type="password" dir="ltr" autoComplete="new-password" error={errors.password} hint={fieldHint('password', lang)} />
        <Field label={t.auth.confirmPassword} name="cPassword" type="password" dir="ltr" autoComplete="new-password" error={errors.cPassword} />
        <Submit busy={busy}>{t.auth.signupSubmit}</Submit>
      </form>
      <GoogleButton />
    </Frame>
  )
}

export function Verify() {
  const { t } = useI18n()
  const nav = useNavigate(), { toast, fail } = useUi()
  const state = useLocation().state as { email?: string; password?: string; resend?: boolean } | null
  const [sending, setSending] = useState(false)
  const resend = async () => { setSending(true); try { await api('POST', '/auth/resend_otp', { auth: false, body: { email: state!.email } }); toast(t.auth.codeResent) } catch (e) { fail(e) } finally { setSending(false) } }
  const once = useRef(false)
  useEffect(() => { if (state?.resend && !once.current) { once.current = true; void resend() } }, [])
  const { errors, busy, form } = useForm(async ({ otp }) => {
    await api('PATCH', '/auth/confirm_otp', { auth: false, body: { email: state!.email, otp } })
    try { if (!state!.password) throw 0; enter((await api<Tokens>('POST', '/auth/login', { auth: false, body: { email: state!.email, password: state!.password } })).data) }
    catch { toast(t.auth.emailVerified); nav('/login', { state: { email: state!.email } }) }
  })
  if (!state?.email) return <Navigate to="/login" replace />
  return (
    <Frame title={t.auth.verifyTitle} sub={<>{t.auth.verifySubPrefix}<bdi dir="ltr">{state.email}</bdi>{t.auth.verifySubSuffix}</>}>
      <form {...form}><FormError text={errors._} /><Field label={t.auth.otp} name="otp" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} className="otp" error={errors.otp} autoFocus /><Submit busy={busy}>{t.auth.verifySubmit}</Submit></form>
      <button className="link" onClick={resend} disabled={sending}>{t.auth.resendCode}</button>
    </Frame>
  )
}

export function Forgot() {
  const { lang, t } = useI18n()
  const nav = useNavigate(), { toast } = useUi()
  const [email, setEmail] = useState('')
  const step1 = useForm(async (v) => { await api('POST', '/auth/forget_password_send_otp', { auth: false, body: v }); setEmail(v.email!) })
  const step2 = useForm(async (v) => {
    await api('PATCH', '/auth/update_password', { auth: false, body: { email, otp: v.otp, newPassword: v.newPassword } })
    session.set(null); qc.clear(); toast(t.auth.passwordUpdated); nav('/login', { state: { email } })
  })
  return (
    <Frame title={t.auth.forgotTitle} sub={email ? <>{t.auth.forgotSubSentPrefix}<bdi dir="ltr">{email}</bdi>{t.auth.forgotSubSentSuffix}</> : t.auth.forgotSubPrompt}>
      {!email ? (
        <form key="1" {...step1.form}><FormError text={step1.errors._} /><Field label={t.auth.email} name="email" type="email" dir="ltr" autoComplete="email" error={step1.errors.email} /><Submit busy={step1.busy}>{t.auth.sendCode}</Submit></form>
      ) : (
        <form key="2" {...step2.form}><FormError text={step2.errors._} /><Field label={t.auth.otp} name="otp" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} className="otp" error={step2.errors.otp} autoFocus />
          <Field label={t.auth.newPassword} name="newPassword" type="password" dir="ltr" autoComplete="new-password" error={step2.errors.newPassword} hint={fieldHint('password', lang)} />
          <Field label={t.auth.confirmPassword} name="cPassword" type="password" dir="ltr" autoComplete="new-password" error={step2.errors.cPassword} /><Submit busy={step2.busy}>{t.auth.savePassword}</Submit></form>
      )}
      <Link className="link" to={session.get() ? '/settings' : '/login'}>{t.common.back}</Link>
    </Frame>
  )
}

type Gsi = { accounts: { id: { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void } } }
const CLIENT = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
function GoogleButton() {
  const { lang, t } = useI18n()
  const box = useRef<HTMLDivElement>(null), { fail } = useUi()
  useEffect(() => {
    if (!CLIENT) return
    const start = () => {
      const g = (window as unknown as { google?: Gsi }).google
      if (!g || !box.current) return
      box.current.innerHTML = ''
      g.accounts.id.initialize({ client_id: CLIENT, callback: async (r: { credential: string }) => { try { enter((await api<Tokens>('POST', '/auth/login-gmail', { auth: false, body: { idToken: r.credential } })).data) } catch (e) { fail(e) } } })
      g.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', width: 320, locale: lang })
    }
    if ((window as unknown as { google?: Gsi }).google) { start(); return }
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = start
    document.head.append(s)
  }, [fail, lang])
  return CLIENT ? <div className="google"><span>{t.auth.or}</span><div ref={box} /></div> : null
}
