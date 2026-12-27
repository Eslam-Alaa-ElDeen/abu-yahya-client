import { Check, Languages } from 'lucide-react'
import { LANGUAGES, useI18n } from './i18n'

export function LanguageSelector({ variant = 'cards' }: { variant?: 'cards' | 'compact' }) {
  const { lang, setLang, t } = useI18n()

  if (variant === 'compact') {
    return (
      <div className="lang-switch" role="group" aria-label={t.common.language}>
        <Languages size={16} aria-hidden />
        {LANGUAGES.map((item) => (
          <button
            key={item.id}
            type="button"
            lang={item.id}
            dir={item.dir}
            className={lang === item.id ? 'lang-pill active' : 'lang-pill'}
            aria-pressed={lang === item.id}
            onClick={() => setLang(item.id)}
          >
            {item.nativeName}
          </button>
        ))}
      </div>
    )
  }

  return (
    <fieldset className="lang-fieldset">
      <legend className="sr">{t.common.language}</legend>
      <div className="theme-modes lang-modes">
        {LANGUAGES.map((item) => {
          const active = lang === item.id
          return (
            <label key={item.id} className="theme-mode lang-option">
              <input
                type="radio"
                name="language"
                value={item.id}
                checked={active}
                onChange={() => setLang(item.id)}
              />
              <span className="lang-native" lang={item.id} dir={item.dir}>{item.nativeName}</span>
              {active && <Check size={16} className="lang-check" aria-hidden />}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
