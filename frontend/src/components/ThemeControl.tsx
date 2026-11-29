import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Monitor, Moon, Sun } from 'lucide-react'

type Preference = 'light' | 'dark' | 'system'
interface Appearance {
  getPreference: () => Preference
  subscribe: (notify: () => void) => () => void
  setPreference: (value: Preference) => void
}
declare global { interface Window { sitrapAppearance?: Appearance } }

const subscribe = (notify: () => void) => window.sitrapAppearance?.subscribe(notify) ?? (() => {})
const getPreference = () => window.sitrapAppearance?.getPreference() ?? 'system'
const choices = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Oscuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
] as const

export function ThemeControl() {
  const preference = useSyncExternalStore(subscribe, getPreference, getPreference)
  const selected = choices.findIndex(choice => choice.value === preference)
  const { icon: Icon, label } = choices[selected]
  const [open, setOpen] = useState(false)
  const id = useId()
  const control = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const options = useRef<(HTMLButtonElement | null)[]>([])
  const entry = useRef(0)

  useEffect(() => {
    if (!open) return
    options.current[entry.current]?.focus()
    const dismiss = (event: PointerEvent) => {
      if (!control.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  function show(index: number) {
    entry.current = index
    if (open) options.current[index]?.focus()
    else setOpen(true)
  }

  function closeAndFocus() {
    setOpen(false)
    trigger.current?.focus()
  }

  function onMenuKey(event: KeyboardEvent, index: number) {
    const last = choices.length - 1
    const next = ({
      ArrowDown: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    } as Record<string, number>)[event.key]
    if (next !== undefined) {
      event.preventDefault()
      options.current[next]?.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      closeAndFocus()
    } else if (event.key === 'Tab') {
      // Start normal tab order from the trigger, not a transient menu item.
      closeAndFocus()
    }
  }

  return <div className="theme-control" ref={control}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
    <button type="button" className="theme-control__trigger" ref={trigger}
      aria-label={`Tema de apariencia: ${label}`} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => { if (open) setOpen(false); else show(selected) }}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          show(event.key === 'ArrowDown' ? 0 : choices.length - 1)
        } else if (event.key === 'Escape' && open) {
          closeAndFocus()
        }
      }}>
      <Icon size={18} aria-hidden="true" />
      <span className="theme-control__label">{label}</span>
      <ChevronDown size={15} className="theme-control__chevron" aria-hidden="true" />
    </button>
    {open && <div id={id} role="menu" aria-label="Tema de apariencia" className="theme-control__menu">
      {choices.map(({ value, label: optionLabel, icon: OptionIcon }, index) => <button
        key={value} ref={node => { options.current[index] = node }}
        type="button" role="menuitemradio" aria-checked={preference === value} tabIndex={-1}
        onKeyDown={event => onMenuKey(event, index)}
        onClick={() => { window.sitrapAppearance?.setPreference(value); closeAndFocus() }}>
        <OptionIcon size={17} aria-hidden="true" /><span>{optionLabel}</span>
        {preference === value && <Check size={16} aria-hidden="true" />}
      </button>)}
    </div>}
  </div>
}
