import { Frown, Heart, Laugh, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { usePerson } from '../lib/people'
import type { Reaction, ReactionKind } from '../lib/types'
import { Modal } from '../ui/kit'
import { PersonRow } from '../ui/Person'

export const KINDS: { id: ReactionKind; Icon: typeof Heart }[] = [
  { id: 'like', Icon: ThumbsUp },
  { id: 'love', Icon: Heart },
  { id: 'happy', Icon: Laugh },
  { id: 'sad', Icon: Frown },
]

export function ReactionBar({ list = [], me, onReact, small }: { list?: Reaction[]; me: string; onReact: (k: ReactionKind) => void; small?: boolean }) {
  const { t } = useI18n()
  const mine = list.find((r) => r.createdBy === me)?.reaction
  return (
    <div className={small ? 'reactions small' : 'reactions'} role="group" aria-label={t.reactions.groupAria}>
      {KINDS.map(({ id, Icon }) => {
        const label = t.reactions[id]
        const n = list.filter((r) => r.reaction === id).length
        return <button key={id} type="button" data-kind={id} aria-pressed={mine === id} aria-label={n ? t.reactions.countAria(label, n) : label} title={label} onClick={() => onReact(id)}><Icon size={small ? 15 : 19} />{n > 0 && <span>{n}</span>}</button>
      })}
    </div>
  )
}

export function WhoReacted({ list }: { list: Reaction[] }) {
  const [open, setOpen] = useState(false)
  const { t } = useI18n()
  if (!list.length) return null
  return (
    <>
      <button type="button" className="link quiet" onClick={() => setOpen(true)}>{t.reactions.whoReacted}</button>
      {open && <Modal title={t.reactions.modalTitle} onClose={() => setOpen(false)}><ul className="people">{list.map((r) => <Who key={r.createdBy} r={r} />)}</ul></Modal>}
    </>
  )
}

function Who({ r }: { r: Reaction }) {
  const { t } = useI18n()
  const p = usePerson(r.createdBy), k = KINDS.find((x) => x.id === r.reaction)!, label = t.reactions[r.reaction]
  return p ? <PersonRow p={p}><span className="kind" data-kind={r.reaction} title={label}><k.Icon size={20} aria-label={label} /></span></PersonRow> : <li className="skeleton row-sk" />
}
