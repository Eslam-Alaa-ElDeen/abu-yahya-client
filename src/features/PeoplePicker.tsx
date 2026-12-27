import { useQuery } from '@tanstack/react-query'
import { Check, Search } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { escapeSearch } from '../lib/api'
import { fetchPeople, useMe } from '../lib/people'
import type { Person } from '../lib/types'
import { Empty, Spinner, useDebounced } from '../ui/kit'
import { Avatar, personName } from '../ui/Person'

export function PeoplePicker({ value, onChange, max = Infinity, friendsOnly }: { value: Person[]; onChange: (p: Person[]) => void; max?: number; friendsOnly?: boolean }) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const friends = useMe().data?.friends ?? []
  const found = useQuery({ queryKey: ['pick', q], enabled: !friendsOnly && !!q, queryFn: ({ signal }) => fetchPeople('/user/users/search', { search: escapeSearch(q), limit: 12 }, signal) })
  const list: Person[] = friendsOnly || !q ? friends.filter((f) => f.name.toLowerCase().includes(text.trim().toLowerCase())) : found.data?.data ?? []
  const has = (p: Person) => value.some((v) => v._id === p._id)
  return (
    <div className="picker">
      <label className="search"><Search size={18} aria-hidden /><input value={text} onChange={(e) => setText(e.target.value)} placeholder={friendsOnly ? t.picker.searchFriends : t.picker.searchPeople} aria-label={t.common.search} autoFocus /></label>
      {found.isLoading ? <Spinner /> : list.length ? (
        <ul className="people">{list.map((p) => (
          <li key={p._id}><button type="button" className="pick" aria-pressed={has(p)} disabled={!has(p) && value.length >= max} onClick={() => onChange(has(p) ? value.filter((v) => v._id !== p._id) : [...value, p])}>
            <Avatar p={p} size={38} /><bdi>{personName(p, t)}</bdi><i>{has(p) && <Check size={15} />}</i></button></li>
        ))}</ul>
      ) : <Empty icon={<Search size={24} />} title={q ? t.picker.noResults : t.picker.noFriends}>{!q && t.picker.noFriendsHint}</Empty>}
    </div>
  )
}
