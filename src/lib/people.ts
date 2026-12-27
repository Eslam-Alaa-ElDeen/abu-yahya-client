import { QueryClient, useQuery } from '@tanstack/react-query'
import { api } from './api'
import { ApiError } from './errors'
import type { FollowState, Me, Paged, Person, Profile, RawUser } from './types'

export const qc = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status > 0 && e.status < 500),
      refetchOnWindowFocus: false,
    },
  },
})

export const toPerson = (u: RawUser): Person => ({
  _id: u._id, name: u.fullName || `${u.fName ?? ''} ${u.lName ?? ''}`.trim(), image: u.image ?? u.profilePicture ?? null,
})

type RawProfile = { fName: string; lName?: string; profilePicture?: string; age?: number; gender?: string; profileStatus?: string; followersCount: number; followingCount: number }
async function fetchProfile(id: string, signal?: AbortSignal): Promise<Profile> {
  const { data: p } = await api<RawProfile>('GET', `/user/profile/${id}`, { signal })
  const isPrivate = p.profileStatus === 'private'
  return {
    ...toPerson({ _id: id, fName: p.fName, lName: p.lName, profilePicture: p.profilePicture }),
    isPrivate, followers: p.followersCount, following: p.followingCount, age: p.age,
    // الحساب الخاص بيرجع من غير النوع والسن لو أنا مش من متابعيه
    canSee: !isPrivate || p.gender !== undefined,
  }
}
export const useProfile = (id: string) => useQuery({
  queryKey: ['profile', id],
  queryFn: async ({ signal }) => { const p = await fetchProfile(id, signal); seedPeople([p], true); return p },
})

/* قوايم المنشورات والتعليقات بترجّع ID الكاتب بس. بنجيب اسمه وصورته مرة ونحفظهم */
export const usePerson = (id: string | undefined) => useQuery({
  queryKey: ['person', id], enabled: !!id, staleTime: 10 * 60_000, gcTime: 60 * 60_000,
  queryFn: async (): Promise<Person> => {
    try { const { _id, name, image } = await fetchProfile(id!); return { _id, name, image } }
    catch (e) { if (e instanceof ApiError && e.status === 404) return { _id: id!, name: '', image: null, gone: true }; throw e }
  },
}).data
export function seedPeople(list: Person[], overwrite = false) {
  for (const { _id, name, image } of list) {
    const key = ['person', _id]
    if (overwrite || !qc.getQueryData(key)) qc.setQueryData(key, { _id, name, image })
  }
}

type RawMe = { user: { _id: string; name: string; email: string; gender: string; image: string | null; friends: (RawUser | null)[] }; groups: Me['groups'] }
export async function fetchMe(): Promise<Me> {
  const { data } = await api<RawMe>('GET', '/user/profile')
  const { friends: raw, ...user } = data.user
  user.name = user.name.replace(/\s*undefined$/, '')
  const friends = raw.filter((f): f is RawUser => !!f).map(toPerson)
  seedPeople([user, ...friends], true)
  return { user, friends, groups: data.groups }
}
export const useMe = () => useQuery({ queryKey: ['me'], queryFn: fetchMe, staleTime: 60_000 })

type Found = { _id: string; fName: string; lName: string; fullName: string; profilePicture: string | null; isPrivate: boolean }
export type FoundPerson = Person & { isPrivate: boolean }
export async function fetchPeople(path: string, query: Record<string, string | number | undefined>, signal?: AbortSignal): Promise<Paged<FoundPerson>> {
  const { data } = await api<Paged<Found>>('GET', path, { query, signal })
  const list = data.data.map((u) => ({ ...toPerson(u), isPrivate: u.isPrivate }))
  seedPeople(list)
  return { dataInfo: data.dataInfo, data: list }
}

/* مفيش endpoint بيقول "هل أتابع فلان؟"، بس الاقتراحات بترجّع كل اللي مش بتابعهم مرتبين بتاريخ التسجيل.
   تاريخ التسجيل موجود جوه الـ ObjectId نفسه، فبنوصل للصفحة الصح ببحث ثنائي بدل ما نلف عليها كلها. */
const born = (id: string) => parseInt(id.slice(0, 8), 16)
const SLACK = 10
const suggestionPage = (page: number) => qc.fetchQuery({ queryKey: ['suggestions', 'scan', page], staleTime: 60_000, queryFn: () => fetchPeople('/user/suggestions', { page, limit: 100 }) })
async function isStranger(id: string): Promise<boolean> {
  const t = born(id)
  let lo = 1, hi = Math.max(1, (await suggestionPage(1)).dataInfo.totalPages)
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const { data } = await suggestionPage(mid)
    if (data.some((p) => p._id === id)) return true
    if (!data.length) { hi = mid - 1; continue }
    const newest = born(data[0]!._id), oldest = born(data.at(-1)!._id)
    if (t > newest + SLACK) hi = mid - 1
    else if (t < oldest - SLACK) lo = mid + 1
    else {
      for (const n of [mid - 1, mid + 1]) if (n >= lo && n <= hi && (await suggestionPage(n)).data.some((p) => p._id === id)) return true
      return false
    }
  }
  return false
}
export const useFollowState = (id: string, me: Me | undefined, profile: Profile | undefined) => useQuery({
  queryKey: ['follow', id], enabled: !!me && !!profile && me.user._id !== id, staleTime: 60_000,
  queryFn: async (): Promise<FollowState> => {
    if (me!.friends.some((f) => f._id === id)) return 'following'
    if (profile!.isPrivate && profile!.canSee) return 'following'
    if (await isStranger(id)) return 'none'
    return profile!.isPrivate ? 'pending' : 'following'
  },
})
export async function setFollow(id: string, on: boolean, me: string): Promise<FollowState> {
  const body = { followerId: me, followingId: id }
  let state: FollowState = 'none'
  if (on) {
    const r = await api('POST', '/follow', { body })
    state = /request sent/i.test(r.extra ?? '') ? 'pending' : 'following'
  } else await api('DELETE', '/follow/unFollow', { body })
  qc.setQueryData(['follow', id], state)
  void qc.invalidateQueries({ queryKey: ['suggestions', 'scan'] })
  void qc.invalidateQueries({ queryKey: ['profile'] })
  void qc.invalidateQueries({ queryKey: ['me'] })
  return state
}
