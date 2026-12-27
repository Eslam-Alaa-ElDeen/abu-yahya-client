import { useQuery } from '@tanstack/react-query'
import { Bell, House, MessageCircle, Palette, Search, Settings, User, Users, WifiOff } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Logo } from '../brand/Logo'
import { Requests, Suggestions, useRequests } from '../features/Follow'
import { useI18n } from '../i18n/i18n'
import { api } from '../lib/api'
import { useChat, useConversations } from '../lib/chat'
import { useMe } from '../lib/people'
import { ThemeControls } from '../theme/ThemePanel'
import { Modal } from './kit'
import { Avatar } from './Person'

export const useUnread = () => useQuery({ queryKey: ['unread'], refetchInterval: 30_000, queryFn: () => api<{ count: number }>('GET', '/notification/count-unread').then((r) => r.data.count) })

export function Shell() {
  const { t } = useI18n()
  const me = useMe().data, loc = useLocation(), nav = useNavigate()
  const [panel, setPanel] = useState(false)
  const notes = useUnread().data ?? 0, asks = useRequests().data?.length ?? 0, chats = useConversations().unread
  const { online } = useChat(), [late, setLate] = useState(false)
  useEffect(() => { if (online) { setLate(false); return } const tm = setTimeout(() => setLate(true), 4000); return () => clearTimeout(tm) }, [online])
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  const wide = loc.pathname.startsWith('/messages')
  const find = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get('q')).trim(); if (q) nav(`/search?q=${encodeURIComponent(q)}`) }

  const links = [
    { key: 'home', to: '/', label: t.nav.home, Icon: House, n: 0 },
    { key: 'friends', to: '/friends', label: t.nav.friends, Icon: Users, n: asks },
    { key: 'messages', to: '/messages', label: t.nav.messages, Icon: MessageCircle, n: chats },
    { key: 'notifications', to: '/notifications', label: t.nav.notifications, mobileLabel: t.nav.notificationsMobile, Icon: Bell, n: notes },
    { key: 'profile', to: me ? `/u/${me.user._id}` : '#', label: t.nav.profile, Icon: User, n: 0 },
    { key: 'settings', to: '/settings', label: t.nav.settings, Icon: Settings, n: 0 },
  ]
  return (
    <div className={wide ? 'shell wide' : 'shell'}>
      <a className="skip" href="#main">{t.nav.skipToContent}</a>
      <div className="topbar"><div>
        <Link to="/" aria-label={t.shell.logoAria}><Logo /></Link>
        <form className="search" role="search" onSubmit={find} key={loc.search}><Search size={18} aria-hidden /><input name="q" type="search" placeholder={t.shell.searchPlaceholder} aria-label={t.common.search} defaultValue={new URLSearchParams(loc.search).get('q') ?? ''} /></form>
        <Link to="/search" className="icon-btn only-small" aria-label={t.common.search}><Search size={21} /></Link>
        <button type="button" className="icon-btn" aria-label={t.shell.appearanceAria} onClick={() => setPanel(true)}><Palette size={21} /></button>
        <Link to="/settings" className="icon-btn only-small" aria-label={t.nav.settings}><Settings size={21} /></Link>
        {me && <Link to={`/u/${me.user._id}`} className="not-small" aria-label={t.shell.myProfileAria}><Avatar p={me.user} size={38} /></Link>}
      </div></div>
      {late && <p className="offline" role="status"><WifiOff size={16} aria-hidden />{t.shell.offlineBanner}</p>}
      <div className="columns">
        <nav className="nav" aria-label={t.nav.mainLabel}>{links.map(({ key, to, label, mobileLabel, Icon, n }, i) => (
          <NavLink key={key} to={to} end={to === '/'} className={i === 5 ? 'not-small' : undefined}>
            <span className="nav-ico"><Icon size={23} aria-hidden />{n > 0 && <b aria-label={t.nav.newCount(n)}>{n > 99 ? '99+' : n}</b>}</span>
            {mobileLabel && mobileLabel !== label ? (
              <><span className="not-small">{label}</span><span className="only-small-inline">{mobileLabel}</span></>
            ) : <span>{label}</span>}
          </NavLink>
        ))}</nav>
        <main id="main" tabIndex={-1}><Outlet /></main>
        {!wide && <aside className="side">
          {asks > 0 && <section><h2>{t.shell.followRequests} <Link to="/friends">{t.shell.seeAll}</Link></h2><Requests limit={3} /></section>}
          <section><h2>{t.shell.peopleMayKnow} <Link to="/friends?tab=suggestions">{t.shell.more}</Link></h2><Suggestions limit={5} /></section>
        </aside>}
      </div>
      {panel && <Modal title={t.shell.appearanceTitle} className="theme-modal" onClose={() => setPanel(false)}><ThemeControls /></Modal>}
    </div>
  )
}
