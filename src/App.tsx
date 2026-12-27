import { useEffect, useSyncExternalStore } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router'
import { useI18n } from './i18n/i18n'
import { ChatProvider } from './lib/chat'
import { qc } from './lib/people'
import { claims, session } from './lib/session'
import { NotificationsPage, SettingsPage } from './pages/account'
import { Forgot, Login, Signup, Verify } from './pages/auth'
import { CommentRedirect, Home, PostPage, SearchPage } from './pages/feed'
import { MessagesPage } from './pages/messages'
import { FriendsPage, ProfilePage } from './pages/people'
import { Empty } from './ui/kit'
import { Shell } from './ui/Shell'

export function App() {
  const { t } = useI18n()
  const tokens = useSyncExternalStore(session.subscribe, session.get)
  const me = tokens ? claims(tokens.access_token).sub : undefined
  useEffect(() => { if (!me) qc.clear() }, [me])
  if (!me) return (
    <Routes>
      <Route path="/login" element={<Login />} /><Route path="/signup" element={<Signup />} /><Route path="/verify" element={<Verify />} /><Route path="/forgot" element={<Forgot />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
  return (
    <ChatProvider key={me} me={me}>
      <Routes>
        <Route path="/forgot" element={<Forgot />} />
        {['/login', '/signup', '/verify'].map((p) => <Route key={p} path={p} element={<Navigate to="/" replace />} />)}
        <Route element={<Shell />}>
          <Route index element={<Home />} /><Route path="post/:id" element={<PostPage />} /><Route path="comment/:id" element={<CommentRedirect />} /><Route path="u/:id" element={<ProfilePage />} />
          <Route path="search" element={<SearchPage />} /><Route path="friends" element={<FriendsPage />} /><Route path="messages" element={<MessagesPage />} /><Route path="messages/:kind/:id" element={<MessagesPage />} />
          <Route path="notifications" element={<NotificationsPage />} /><Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Empty icon="404" title={t.common.notFoundTitle}><Link className="btn" to="/">{t.common.homeBtn}</Link></Empty>} />
        </Route>
      </Routes>
    </ChatProvider>
  )
}
