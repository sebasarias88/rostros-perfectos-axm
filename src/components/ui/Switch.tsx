/** Toggle that saves instantly: shows a spinner inside and blocks while saving. */
export function Switch({
  checked,
  onChange,
  label,
  saving = false,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  saving?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={saving || undefined}
      disabled={saving}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-cherry' : 'bg-line-strong'
      }`}
    >
      <span
        className={`flex size-5 items-center justify-center rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      >
        {saving && <span className="size-3 animate-spin rounded-full border-2 border-cherry border-r-transparent" />}
      </span>
    </button>
  )
}
