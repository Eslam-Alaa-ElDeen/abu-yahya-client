import { getDict, getLang } from '../i18n/i18n'
import type { Lang } from '../i18n/types'

type Formatters = {
  rtf: Intl.RelativeTimeFormat
  dayFmt: Intl.DateTimeFormat
  yearFmt: Intl.DateTimeFormat
  timeFmt: Intl.DateTimeFormat
  fullFmt: Intl.DateTimeFormat
  num: Intl.NumberFormat
  rules: Intl.PluralRules
}

const cache: Partial<Record<Lang, Formatters>> = {}

function fmt(lang: Lang): Formatters {
  return (cache[lang] ??= (() => {
    const loc = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
    const rtfLoc = lang === 'ar' ? 'ar-u-nu-latn' : 'en-US'
    return {
      rtf: new Intl.RelativeTimeFormat(rtfLoc, { numeric: 'auto' }),
      dayFmt: new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long' }),
      yearFmt: new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }),
      timeFmt: new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit' }),
      fullFmt: new Intl.DateTimeFormat(loc, { dateStyle: 'full', timeStyle: 'short' }),
      num: new Intl.NumberFormat(loc, { notation: 'compact' }),
      rules: new Intl.PluralRules(lang),
    }
  })())
}

export function ago(iso: string, lang: Lang = getLang()) {
  const s = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  if (s > -45) return getDict(lang).common.justNow
  const { rtf } = fmt(lang)
  if (s > -3600) return rtf.format(Math.round(s / 60), 'minute')
  if (s > -86400) return rtf.format(Math.round(s / 3600), 'hour')
  if (s > -604800) return rtf.format(Math.round(s / 86400), 'day')
  return date(iso, lang)
}

export const date = (iso: string, lang: Lang = getLang()) => {
  const d = new Date(iso)
  const { dayFmt, yearFmt } = fmt(lang)
  return (d.getFullYear() === new Date().getFullYear() ? dayFmt : yearFmt).format(d)
}
export const time = (iso: string, lang: Lang = getLang()) => fmt(lang).timeFmt.format(new Date(iso))
export const full = (iso: string, lang: Lang = getLang()) => fmt(lang).fullFmt.format(new Date(iso))
export const compact = (n: number, lang: Lang = getLang()) => fmt(lang).num.format(n)

export function dayLabel(iso: string, lang: Lang = getLang()) {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diff = Math.round((start(new Date()) - start(new Date(iso))) / 86400000)
  const t = getDict(lang).common
  return diff <= 0 ? t.today : diff === 1 ? t.yesterday : date(iso, lang)
}

const AR_FORMS = {
  comments: ['تعليق', 'تعليقان', 'تعليقات', 'تعليقًا'],
  posts: ['منشور', 'منشوران', 'منشورات', 'منشورًا'],
  friends: ['صديق', 'صديقان', 'أصدقاء', 'صديقًا'],
  members: ['عضو', 'عضوان', 'أعضاء', 'عضوًا'],
} as const

const EN_FORMS = {
  comments: ['comment', 'comments'],
  posts: ['post', 'posts'],
  friends: ['friend', 'friends'],
  members: ['member', 'members'],
} as const

export type PluralKind = keyof typeof AR_FORMS

export function plural(n: number, kind: PluralKind, lang: Lang = getLang()) {
  const { rules } = fmt(lang)
  if (lang === 'en') {
    const [one, other] = EN_FORMS[kind]
    return `${compact(n, lang)} ${n === 1 ? one : other}`
  }
  const [one, two, few, many] = AR_FORMS[kind]
  if (n === 0) return `0 ${one}`
  if (n === 1) return `${one} واحد`
  if (n === 2) return two
  return `${compact(n, lang)} ${rules.select(n) === 'few' ? few : many}`
}
