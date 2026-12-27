import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { api } from '../lib/api'
import { fetchPeople, qc, setFollow, toPerson, useMe } from '../lib/people'
import type { FollowRequest, FollowState, Person } from '../lib/types'
import { useUi } from '../ui/kit'
import { personName, PersonRow } from '../ui/Person'

export function FollowButton({ p, state, small }: { p: Person; state: FollowState; small?: boolean }) {
  const { t } = useI18n()
  const me = useMe().data?.user._id, { fail, ask } = useUi()
  const m = useMutation({ mutationFn: (on: boolean) => setFollow(p._id, on, me!), onError: fail })
  const click = async () => {
    if (state !== 'none' && !(await ask({
      title: state === 'pending' ? t.follow.cancelRequestTitle : t.follow.unfollowTitle(personName(p, t)),
      action: state === 'pending' ? t.follow.cancelRequestAction : t.follow.unfollowAction,
    }))) return
    m.mutate(state === 'none')
  }
  return <button type="button" className={`btn ${small ? 'sm' : ''} ${state === 'none' ? '' : 'ghost'}`} disabled={m.isPending || !me} onClick={click}>{state === 'none' ? <><UserPlus size={17} />{t.follow.follow}</> : state === 'pending' ? t.follow.requested : <><Check size={17} />{t.follow.following}</>}</button>
}

export const useSuggestions = (limit: number) => useQuery({ queryKey: ['suggestions', 'list', limit], queryFn: ({ signal }) => fetchPeople('/user/suggestions', { page: 1, limit }, signal) })
export function Suggestions({ limit }: { limit: number }) {
  const { t } = useI18n()
  const q = useSuggestions(limit)
  const [done, setDone] = useState<Record<string, FollowState>>({})
  const me = useMe().data?.user._id, { fail } = useUi()
  const follow = async (p: Person) => { try { const s = await setFollow(p._id, true, me!); setDone((d) => ({ ...d, [p._id]: s })) } catch (e) { fail(e) } }
  if (!q.data?.data.length) return q.isLoading ? <ul className="people">{[1, 2, 3].map((i) => <li key={i} className="skeleton row-sk" />)}</ul> : <p className="muted">{t.follow.noSuggestions}</p>
  return <ul className="people">{q.data.data.map((p) => (
    <PersonRow key={p._id} p={p} note={p.isPrivate ? t.common.privateAccount : undefined}>
      <button className={`btn sm ${done[p._id] ? 'ghost' : ''}`} disabled={!!done[p._id]} onClick={() => follow(p)}>{done[p._id] === 'pending' ? t.follow.requestedShort : done[p._id] ? t.follow.following : t.follow.follow}</button>
    </PersonRow>
  ))}</ul>
}

export const useRequests = () => useQuery({ queryKey: ['requests'], refetchInterval: 60_000, queryFn: () => api<FollowRequest[]>('GET', '/user/follows/requests').then((r) => r.data.filter((x) => x.followerId)) })
export function Requests({ limit = Infinity }: { limit?: number }) {
  const { t } = useI18n()
  const { data = [] } = useRequests(), { fail, toast } = useUi()
  const m = useMutation({
    mutationFn: ({ id, ok }: { id: string; ok: boolean }) => api(ok ? 'PATCH' : 'DELETE', `/user/follows/requests/${id}/${ok ? 'accept' : 'reject'}`),
    onSuccess: (_, v) => { toast(v.ok ? t.follow.requestAccepted : t.follow.requestRejected); void qc.invalidateQueries({ queryKey: ['me'] }) },
    onError: fail, onSettled: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
  return <ul className="people">{data.slice(0, limit).map((r) => (
    <PersonRow key={r._id} p={toPerson(r.followerId!)} note={t.follow.wantsToFollow}>
      <button className="btn sm" disabled={m.isPending} onClick={() => m.mutate({ id: r.followerId!._id, ok: true })}>{t.follow.accept}</button>
      <button className="btn sm ghost" disabled={m.isPending} onClick={() => m.mutate({ id: r.followerId!._id, ok: false })}>{t.follow.reject}</button>
    </PersonRow>
  ))}</ul>
}
