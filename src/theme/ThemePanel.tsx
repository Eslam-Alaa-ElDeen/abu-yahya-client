import { Check, ChevronDown, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useI18n } from '../i18n/i18n'
import { COLORS, FONTS, useTheme } from './theme'

export function ThemeControls() {
  const { theme, set } = useTheme()
  const { t } = useI18n()
  return (
    <div className="theme">
      <fieldset>
        <legend>{t.theme.mode}</legend>
        <div className="theme-modes">
          {([['light', t.theme.light, Sun], ['dark', t.theme.dark, Moon]] as const).map(([id, label, Icon]) => (
            <label key={id} className="theme-mode">
              <input type="radio" name="mode" checked={theme.mode === id} onChange={() => set({ mode: id })} />
              {label}<Icon size={17} aria-hidden />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t.theme.accent}</legend>
        <div className="theme-colors">
          {COLORS.map((c) => {
            const label = t.theme.colors[c.id]
            return (
              <label key={c.id} className="swatch" style={{ ['--c' as string]: c.hex }} title={label}>
                <input type="radio" name="color" aria-label={label} checked={theme.color === c.id} onChange={() => set({ color: c.id })} />
              </label>
            )
          })}
        </div>
      </fieldset>
      <FontSelect />
    </div>
  )
}

function FontSelect() {
  const { theme, set } = useTheme()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const current = FONTS.findIndex((f) => f.id === theme.font)

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', out)
    return () => document.removeEventListener('pointerdown', out)
  }, [open])

  const choose = (i: number) => { set({ font: FONTS[i]!.id }); setOpen(false) }
  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setActive(current); setOpen(true) }
      return
    }
    const move = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: FONTS.length - 1 }[e.key]
    if (move !== undefined) { e.preventDefault(); setActive((move + FONTS.length) % FONTS.length) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active) }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false) }
    else if (e.key === 'Tab') setOpen(false)
  }
  return (
    <div className="font-select" ref={box}>
      <span id="font-label" className="legend">{t.theme.font}</span>
      <button type="button" className="font-btn" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls="font-list"
        aria-labelledby="font-label font-value" aria-activedescendant={open ? `font-${active}` : undefined}
        onClick={() => { setActive(current); setOpen(!open) }} onKeyDown={onKey}>
        <span id="font-value" dir="ltr" style={{ fontFamily: FONTS[current]!.family }}>{FONTS[current]!.label}</span>
        <i><ChevronDown size={18} aria-hidden /></i>
      </button>
      {open && (
        <ul id="font-list" role="listbox" aria-labelledby="font-label" className="font-list">
          {FONTS.map((f, i) => (
            <li key={f.id} id={`font-${i}`} role="option" aria-selected={i === current} data-active={i === active || undefined}
              onPointerMove={() => setActive(i)} onClick={() => choose(i)} style={{ fontFamily: f.family }}>
              <span dir="ltr">{f.label}</span>{i === current && <Check size={16} aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
