import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-wine-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[22px] border border-line bg-white p-5 md:p-6 ${className}`}>{children}</div>
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="rounded-[22px] border border-dashed border-line-strong p-10 text-center">
      <p className="font-display text-xl">{title}</p>
      {text && <p className="mt-2 text-wine-soft">{text}</p>}
    </div>
  )
}
