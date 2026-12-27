import type { Dictionary } from '../i18n/ar'
import { getDict, getLang } from '../i18n/i18n'
import type { Lang } from '../i18n/types'

/** رسائل الباك بالإنجليزي، وأحيانًا بكود 500 لأخطاء معروفة. هنا بنترجمها لرسالة مفهومة. */
const RULES: [RegExp, (d: Dictionary['errors'], m: RegExpMatchArray) => string][] = [
  [/old OTP is active.*after (\d+)/i, (d, m) => d.oldOtpActive(Math.ceil(Number(m[1]) / 60))],
  [/too many wrong attempts/i, (d) => d.tooManyWrongAttempts],
  [/too many attempts/i, (d) => d.tooManyAttempts],
  [/too many requests/i, (d) => d.tooManyRequests],
  [/email already exist/i, (d) => d.emailExists],
  [/email or password not valid/i, (d) => d.invalidCredentials],
  [/verify your email/i, (d) => d.verifyEmail],
  [/data and hash arguments required/i, (d) => d.googleAccount],
  [/invalid account provider/i, (d) => d.passwordAccount],
  [/OTP is expired/i, (d) => d.otpExpired],
  [/OTP is wrong/i, (d) => d.otpWrong],
  [/already confirmed/i, (d) => d.alreadyConfirmed],
  [/user not exists/i, (d) => d.userNotExists],
  [/already following/i, (d) => d.alreadyFollowing],
  [/not following/i, (d) => d.notFollowing],
  [/aren't your friends/i, (d) => d.friendsOnly],
  [/file too large/i, (d) => d.fileTooLarge],
  [/invalid file format|"path" argument/i, (d) => d.invalidFileFormat],
  [/invalid post|find this post/i, (d) => d.postUnavailable],
  [/comment not found|find this comment|matching comment/i, (d) => d.commentUnavailable],
  [/user not found|invalid account|UserId Not Found/i, (d) => d.userUnavailable],
  [/group not found|chat not found/i, (d) => d.chatUnavailable],
  [/follow request not found/i, (d) => d.followRequestHandled],
  [/forbidden/i, (d) => d.forbidden],
]

type FieldKey = Exclude<keyof Dictionary['fields'], 'fallback'>
const FIELD_KEYS = new Set<string>(['fName', 'lName', 'age', 'phone', 'cPassword', 'otp', 'password', 'newPassword', 'email', 'content', 'group'])

export const fieldHint = (k: string, lang: Lang = getLang()) => {
  const fields = getDict(lang).fields
  return FIELD_KEYS.has(k) ? fields[k as FieldKey] : fields.fallback
}

export function translate(raw: string, status = 0, lang: Lang = getLang()): string {
  const d = getDict(lang).errors
  for (const [re, out] of RULES) {
    const m = raw.match(re)
    if (m) return out(d, m)
  }
  if (status === 429 || status === 427) return d.tooManyRequests
  if (status === 404) return d.notFound
  return d.serverError
}

export class ApiError extends Error {
  constructor(public status: number, public raw: string, public fields: Record<string, string> = {}) {
    super(status === 0 ? getDict().errors.networkError : Object.values(fields)[0] ?? translate(raw, status))
  }
}

export const errorText = (e: unknown, lang: Lang = getLang()): string => {
  if (e instanceof ApiError) {
    if (e.status === 0) return getDict(lang).errors.networkError
    const firstKey = Object.keys(e.fields)[0]
    if (firstKey) return fieldHint(firstKey, lang)
    return translate(e.raw, e.status, lang)
  }
  return e instanceof Error ? e.message : getDict(lang).errors.unexpectedError
}
