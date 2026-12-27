import { ArrowLeft, ArrowRight, MessageCircle, Plus, RotateCw, Send, Trash2, UsersRound } from 'lucide-react'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router'
import { PeoplePicker } from '../features/PeoplePicker'
import { Thumbs, usePhotos } from '../features/Photos'
import { useI18n } from '../i18n/i18n'
import { api } from '../lib/api'
import { flatten, isGone, senderId, useChat, useConversations, useMessages, useThreadHead, type Conversation, type Thread } from '../lib/chat'
import { ago, dayLabel, plural, time } from '../lib/format'
import { qc, useMe, usePerson } from '../lib/people'
import { myId } from '../lib/session'
import type { Group, Person } from '../lib/types'
import { Empty, Failed, Modal, Spinner, useTitle, useUi } from '../ui/kit'
import { Avatar, personName } from '../ui/Person'

const pathOf = (t: Thread) => `/messages/${t[0]}/${t.slice(2)}`

export function MessagesPage() {
  const { t: dict } = useI18n()
  useTitle(dict.messages.title)
  const { kind, id } = useParams(), t = (kind === 'u' || kind === 'g') && id ? (`${kind}:${id}` as Thread) : undefined
  const { active, idle, loading } = useConversations(), [create, setCreate] = useState(false)
  return (
    <div className="chat card" data-open={!!t}>
      <section className="chat-list" aria-label={dict.messages.conversationsAria}>
        <header><h1>{dict.messages.title}</h1><button className="btn sm ghost" onClick={() => setCreate(true)}><Plus size={17} />{dict.messages.groupBtn}</button></header>
        <div className="scroll">
          {loading && !active.length ? <Spinner /> : null}
          {active.map((c) => <Row key={c.thread} c={c} />)}
          {!!idle.length && <><h2>{dict.messages.startConv}</h2>{idle.map((c) => <Row key={c.thread} c={c} />)}</>}
          {!loading && !active.length && !idle.length && <Empty icon={<MessageCircle size={26} />} title={dict.messages.noConvs}>{dict.messages.noConvsHint}</Empty>}
        </div>
      </section>
      {t ? <Room key={t} t={t} /> : <section className="chat-room none"><Empty icon={<MessageCircle size={26} />} title={dict.messages.selectConv} /></section>}
      {create && <NewGroup onClose={() => setCreate(false)} />}
    </div>
  )
}

function Row({ c }: { c: Conversation }) {
  const { lang, t } = useI18n()
  const person = usePerson(c.personId), group = c.thread[0] === 'g'
  const p = group ? { name: c.name!, image: c.image! } : person
  return (
    <NavLink to={pathOf(c.thread)} className={c.unread ? 'conv unread' : 'conv'}>
      <Avatar p={p} group={group} /><span><b><bdi>{p ? personName(p, t) : '…'}</bdi></b><small>{c.last ? <>{senderId(c.last) === myId() && t.messages.youPrefix}<bdi>{c.last.content}</bdi></> : group ? t.messages.noMessagesYet : t.messages.friendLabel}</small></span>
      {c.last && <time>{ago(c.last.createdAt, lang)}</time>}{c.unread && <i aria-label={t.messages.unreadAria} />}
    </NavLink>
  )
}

function Who({ id }: { id: string }) {
  const { t } = useI18n()
  const p = usePerson(id)
  return <span className="msg-who">{p && <bdi>{personName(p, t)}</bdi>}</span>
}

function Room({ t }: { t: Thread }) {
  const { lang, dir, t: dict } = useI18n()
  const me = myId(), head = useThreadHead(t), q = useMessages(t), list = flatten(q.data), group = t[0] === 'g'
  const g = useMe().data?.groups.find((x) => x._id === t.slice(2))
  const { pending, send, retry, discard, online, markSeen } = useChat()
  const mine = pending.filter((p) => p.thread === t), [text, setText] = useState('')
  const box = useRef<HTMLDivElement>(null), keep = useRef(0), last = list.at(-1)
  const loaded = !q.isLoading
  useEffect(() => { if (last) markSeen(t, last.createdAt) }, [last?._id, t, markSeen])
  // انزل لآخر رسالة، إلا لو القارئ طالع يقرا القديم
  const count = mine.length
  useLayoutEffect(() => { const b = box.current; if (b && (keep.current < 140 || count)) b.scrollTop = b.scrollHeight }, [last?._id, count, loaded])
  // حافظ على مكان القراءة لما الرسائل القديمة تتضاف فوق
  const older = async () => { const b = box.current!, from = b.scrollHeight - b.scrollTop; await q.fetchNextPage(); requestAnimationFrame(() => { b.scrollTop = b.scrollHeight - from }) }
  const body = text.trim()
  // أول رسالة بتنشئ المحادثة في الباك: لو اتبعتت رسالتين مع بعض ممكن تتعمل محادثتين
  const opening = !group && loaded && !list.length && mine.some((p) => !p.failed)
  const submit = () => { if (body && !opening) { keep.current = 0; send(t, body); setText('') } }
  const headName = head ? personName(head, dict) : dict.messages.chatFallback
  return (
    <section className="chat-room" aria-label={headName}>
      <header>
        <Link to="/messages" className="icon-btn only-small" aria-label={dict.messages.backToConvsAria}>{dir === 'rtl' ? <ArrowRight size={21} /> : <ArrowLeft size={21} />}</Link>
        <Avatar p={head} group={group} size={40} />
        <div>{group ? <b><bdi>{head && personName(head, dict)}</bdi></b> : <Link to={`/u/${t.slice(2)}`}><b><bdi>{head && personName(head, dict)}</bdi></b></Link>}{g && <small>{plural(g.participants.length, 'members', lang)}</small>}</div>
      </header>
      <div className="messages scroll" ref={box} tabIndex={0} role="log" aria-label={dict.messages.messagesAria} onScroll={(e) => { const b = e.currentTarget; keep.current = b.scrollHeight - b.scrollTop - b.clientHeight }}>
        {q.isLoading ? <Spinner /> : q.error && !list.length ? <Failed error={q.error} retry={() => q.refetch()} /> : (
          <>
            {q.hasNextPage && <button className="link" disabled={q.isFetchingNextPage} onClick={older}>{q.isFetchingNextPage ? dict.common.loading + '…' : dict.messages.olderMessages}</button>}
            {!list.length && !mine.length && <p className="muted center">{dict.messages.emptyRoom}</p>}
            {list.map((m, i) => {
              const prev = list[i - 1], own = senderId(m) === me, newDay = !prev || dayLabel(prev.createdAt, lang) !== dayLabel(m.createdAt, lang), first = newDay || senderId(prev!) !== senderId(m)
              return <Fragment key={m._id}>{newDay && <div className="day">{dayLabel(m.createdAt, lang)}</div>}<div className={`msg ${own ? 'own' : ''} ${first ? 'first' : ''}`}>{group && !own && first && <Who id={senderId(m)} />}<p dir="auto">{m.content}</p><time>{time(m.createdAt, lang)}</time></div></Fragment>
            })}
            {mine.map((p) => <div key={p.id} className={`msg own first ${p.failed ? 'failed' : 'sending'}`}><p dir="auto">{p.content}</p>{p.failed ? <div role="alert">{p.failed}<button className="icon-btn" aria-label={dict.messages.resendAria} onClick={() => retry(p)}><RotateCw size={15} /></button><button className="icon-btn" aria-label={dict.common.delete} onClick={() => discard(p.id)}><Trash2 size={15} /></button></div> : <time>{dict.messages.sending}</time>}</div>)}
          </>
        )}
      </div>
      {isGone(head) ? <p className="muted center pad">{dict.common.unavailableAccount}.</p> : (
        <form onSubmit={(e) => { e.preventDefault(); submit() }}>
          <textarea rows={1} dir="auto" value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} placeholder={online ? dict.messages.writeMessage : dict.messages.waitingConnection} aria-label={dict.messages.messageAria}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }} />
          <button className="btn round" aria-label={dict.messages.sendAria} disabled={!body || opening}><Send size={19} /></button>
        </form>
      )}
    </section>
  )
}

function NewGroup({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const [name, setName] = useState(''), [who, setWho] = useState<Person[]>([]), [busy, setBusy] = useState(false)
  const photos = usePhotos(1), file = useRef<HTMLInputElement>(null), { fail, toast } = useUi(), nav = useNavigate()
  const ok = name.trim().length >= 2 && who.length > 0 && !busy
  const create = async () => {
    setBusy(true)
    try {
      const f = new FormData(); f.set('group', name.trim()); who.forEach((p) => f.append('participants[]', p._id)); if (photos.files[0]) f.set('attachment', photos.files[0])
      const { data } = await api<{ data: Group }>('POST', '/chat/create', { form: f })
      await qc.invalidateQueries({ queryKey: ['me'] }); toast(t.messages.groupCreated); onClose(); nav(`/messages/g/${data.data._id}`)
    } catch (e) { fail(e) } finally { setBusy(false) }
  }
  return (
    <Modal title={t.messages.newGroupTitle} onClose={onClose}>
      <div className="field"><label htmlFor="gname">{t.messages.groupNameLabel}</label><div className="input-wrap"><input id="gname" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} /></div></div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void photos.add(e.target.files); e.target.value = '' }} />
      {photos.urls.length ? <Thumbs urls={photos.urls} onRemove={photos.remove} /> : <button type="button" className="tool" onClick={() => file.current?.click()}><UsersRound size={18} /><span>{t.messages.addGroupPhoto}</span></button>}
      <PeoplePicker friendsOnly value={who} onChange={setWho} />
      <footer><button className="btn" disabled={!ok} onClick={create}>{busy ? t.messages.creating : `${t.messages.create}${who.length ? ` (${who.length})` : ''}`}</button></footer>
    </Modal>
  )
}
