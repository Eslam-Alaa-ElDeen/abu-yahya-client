import { useInfiniteQuery, useQuery, type InfiniteData } from '@tanstack/react-query'
import { api, escapeSearch } from './api'
import { qc } from './people'
import type { Comment, Paged, Post, Reaction, ReactionKind } from './types'

export const authorId = (p: Pick<Post, 'author'>) => (typeof p.author === 'string' ? p.author : p.author?._id ?? '')
const fetchPosts = (page: number, limit: number, search?: string, signal?: AbortSignal) =>
  api<Paged<Post>>('GET', '/post/list', { query: { page, limit, search }, signal }).then((r) => r.data)
const nextPage = <T,>(l: Paged<T>) => (l.dataInfo.page < l.dataInfo.totalPages ? l.dataInfo.page + 1 : undefined)

export const useFeed = (search = '', enabled = true) => useInfiniteQuery({
  queryKey: ['posts', 'feed', search], enabled, initialPageParam: 1,
  queryFn: ({ pageParam, signal }) => fetchPosts(pageParam, 10, search && escapeSearch(search), signal),
  getNextPageParam: nextPage,
})

export const useMyPosts = (enabled = true) => useInfiniteQuery({
  queryKey: ['posts', 'my'], enabled, initialPageParam: 1,
  queryFn: ({ pageParam, signal }) =>
    api<Paged<Post>>('GET', '/post/myPosts', { query: { page: pageParam, limit: 10 }, signal }).then((r) => r.data),
  getNextPageParam: nextPage,
})

/* مفيش endpoint لمنشورات شخص واحد. بنمشي في القايمة العامة على دفعات ونقف أول ما نلاقي كفاية */
type Scan = { data: Post[]; next?: number }
export const useUserPosts = (uid: string, enabled: boolean) => useInfiniteQuery({
  queryKey: ['posts', 'user', uid], enabled, initialPageParam: 1,
  queryFn: async ({ pageParam, signal }): Promise<Scan> => {
    const data: Post[] = []
    let next: number | undefined = pageParam
    for (let i = 0; i < 4 && next && data.length < 6; i++) {
      const p: Paged<Post> = await fetchPosts(next, 50, undefined, signal)
      data.push(...p.data.filter((x) => authorId(x) === uid))
      next = nextPage(p)
    }
    return { data, next }
  },
  getNextPageParam: (l: Scan) => l.next,
})
export const usePost = (id: string) => useQuery({ queryKey: ['post', id], queryFn: ({ signal }) => api<Post>('GET', `/post/get-post/${id}`, { signal }).then((r) => r.data) })

export const uniq = <T extends { _id: string }>(pages: { data: T[] }[] | undefined) => {
  const seen = new Set<string>()
  return (pages ?? []).flatMap((p) => p.data).filter((x) => !seen.has(x._id) && !!seen.add(x._id))
}

/** بيعدّل المنشور في كل القوايم المحفوظة. null = احذفه */
export function patchPost(id: string, fn: (p: Post) => Post | null) {
  const one = (p: Post) => (p._id === id ? fn(p) : p)
  qc.setQueriesData<InfiniteData<{ data: Post[] }>>({ queryKey: ['posts'] }, (d) => d && {
    ...d, pages: d.pages.map((pg) => ({ ...pg, data: pg.data.map(one).filter((p): p is Post => !!p) })),
  })
  qc.setQueryData<Post>(['post', id], (p) => (p ? fn(p) ?? undefined : p))
}
/** الباك بيرجّع المنشور بعد التعديل من غير التعليقات ولا بيانات الكاتب */
export const mergePost = (p: Post) => patchPost(p._id, (old) => ({ ...old, ...p, author: old.author, comments: old.comments }))

export function toggleReaction(list: Reaction[] | undefined, me: string, kind: ReactionKind): Reaction[] {
  const mine = list?.find((r) => r.createdBy === me)
  const rest = (list ?? []).filter((r) => r.createdBy !== me)
  return mine?.reaction === kind ? rest : [...rest, { createdBy: me, reaction: kind }]
}

export const useComments = (postId: string) => useInfiniteQuery({
  queryKey: ['comments', postId], initialPageParam: 1,
  queryFn: ({ pageParam, signal }) => api<Paged<Comment>>('GET', `/comment/list/${postId}`, { query: { page: pageParam, limit: 10 }, signal }).then((r) => r.data),
  getNextPageParam: nextPage,
})
export function patchComment(postId: string, id: string, fn: (c: Comment) => Comment | null) {
  const walk = (list: Comment[]): Comment[] => list.map((c) => (c._id === id ? fn(c) : c.replies ? { ...c, replies: walk(c.replies) } : c)).filter((c): c is Comment => !!c)
  qc.setQueryData<InfiniteData<Paged<Comment>>>(['comments', postId], (d) => d && { ...d, pages: d.pages.map((p) => ({ ...p, data: walk(p.data) })) })
}
