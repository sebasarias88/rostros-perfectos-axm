import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'

const base =
  'w-full rounded-2xl border bg-white px-4 py-3.5 text-[16px] text-wine outline-none transition-colors placeholder:text-muted/70 focus:border-cherry'

export function TextField({
  label,
  error,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[14px] font-semibold">
        {label}
      </label>
      <input
        id={id}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={`${base} ${error ? 'border-cherry' : 'border-line-strong'} ${props.className ?? ''}`}
      />
      {(error || hint) && (
        <p id={`${id}-msg`} className={`mt-1.5 text-[13px] ${error ? 'text-cherry' : 'text-muted'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export function TextArea({
  label,
  error,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[14px] font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        {...props}
        className={`${base} resize-none ${error ? 'border-cherry' : 'border-line-strong'}`}
      />
      {error && <p className="mt-1.5 text-[13px] text-cherry">{error}</p>}
    </div>
  )
}
