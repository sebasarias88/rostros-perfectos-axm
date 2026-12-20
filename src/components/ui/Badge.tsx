import type { ReactNode } from 'react'

const tones = {
  red: 'bg-cherry-soft text-cherry',
  wine: 'bg-wine text-white',
  neutral: 'bg-[#F7F1F2] text-wine-soft',
  green: 'bg-[#EAF6EE] text-[#1E6B3A]',
  amber: 'bg-[#FFF4E0] text-[#8A5300]',
} as const

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  )
}
