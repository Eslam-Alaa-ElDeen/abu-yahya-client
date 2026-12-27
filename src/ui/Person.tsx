import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { UsersRound } from 'lucide-react'
import { useI18n } from '../i18n/i18n'
import type { Dictionary } from '../i18n/ar'
import { fileUrl } from '../lib/api'
import type { Person } from '../lib/types'

export const personName = (p: Pick<Person, 'name' | 'gone'>, t: Dictionary) =>
  p.gone ? t.common.unavailableAccount : p.name || t.common.user

export function Avatar({ p, size = 44, group }: { p?: Pick<Person, 'name' | 'image'>; size?: number; group?: boolean }) {
  const src = fileUrl(p?.image)
  const [bad, setBad] = useState<string>()
  const initials = (p?.name ?? '').split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('\u200c')
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {src && bad !== src ? <img src={src} alt="" loading="lazy" onError={() => setBad(src)} /> : group ? <UsersRound size={size * 0.48} /> : initials}
    </span>
  )
}

export function Name({ p }: { p?: Person }) {
  const { t } = useI18n()
  return p ? <Link to={`/u/${p._id}`} className="name"><bdi>{personName(p, t)}</bdi></Link> : <span className="skeleton name-sk" />
}

export const PersonRow = ({ p, note, children }: { p: Person; note?: ReactNode; children?: ReactNode }) => (
  <li className="person"><Link to={`/u/${p._id}`} tabIndex={-1} aria-hidden><Avatar p={p} /></Link><div><Name p={p} />{note && <small>{note}</small>}</div>{children && <div className="person-actions">{children}</div>}</li>
)
