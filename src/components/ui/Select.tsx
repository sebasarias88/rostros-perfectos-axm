import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'

export type Option = { value: string; label: string; hint?: string; disabled?: boolean }

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/**
 * Custom dropdown (no native <select>): combobox button + listbox, full
 * keyboard support (arrows, Home/End, Enter, Escape, type-to-jump) and a
 * search box when there are more than 8 options ("cafe" matches "Café").
 */
export function Select({
  label,
  value,
  onChange,
  options,
  placeholder = 'Elegir…',
  loading = false,
  error,
  className = '',
  hideLabel = false,
}: {
  label: string
  value: string | null
  onChange: (value: string) => void
  options: Option[]
  placeholder?: string
  loading?: boolean
  error?: string
  className?: string
  /** Keeps the label for screen readers only (compact rows). */
  hideLabel?: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const typed = useRef({ text: '', at: 0 })

  const searchable = options.length > 8
  const visible = useMemo(
    () => (query ? options.filter((o) => normalize(o.label).includes(normalize(query))) : options),
    [options, query],
  )
  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const openList = () => {
    setQuery('')
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(true)
    if (searchable) requestAnimationFrame(() => searchRef.current?.focus())
  }

  const choose = (o: Option | undefined) => {
    if (!o || o.disabled) return
    onChange(o.value)
    setOpen(false)
    buttonRef.current?.focus()
  }

  const move = (delta: number) => {
    if (!visible.length) return
    let i = active
    for (let n = 0; n < visible.length; n++) {
      i = (i + delta + visible.length) % visible.length
      if (!visible[i].disabled) break
    }
    setActive(i)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (loading) return
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        openList()
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        move(1)
        break
      case 'ArrowUp':
        e.preventDefault()
        move(-1)
        break
      case 'Home':
        e.preventDefault()
        setActive(0)
        break
      case 'End':
        e.preventDefault()
        setActive(visible.length - 1)
        break
      case 'Enter':
        e.preventDefault()
        choose(visible[active])
        break
      case 'Escape':
        // Close only the list, never a dialog around it.
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
        buttonRef.current?.focus()
        break
      case 'Tab':
        setOpen(false)
        break
      default:
        if (!searchable && e.key.length === 1) {
          const now = e.timeStamp
          typed.current.text = (now - typed.current.at > 700 ? '' : typed.current.text) + e.key
          typed.current.at = now
          const i = visible.findIndex((o) => normalize(o.label).startsWith(normalize(typed.current.text)))
          if (i >= 0) setActive(i)
        }
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`} onKeyDown={onKeyDown}>
      <span id={`${id}-label`} className={hideLabel ? 'sr-only' : 'mb-2 block text-[14px] font-semibold'}>
        {label}
      </span>
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-labelledby={`${id}-label`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-busy={loading || undefined}
        disabled={loading}
        onClick={() => (open ? setOpen(false) : openList())}
        className={`flex w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3.5 text-left text-[16px] transition-colors ${
          error ? 'border-cherry' : open ? 'border-cherry' : 'border-line-strong'
        }`}
      >
        <span className={selected ? 'text-wine' : 'text-muted'}>
          {loading ? 'Cargando…' : (selected?.label ?? placeholder)}
        </span>
        {loading ? (
          <span className="size-4 animate-spin rounded-full border-2 border-muted border-r-transparent" />
        ) : (
          <ChevronDown size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </button>
      {error && <p className="mt-1.5 text-[13px] text-cherry">{error}</p>}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_48px_-20px_rgba(58,10,22,0.35)]"
          >
            {searchable && (
              <div className="flex items-center gap-2 border-b border-line px-4">
                <Search size={16} className="text-muted" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setActive(0)
                  }}
                  placeholder="Buscar…"
                  aria-label={`Buscar en ${label}`}
                  className="w-full py-3 text-[15px] outline-none"
                />
              </div>
            )}
            <ul
              id={`${id}-list`}
              role="listbox"
              aria-labelledby={`${id}-label`}
              className="max-h-72 overflow-y-auto p-1.5"
            >
              {visible.length === 0 && <li className="px-3 py-3 text-[15px] text-muted">Sin resultados</li>}
              {visible.map((o, i) => (
                <li
                  key={o.value}
                  role="option"
                  aria-selected={o.value === value}
                  aria-disabled={o.disabled || undefined}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => choose(o)}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-[15px] ${
                    o.disabled ? 'cursor-not-allowed opacity-45' : i === active ? 'bg-cherry-soft' : ''
                  }`}
                >
                  <span>
                    {o.label}
                    {o.hint && <span className="block text-[13px] text-muted">{o.hint}</span>}
                  </span>
                  {o.value === value && <Check size={17} className="mt-0.5 text-cherry" />}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
