import { ArrowLeft, ArrowRight, Newspaper, Search as SearchIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { Composer } from '../features/Composer'
import { PostCard } from '../features/PostCard'
import { useI18n } from '../i18n/i18n'
import { api, escapeSearch } from '../lib/api'
import { fetchPeople } from '../lib/people'
import { uniq, useFeed, usePost } from '../lib/posts'
import type { Comment } from '../lib/types'
import { Empty, Failed, More, Spinner, useDebounced, useTitle } from '../ui/kit'
import { PersonRow } from '../ui/Person'

const Skeletons = () => <>{[1, 2, 3].map((i) => <div key={i} className="card skeleton post-sk" />)}</>

function PostList({ search = '' }: { search?: string }) {
  const { t } = useI18n()
  const q = useFeed(search), list = uniq(q.data?.pages)
  if (q.isLoading) return <Skeletons />
  if (q.error && !list.length) return <Failed error={q.error} retry={() => q.refetch()} />
  if (!list.length) return search ? <Empty icon={<SearchIcon size={26} />} title={t.feed.noPostsSearch} /> : <Empty icon={<Newspaper size={26} />} title={t.feed.noPostsYet}>{t.feed.noPostsHint}</Empty>
  return <>{list.map((p) => <PostCard key={p._id} post={p} />)}<More has={q.hasNextPage} busy={q.isFetchingNextPage} load={() => q.fetchNextPage()} error={q.isFetchNextPageError ? q.error : undefined} /></>
}

export function Home() {
  const { t } = useI18n()
  useTitle(t.feed.homeTitle)
  return <><h1 className="sr">{t.feed.homeTitle}</h1><Composer /><PostList /></>
}

export function PostPage() {
  const { dir, t } = useI18n()
  useTitle(t.feed.postTitle)
  const { id = '' } = useParams(), nav = useNavigate(), q = usePost(id)
  return (
    <>
      <div className="page-head"><button className="icon-btn" aria-label={t.common.back} onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}>{dir === 'rtl' ? <ArrowRight size={21} /> : <ArrowLeft size={21} />}</button><h1>{t.feed.postTitle}</h1></div>
      {q.isLoading ? <Skeletons /> : q.data ? <PostCard post={q.data} open /> : <Failed error={q.error} />}
    </>
  )
}

/** إشعار على تعليق: الباك بيبعت ID التعليق، فبنجيب منه المنشور */
export function CommentRedirect() {
  const { id = '' } = useParams()
  const q = useQuery({ queryKey: ['comment-post', id], queryFn: () => api<Omit<Comment, 'postId'> & { postId: { _id: string } }>('GET', `/comment/get-one/${id}`).then((r) => r.data.postId._id) })
  return q.data ? <Navigate to={`/post/${q.data}`} replace /> : q.error ? <Failed error={q.error} /> : <Spinner />
}

export function SearchPage() {
  const { t } = useI18n()
  useTitle(t.feed.searchTitle)
  const [params, set] = useSearchParams(), q = params.get('q') ?? '', tab = params.get('tab') ?? 'people'
  const [text, setText] = useState(q), d = useDebounced(text.trim())
  useEffect(() => setText(q), [q])
  useEffect(() => { if (d !== q && d === text.trim()) set({ q: d, tab }, { replace: true }) }, [d])
  const people = useQuery({ queryKey: ['search', q], enabled: !!q && tab === 'people', queryFn: ({ signal }) => fetchPeople('/user/users/search', { search: escapeSearch(q), limit: 30 }, signal) })
  return (
    <>
      <div className="page-head"><h1>{t.feed.searchTitle}</h1></div>
      <label className="search big only-small-block"><SearchIcon size={19} aria-hidden /><input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.shell.searchPlaceholder} aria-label={t.common.search} /></label>
      <div className="tabs">{[['people', t.feed.tabPeople], ['posts', t.feed.tabPosts]].map(([k, l]) => <Link key={k} replace to={`?q=${encodeURIComponent(q)}&tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{l}</Link>)}</div>
      {!q ? <Empty icon={<SearchIcon size={26} />} title={t.feed.searchPrompt} /> : tab === 'posts' ? <PostList search={q} /> : people.isLoading ? <Spinner /> : people.error ? <Failed error={people.error} retry={() => people.refetch()} />
        : people.data?.data.length ? <div className="card pad"><ul className="people">{people.data.data.map((p) => <PersonRow key={p._id} p={p} note={p.isPrivate ? t.common.privateAccount : undefined}><Link className="btn sm ghost" to={`/u/${p._id}`}>{t.feed.viewProfile}</Link></PersonRow>)}</ul></div>
        : <Empty icon={<SearchIcon size={26} />} title={t.feed.noPeopleFound(q)} />}
    </>
  )
}
