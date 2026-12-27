import { useInfiniteQuery, useMutation } from '@tanstack/react-query'
import { AtSign, Bell, CheckCheck, Heart, LogOut, MessageSquare, Reply, UserCheck, UserPlus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { LanguageSelector } from '../i18n/LanguageSelector'
import { api } from '../lib/api'
import { ago } from '../lib/format'
import { qc, toPerson, useMe, useProfile } from '../lib/people'
import { uniq } from '../lib/posts'
import { session } from '../lib/session'
import type { Notification, Paged } from '../lib/types'
import { ThemeControls } from '../theme/ThemePanel'
import { Empty, Failed, More, Spinner, useTitle, useUi } from '../ui/kit'
import { Avatar, personName } from '../ui/Person'
import { Field, useForm } from './auth'

const KIND_ICON: Record<Notification['type'], typeof Bell> = {
  follow: UserPlus,
  follow_request: UserPlus,
  follow_accepted: UserCheck,
  post_reaction: Heart,
  comment: MessageSquare,
  reply: Reply,
  comment_reaction: Heart,
  mention: AtSign,
}

export function NotificationsPage() {
  const { lang, t } = useI18n()
  useTitle(t.notifications.title)
  const nav = useNavigate(), { fail } = useUi()
  const q = useInfiniteQuery({
    queryKey: ['notifications'], initialPageParam: 1, staleTime: 0,
    queryFn: ({ pageParam }) => api<Paged<Notification>>('GET', '/notification', { query: { page: pageParam, limit: 20 } }).then((r) => r.data),
    getNextPageParam: (l) => (l.dataInfo.page < l.dataInfo.totalPages ? l.dataInfo.page + 1 : undefined),
  })
  const list = uniq(q.data?.pages), refresh = () => { void qc.invalidateQueries({ queryKey: ['notifications'] }); void qc.invalidateQueries({ queryKey: ['unread'] }) }
  const all = useMutation({ mutationFn: () => api('PATCH', '/notification/read-all'), onSuccess: refresh, onError: fail })
  const open = (n: Notification) => {
    if (!n.isRead) void api('PATCH', `/notification/read/${n._id}`).then(refresh, () => {})
    nav(n.type === 'follow_request' ? '/friends?tab=requests' : n.targetModel === 'Post' ? `/post/${n.targetId}` : n.targetModel === 'Comment' ? `/comment/${n.targetId}` : `/u/${n.targetId}`)
  }
  return (
    <>
      <div className="page-head"><h1>{t.notifications.title}</h1>{list.some((n) => !n.isRead) && <button className="btn sm ghost" disabled={all.isPending} onClick={() => all.mutate()}><CheckCheck size={17} />{t.notifications.markAllRead}</button>}</div>
      {q.isLoading ? <Spinner /> : q.error && !list.length ? <Failed error={q.error} retry={() => q.refetch()} /> : !list.length ? <Empty icon={<Bell size={26} />} title={t.notifications.empty} /> : (
        <ul className="card notes">{list.map((n) => {
          const p = n.senderId ? toPerson(n.senderId) : { _id: '', name: '', image: null }
          const Icon = KIND_ICON[n.type], text = t.notifications.types[n.type]
          return <li key={n._id}><button className={n.isRead ? '' : 'unread'} onClick={() => open(n)}><span className="note-av"><Avatar p={p} /><i><Icon size={13} /></i></span><span><b><bdi>{personName(p, t)}</bdi></b> {text}<small>{ago(n.createdAt, lang)}</small></span>{!n.isRead && <em aria-label={t.notifications.unreadAria} />}</button></li>
        })}</ul>
      )}
      <More has={q.hasNextPage} busy={q.isFetchingNextPage} load={() => q.fetchNextPage()} />
    </>
  )
}

export function SettingsPage() {
  const { t } = useI18n()
  useTitle(t.settings.title)
  const me = useMe().data?.user, p = useProfile(me?._id ?? '').data, { toast, fail, ask } = useUi()
  const info = useForm(async (v) => {
    const body: Record<string, unknown> = { fName: v.fName, lName: v.lName }
    if (v.age) body.age = Number(v.age)
    if (v.phone) body.phone = v.phone
    await api('PATCH', '/user/profile', { body })
    await Promise.all([qc.invalidateQueries({ queryKey: ['me'] }), qc.invalidateQueries({ queryKey: ['profile'] })])
    toast(t.settings.infoSaved)
  }, ['age', 'phone'])
  const privacy = useMutation({ mutationFn: (status: string) => api('PATCH', '/user/privacy', { body: { status } }), onSuccess: () => toast(t.settings.privacyUpdated), onError: fail, onSettled: () => qc.invalidateQueries({ queryKey: ['profile'] }) })
  const leave = async (all: boolean) => {
    if (all && !(await ask({ title: t.settings.signOutAllTitle, body: t.settings.signOutAllBody, action: t.settings.signOutAllAction, danger: true }))) return
    // actions: 0 = كل الأجهزة، 1 = الجهاز ده بس
    try { await api('POST', '/user/logout', { body: { actions: all ? 0 : 1 } }) } catch (e) { if (all) { fail(e); return } }
    session.set(null); qc.clear()
  }
  const [fName = '', ...rest] = (me?.name ?? '').split(' ')
  return (
    <>
      <div className="page-head"><h1>{t.settings.title}</h1></div>
      <section className="card pad">
        <h2>{t.settings.languageTitle}</h2>
        <p className="muted settings-hint">{t.settings.languageHint}</p>
        <LanguageSelector />
      </section>
      <section className="card pad"><h2>{t.settings.appearanceTitle}</h2><ThemeControls /></section>
      <section className="card pad"><h2>{t.settings.privacyTitle}</h2>
        {p ? <label className="switch"><span><b>{t.settings.privateAccount}</b><small>{t.settings.privateAccountHint}</small></span><input type="checkbox" role="switch" checked={privacy.isPending ? privacy.variables === 'private' : p.isPrivate} disabled={privacy.isPending} onChange={(e) => privacy.mutate(e.target.checked ? 'private' : 'public')} /></label> : <Spinner />}
      </section>
      <section className="card pad"><h2>{t.settings.profileInfoTitle}</h2>
        {me && p ? (
          <form {...info.form} key={me._id}>
            {info.errors._ && <p className="form-error" role="alert">{info.errors._}</p>}
            <div className="two"><Field label={t.settings.firstName} name="fName" defaultValue={fName} error={info.errors.fName} /><Field label={t.settings.lastName} name="lName" defaultValue={rest.join(' ')} error={info.errors.lName} /></div>
            <div className="two"><Field label={t.settings.age} name="age" inputMode="numeric" defaultValue={p.age} error={info.errors.age} /><Field label={t.settings.newPhone} name="phone" inputMode="tel" dir="ltr" error={info.errors.phone} hint={t.settings.newPhoneHint} /></div>
            <Field label={t.settings.email} name="mail" dir="ltr" value={me.email} disabled readOnly />
            <button className="btn" disabled={info.busy}>{info.busy ? t.common.saving : t.settings.saveInfo}</button>
          </form>
        ) : <Spinner />}
      </section>
      <section className="card pad"><h2>{t.settings.securityTitle}</h2>
        <div className="row-btns"><Link className="btn ghost" to="/forgot">{t.settings.changePassword}</Link><button className="btn ghost" onClick={() => leave(false)}><LogOut size={17} />{t.settings.signOut}</button><button className="btn ghost bad" onClick={() => leave(true)}>{t.settings.signOutAll}</button></div>
      </section>
    </>
  )
}
