import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'outline' | 'ghost'

const styles: Record<Variant, string> = {
  primary:
    'bg-cherry text-white hover:bg-cherry-dark active:scale-[0.98] shadow-[0_8px_24px_-12px_rgba(217,31,58,0.6)]',
  outline: 'border border-line-strong bg-white text-wine hover:border-wine/40 active:scale-[0.98]',
  ghost: 'text-wine underline decoration-[1.5px] underline-offset-[6px] hover:text-cherry',
}

export const buttonClass = (variant: Variant = 'primary', extra = '') =>
  `relative inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-7 py-3.5 text-[15px] font-semibold transition-[background-color,transform,border-color,color] duration-200 ${styles[variant]} ${extra}`

/**
 * Button with a built-in loading state: the spinner sits on top of the
 * invisible label so the button never changes size, and it stays blocked
 * until the request finishes (prevents double submits).
 */
export function Button({
  variant = 'primary',
  loading = false,
  children,
  className = '',
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  loading?: boolean
  children: ReactNode
}) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${buttonClass(variant, className)} disabled:cursor-not-allowed ${
        disabled && !loading ? 'opacity-50' : ''
      }`}
    >
      <span className={`inline-flex items-center gap-2 ${loading ? 'invisible' : ''}`}>{children}</span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center" role="status">
          <span className="size-5 animate-spin rounded-full border-2 border-current border-r-transparent" />
          <span className="sr-only">Cargando…</span>
        </span>
      )}
    </button>
  )
}
