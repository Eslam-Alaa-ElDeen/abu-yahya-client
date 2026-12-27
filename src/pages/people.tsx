import { Camera, Lock, MessageCircle, Newspaper, Settings, Users } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { OrbitCover } from '../brand/Logo'
import { FollowButton, Requests, Suggestions, useRequests } from '../features/Follow'
import { PostCard } from '../features/PostCard'
import { useI18n } from '../i18n/i18n'
import { api } from '../lib/api'
import { compact, plural } from '../lib/format'
import { prepareImage } from '../lib/images'
import { qc, useFollowState, useMe, useProfile } from '../lib/people'
import { uniq, useMyPosts, useUserPosts } from '../lib/posts'
import { myId } from '../lib/session'
import { Empty, Failed, Spinner, useTitle, useUi } from '../ui/kit'
import { Avatar, personName, PersonRow } from '../ui/Person'

export function ProfilePage() {
  const { id = '' } = useParams()
  return <Profile key={id} id={id} />
}

function Profile({ id }: { id: string }) {
  const { lang, t } = useI18n()
  const me = useMe().data, q = useProfile(id), p = q.data, mine = (me?.user._id ?? myId()) === id
  const follow = useFollowState(id, me, p), friend = me?.friends.some((f) => f._id === id)
  useTitle(p ? personName(p, t) : t.people.profileFallback)
  if (q.isLoading) return <div className="card skeleton profile-sk" />
  if (!p) return <Failed error={q.error} retry={() => q.refetch()} />
  const visible = mine || p.canSee
  const name = personName(p, t)
  return (
    <>
      <section className="card profile">
        <OrbitCover seed={id} />
        <div className="profile-row">
          {mine ? <AvatarEditor name={name} image={p.image} /> : <Avatar p={p} size={112} />}
          <div className="profile-actions">
            {mine ? <Link to="/settings" className="btn ghost"><Settings size={17} />{t.people.editProfile}</Link> : <>
              {follow.data && <FollowButton p={p} state={follow.data} />}
              <Link to={`/messages/u/${id}`} className="btn ghost"><MessageCircle size={17} />{t.people.message}</Link></>}
          </div>
        </div>
        <h1><bdi>{name}</bdi>{p.isPrivate && <Lock size={18} aria-label={t.common.privateAccount} />}</h1>
        {friend && <p className="tag">{t.people.mutualFriend}</p>}
        <dl><div><dt>{t.people.followers}</dt><dd>{compact(p.followers, lang)}</dd></div><div><dt>{t.people.following}</dt><dd>{compact(p.following, lang)}</dd></div>{mine && <div><dt>{t.people.friendsStat}</dt><dd>{compact(me!.friends.length, lang)}</dd></div>}{visible && p.age && <div><dt>{t.people.ageStat}</dt><dd>{p.age}</dd></div>}</dl>
      </section>
      {visible ? <UserPosts id={id} mine={mine} /> : <Empty icon={<Lock size={26} />} title={t.people.privateTitle}>{follow.data === 'pending' ? t.people.privatePending : t.people.privateHint}</Empty>}
    </>
  )
}

function UserPosts({ id, mine }: { id: string; mine: boolean }) {
  const { t } = useI18n()
  const myQ = useMyPosts(mine)
  const userQ = useUserPosts(id, !mine)
  const q = mine ? myQ : userQ, list = uniq(q.data?.pages)
  if (q.isLoading) return <Spinner />
  if (q.error && !list.length) return <Failed error={q.error} retry={() => q.refetch()} />
  return (
    <>
      {list.map((p) => <PostCard key={p._id} post={p} />)}
      {q.isFetchNextPageError ? <Failed error={q.error} retry={() => q.fetchNextPage()} />
        : q.hasNextPage ? <button className="btn ghost center-btn" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>{q.isFetchingNextPage ? (mine ? `${t.common.loading}…` : t.people.searchingPosts) : t.people.olderPosts}</button>
        : !list.length && <Empty icon={<Newspaper size={26} />} title={mine ? t.people.noOwnPosts : t.people.noVisiblePosts}>{mine && <Link className="btn" to="/">{t.people.writePost}</Link>}</Empty>}
    </>
  )
}

function AvatarEditor({ name, image }: { name: string; image: string | null }) {
  const { t } = useI18n()
  const file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), { fail, toast } = useUi()
  const pick = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try {
      const form = new FormData(); form.set('attachment', await prepareImage(f))
      await api('PATCH', '/user/profile-image', { form })
      await Promise.all([qc.invalidateQueries({ queryKey: ['me'] }), qc.invalidateQueries({ queryKey: ['profile'] })])
      toast(t.people.photoUpdated)
    } catch (e) { fail(e) } finally { setBusy(false) }
  }
  return <div className={busy ? 'avatar-edit busy' : 'avatar-edit'}><Avatar p={{ name, image }} size={112} /><input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} /><button type="button" className="icon-btn" aria-label={t.people.changePhotoAria} disabled={busy} onClick={() => file.current?.click()}><Camera size={18} /></button></div>
}

export function FriendsPage() {
  const { lang, t } = useI18n()
  useTitle(t.people.friendsTitle)
  const [params] = useSearchParams(), asks = useRequests(), me = useMe(), friends = me.data?.friends ?? []
  const tab = params.get('tab') ?? (asks.data?.length ? 'requests' : 'friends')
  return (
    <>
      <div className="page-head"><h1>{t.people.friendsTitle}</h1>{!!friends.length && <span className="muted">{plural(friends.length, 'friends', lang)}</span>}</div>
      <div className="tabs">{[['friends', t.people.myFriends], ['requests', `${t.people.requestsTab}${asks.data?.length ? ` (${asks.data.length})` : ''}`], ['suggestions', t.people.suggestionsTab]].map(([k, l]) => <Link key={k} replace to={`?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{l}</Link>)}</div>
      {tab === 'suggestions' ? <div className="card pad"><Suggestions limit={50} /></div>
        : tab === 'requests' ? (asks.data?.length ? <div className="card pad"><Requests /></div> : asks.isLoading ? <Spinner /> : <Empty icon={<Users size={26} />} title={t.people.noRequests} />)
        : me.isLoading ? <Spinner /> : friends.length ? <div className="card pad"><ul className="people">{friends.map((f) => <PersonRow key={f._id} p={f}><Link className="btn sm ghost" to={`/messages/u/${f._id}`}><MessageCircle size={16} />{t.people.message}</Link></PersonRow>)}</ul></div>
        : <Empty icon={<Users size={26} />} title={t.picker.noFriends}>{t.picker.noFriendsHint} <Link to="?tab=suggestions">{t.people.browseSuggestions}</Link></Empty>}
    </>
  )
}
