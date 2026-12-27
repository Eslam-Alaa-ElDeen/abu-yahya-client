import { Ellipsis, Link2, MessageSquare, Pencil, Trash2 } from 'lucide-react'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { api } from '../lib/api'
import { ago, full, plural } from '../lib/format'
import { usePerson } from '../lib/people'
import { authorId, patchPost, toggleReaction } from '../lib/posts'
import { myId } from '../lib/session'
import type { Post, ReactionKind } from '../lib/types'
import { Modal, useUi } from '../ui/kit'
import { Avatar, Name } from '../ui/Person'
import { Comments } from './Comments'
import { Composer, PRIVACY_ICONS } from './Composer'
import { Photos } from './Photos'
import { ReactionBar, WhoReacted } from './Reactions'

export function PostCard({ post, open: initial = false }: { post: Post; open?: boolean }) {
  const { lang, t } = useI18n()
  const me = myId(), uid = authorId(post), author = usePerson(uid), nav = useNavigate()
  const { toast, fail, ask } = useUi()
  const [open, setOpen] = useState(initial), [editing, setEditing] = useState(false), [long, setLong] = useState(false)
  const text = post.content?.trim() ?? '', mine = uid === me
  const PIcon = PRIVACY_ICONS[post.privacy], pLabel = t.composer.privacy[post.privacy]

  const react = async (kind: ReactionKind) => {
    const before = post.reactions
    patchPost(post._id, (p) => ({ ...p, reactions: toggleReaction(p.reactions, me, kind) }))
    try {
      const { data } = await api<Post>('POST', `/post/reaction/${post._id}`, { body: { reaction: kind } })
      patchPost(post._id, (p) => ({ ...p, reactions: data.reactions }))
    } catch (e) { patchPost(post._id, (p) => ({ ...p, reactions: before })); fail(e) }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(`${location.origin}/post/${post._id}`); toast(t.post.linkCopied) } catch { toast(t.post.copyFailed, true) } }
  const remove = async () => {
    if (!(await ask({ title: t.post.deleteTitle, body: t.post.deleteBody, action: t.common.delete, danger: true }))) return
    try { await api('DELETE', `/post/delete/${post._id}`); patchPost(post._id, () => null); toast(t.post.deleted); if (initial) nav('/') } catch (e) { fail(e) }
  }
  const count = post.comments?.length
  const cut = text.length > 480 && !long
  return (
    <article className="card post">
      <header>
        <Link to={`/u/${uid}`} tabIndex={-1} aria-hidden><Avatar p={author} /></Link>
        <div>
          <div className="who"><Name p={author} />{!!post.mentions?.length && <>{t.post.withMentions}{post.mentions.map((m, i) => <Fragment key={m}>{i > 0 && t.common.listSep}<Mention id={m} /></Fragment>)}</>}</div>
          <div className="meta"><Link to={`/post/${post._id}`} title={full(post.createdAt, lang)}>{ago(post.createdAt, lang)}</Link><span title={pLabel}><PIcon size={13} aria-label={pLabel} /></span></div>
        </div>
        {(mine || post.allowShare !== false) && (
          <Menu label={t.post.optionsAria}>
            {post.allowShare !== false && <button onClick={copy}><Link2 size={17} />{t.post.copyLink}</button>}
            {mine && <button onClick={() => setEditing(true)}><Pencil size={17} />{t.common.edit}</button>}
            {mine && <button className="bad" onClick={remove}><Trash2 size={17} />{t.common.delete}</button>}
          </Menu>
        )}
      </header>
      {text && <p className={text.length < 90 && !post.attachment?.length ? 'body big' : 'body'} dir="auto">{cut ? `${text.slice(0, 420).trimEnd()}… ` : text}{cut && <button className="link" onClick={() => setLong(true)}>{t.post.showMore}</button>}</p>}
      <Photos keys={post.attachment ?? []} />
      <footer>
        <ReactionBar list={post.reactions} me={me} onReact={react} />
        <WhoReacted list={post.reactions ?? []} />
        <button type="button" className="tool comments-btn" aria-expanded={open} onClick={() => setOpen(!open)}><MessageSquare size={19} /><span>{count ? plural(count, 'comments', lang) : t.post.commentBtn}</span></button>
      </footer>
      {open && <Comments post={post} />}
      {editing && <Modal title={t.post.editModalTitle} onClose={() => setEditing(false)}><Composer post={post} onDone={() => setEditing(false)} /></Modal>}
    </article>
  )
}
const Mention = ({ id }: { id: string }) => <Name p={usePerson(id)} />

export function Menu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: Event) => { if (!(e instanceof KeyboardEvent) ? !box.current?.contains(e.target as Node) : e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', out)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', out) }
  }, [open])
  return <div className="menu" ref={box}><button type="button" className="icon-btn" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}><Ellipsis size={20} /></button>{open && <div className="menu-list" onClick={() => setOpen(false)}>{children}</div>}</div>
}
