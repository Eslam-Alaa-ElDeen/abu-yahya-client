import { ImagePlus, Send, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { api, safeText } from '../lib/api'
import { ago, full } from '../lib/format'
import { qc, useMe, usePerson } from '../lib/people'
import { patchComment, patchPost, toggleReaction, uniq, useComments } from '../lib/posts'
import { myId } from '../lib/session'
import type { Comment, Post, ReactionKind } from '../lib/types'
import { Failed, Spinner, useUi } from '../ui/kit'
import { Avatar, Name } from '../ui/Person'
import { Photos, Thumbs, usePhotos } from './Photos'
import { ReactionBar } from './Reactions'

export function Comments({ post }: { post: Post }) {
  const { t } = useI18n()
  const q = useComments(post._id), list = uniq(q.data?.pages)
  return (
    <section className="comments" aria-label={t.comments.sectionAria}>
      <CommentForm post={post} />
      {q.isLoading ? <Spinner /> : q.error && !list.length ? <Failed error={q.error} retry={() => q.refetch()} /> : (
        <>
          {!list.length && <p className="muted center">{t.comments.empty}</p>}
          <ul>{list.map((c) => <CommentItem key={c._id} c={c} post={post} root={c._id} />)}</ul>
          {q.hasNextPage && <button className="link" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>{t.comments.older}</button>}
        </>
      )}
    </section>
  )
}

function CommentItem({ c, post, root }: { c: Comment; post: Post; root: string }) {
  const { lang, t } = useI18n()
  const me = myId(), p = usePerson(c.author), { fail, ask, toast } = useUi()
  const [mode, setMode] = useState<'reply' | 'edit' | null>(null)
  const react = async (kind: ReactionKind) => {
    const before = c.reactions
    patchComment(post._id, c._id, (x) => ({ ...x, reactions: toggleReaction(x.reactions, me, kind) }))
    try { const { data } = await api<Comment>('POST', `/comment/reaction/${c._id}`, { body: { reaction: kind } }); patchComment(post._id, c._id, (x) => ({ ...x, reactions: data.reactions })) }
    catch (e) { patchComment(post._id, c._id, (x) => ({ ...x, reactions: before })); fail(e) }
  }
  const remove = async () => {
    if (!(await ask({ title: t.comments.deleteTitle, body: c.replies?.length ? t.comments.deleteBodyReplies : undefined, action: t.common.delete, danger: true }))) return
    try {
      await api('DELETE', `/comment/delete/${c._id}`)
      patchComment(post._id, c._id, () => null)
      patchPost(post._id, (x) => ({ ...x, comments: x.comments?.filter((k) => k._id !== c._id && k.replyCommentId !== c._id) }))
      toast(t.comments.deleted)
    } catch (e) { fail(e) }
  }
  return (
    <li className="comment">
      <Link to={`/u/${c.author}`} tabIndex={-1} aria-hidden><Avatar p={p} size={34} /></Link>
      <div>
        {mode === 'edit' ? <CommentForm post={post} edit={c} onDone={() => setMode(null)} /> : (
          <>
            <div className="bubble-c"><Name p={p} />{c.content?.trim() && <p dir="auto">{c.content.trim()}</p>}</div>
            <Photos keys={c.attachment ?? []} />
            <div className="comment-tools">
              <time dateTime={c.createdAt} title={full(c.createdAt, lang)}>{ago(c.createdAt, lang)}</time>
              <ReactionBar small list={c.reactions} me={me} onReact={react} />
              <button className="link quiet" onClick={() => setMode(mode === 'reply' ? null : 'reply')}>{t.comments.reply}</button>
              {c.author === me && <><button className="link quiet" onClick={() => setMode('edit')}>{t.common.edit}</button><button className="link quiet bad" onClick={remove}>{t.common.delete}</button></>}
            </div>
          </>
        )}
        {!!c.replies?.length && <ul>{c.replies.map((r) => <CommentItem key={r._id} c={r} post={post} root={root} />)}</ul>}
        {/* الباك بيرجّع مستوى واحد من الردود، فالرد على رد بيتسجل على التعليق الأصلي */}
        {mode === 'reply' && <CommentForm post={post} replyTo={root} onDone={() => setMode(null)} />}
      </div>
    </li>
  )
}

function CommentForm({ post, replyTo, edit, onDone }: { post: Post; replyTo?: string; edit?: Comment; onDone?: () => void }) {
  const { t } = useI18n()
  const me = useMe().data?.user, { fail } = useUi()
  const [text, setText] = useState(edit?.content?.trim() ?? ''), [busy, setBusy] = useState(false)
  const photos = usePhotos(1), file = useRef<HTMLInputElement>(null)
  const body = text.trim(), short = body.length > 0 && body.length < 5
  const ready = !busy && !short && (body.length > 0 || photos.files.length > 0)
  const submit = async () => {
    setBusy(true)
    try {
      if (edit) {
        const { data } = await api<Comment>('PATCH', `/comment/updateComment/${edit._id}`, { body: { content: safeText(body) } })
        patchComment(post._id, edit._id, (c) => ({ ...c, content: data.content }))
      } else {
        const f = new FormData()
        if (body) f.set('content', safeText(body))
        f.set('postId', post._id)
        if (replyTo) f.set('replyCommentId', replyTo)
        photos.files.forEach((x) => f.append('attachment', x))
        const { data } = await api<Comment>('POST', replyTo ? '/comment/reply' : '/comment/create', { form: f })
        patchPost(post._id, (p) => ({ ...p, comments: [...(p.comments ?? []), data] }))
        await qc.invalidateQueries({ queryKey: ['comments', post._id] })
      }
      setText(''); photos.clear(); onDone?.()
    } catch (e) { fail(e) } finally { setBusy(false) }
  }
  return (
    <form className="comment-form" onSubmit={(e) => { e.preventDefault(); if (ready) void submit() }}>
      {!edit && <Avatar p={me} size={34} />}
      <div>
        <div className="comment-input">
          <textarea rows={1} dir="auto" maxLength={500} value={text} autoFocus={!!(replyTo || edit)} onChange={(e) => setText(e.target.value)} aria-label={replyTo ? t.comments.replyAria : t.comments.commentAria} placeholder={replyTo ? t.comments.replyPlaceholder : t.comments.commentPlaceholder}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (ready) void submit() } if (e.key === 'Escape' && onDone) onDone() }} />
          {!edit && <><input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void photos.add(e.target.files); e.target.value = '' }} /><button type="button" className="icon-btn" aria-label={t.comments.addPhoto} disabled={photos.files.length > 0} onClick={() => file.current?.click()}><ImagePlus size={18} /></button></>}
          {onDone && <button type="button" className="icon-btn" aria-label={t.common.cancel} onClick={onDone}><X size={18} /></button>}
          <button className="icon-btn send" aria-label={edit ? t.common.save : t.comments.send} disabled={!ready}><Send size={18} /></button>
        </div>
        {short && <p className="hint">{t.comments.minChars}</p>}
        <Thumbs urls={photos.urls} onRemove={photos.remove} />
      </div>
    </form>
  )
}
