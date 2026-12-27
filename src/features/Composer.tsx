import { AtSign, Globe, ImagePlus, Lock, Users, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { api, fileUrl, safeText } from '../lib/api'
import { qc, useMe } from '../lib/people'
import { mergePost } from '../lib/posts'
import type { Person, Post, Privacy } from '../lib/types'
import { Modal, useUi } from '../ui/kit'
import { Avatar, personName } from '../ui/Person'
import { Thumbs, usePhotos } from './Photos'
import { PeoplePicker } from './PeoplePicker'

export const PRIVACY_ICONS = { public: Globe, friends: Users, onlyMe: Lock } as const
const MAX = 5000, PHOTOS = 3

/** إنشاء منشور، أو تعديله لو اتبعت post */
export function Composer({ post, onDone }: { post?: Post; onDone?: () => void }) {
  const { t } = useI18n()
  const me = useMe().data?.user, { toast, fail } = useUi()
  const [text, setText] = useState(post?.content?.trim() ?? '')
  const [privacy, setPrivacy] = useState<Privacy>(post?.privacy ?? 'public')
  const [share, setShare] = useState(true)
  const [tags, setTags] = useState<Person[]>([])
  const [gone, setGone] = useState<string[]>([])
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const kept = (post?.attachment ?? []).filter((k) => !gone.includes(k))
  const photos = usePhotos(PHOTOS - kept.length)
  const area = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => { const a = area.current; if (a) { a.style.height = 'auto'; a.style.height = `${a.scrollHeight}px` } }, [text])

  const body = text.trim(), images = kept.length + photos.files.length
  const short = body.length > 0 && body.length < 5
  const cleared = !!post?.content?.trim() && !body
  const ready = !busy && !short && !cleared && body.length <= MAX && (body.length > 0 || images > 0)

  const submit = async () => {
    setBusy(true)
    try {
      const content = body ? safeText(body) : undefined
      if (photos.files.length || !post) {
        const f = new FormData()
        if (content) f.set('content', content)
        f.set('privacy', privacy)
        if (!post) { f.set('allowShare', String(share)); tags.forEach((p) => f.append('mentions[]', p._id)) }
        gone.forEach((k) => f.append('removeAttachments[]', k))
        photos.files.forEach((x) => f.append('attachment', x))
        const { data } = await api<Post>(post ? 'PATCH' : 'POST', post ? `/post/updatePost/${post._id}` : '/post/create', { form: f })
        if (post) mergePost(data)
      } else {
        const { data } = await api<Post>('PATCH', `/post/updatePost/${post._id}`, { body: { content, privacy, ...(gone.length ? { removeAttachments: gone } : {}) } })
        mergePost(data)
      }
      if (!post) { void qc.invalidateQueries({ queryKey: ['posts'] }); setText(''); setTags([]); photos.clear() }
      toast(post ? t.composer.editSaved : t.composer.published)
      onDone?.()
    } catch (e) { fail(e) } finally { setBusy(false) }
  }
  return (
    <section className={post ? 'composer editing' : 'composer card'} aria-label={post ? t.composer.editAria : t.composer.newAria}>
      <div className="composer-top">
        {!post && <Avatar p={me} />}
        <textarea ref={area} rows={post ? 4 : 2} value={text} maxLength={MAX} onChange={(e) => setText(e.target.value)} dir="auto" aria-label={t.composer.textAria}
          placeholder={t.composer.placeholder} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ready) void submit() }} />
      </div>
      {tags.length > 0 && <ul className="chips">{tags.map((p) => {
        const name = personName(p, t)
        return <li key={p._id}><bdi>{name}</bdi><button type="button" aria-label={t.composer.removeMention(name)} onClick={() => setTags(tags.filter((x) => x._id !== p._id))}><X size={14} /></button></li>
      })}</ul>}
      <Thumbs urls={[...kept.map((k) => fileUrl(k)!), ...photos.urls]} onRemove={(i) => (i < kept.length ? setGone([...gone, kept[i]!]) : photos.remove(i - kept.length))} />
      {(short || cleared) && <p className="hint">{short ? t.composer.minChars : t.composer.cannotClear}</p>}
      <div className="composer-tools">
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { void photos.add(e.target.files); e.target.value = '' }} />
        <button type="button" className="tool" disabled={images >= PHOTOS} onClick={() => file.current?.click()}><ImagePlus size={19} /><span>{t.composer.photo}</span></button>
        {!post && <button type="button" className="tool" onClick={() => setPicking(true)}><AtSign size={19} /><span>{t.composer.tag}</span></button>}
        <PrivacySelect value={privacy} onChange={setPrivacy} />
        {!post && <label className="tool check"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /><span>{t.composer.allowShare}</span></label>}
        <button type="button" className="btn" disabled={!ready} onClick={submit}>{busy ? t.common.saving : post ? t.common.save : t.composer.publish}</button>
      </div>
      {picking && <Modal title={t.composer.tagModalTitle} onClose={() => setPicking(false)}><PeoplePicker value={tags} onChange={setTags} max={5} /></Modal>}
    </section>
  )
}
function PrivacySelect({ value, onChange }: { value: Privacy; onChange: (p: Privacy) => void }) {
  const { t } = useI18n()
  const Icon = PRIVACY_ICONS[value]
  return <label className="tool select"><Icon size={18} aria-hidden /><select value={value} onChange={(e) => onChange(e.target.value as Privacy)} aria-label={t.composer.audienceAria}>{(Object.keys(PRIVACY_ICONS) as Privacy[]).map((k) => <option key={k} value={k}>{t.composer.privacy[k]}</option>)}</select></label>
}
