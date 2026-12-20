import { useId, useState } from 'react'
import { PhotoSlot } from './PhotoSlot'

/**
 * Before/after comparison. The handle is a native range input, so it works
 * with mouse, touch and keyboard (arrow keys) out of the box.
 */
export function BeforeAfter({
  before,
  after,
  label,
}: {
  before?: string | null
  after?: string | null
  label: string
}) {
  const [pos, setPos] = useState(50)
  const id = useId()
  return (
    <div className="relative aspect-[4/5] w-full select-none overflow-hidden rounded-[24px] sm:aspect-[8/5]">
      <PhotoSlot label="Después" src={after} alt={`${label}: después`} className="absolute inset-0 size-full !bg-[#EFD2D8]" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <PhotoSlot label="Antes" src={before} alt={`${label}: antes`} className="absolute inset-0 size-full !bg-[#F3DDE1]" />
      </div>
      <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold tracking-wider">
        ANTES
      </span>
      <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-cherry px-3.5 py-1.5 text-xs font-semibold tracking-wider text-white">
        DESPUÉS
      </span>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `${pos}%` }}>
        <span className="absolute left-1/2 top-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white font-semibold text-cherry shadow-lg">
          ↔
        </span>
      </div>
      <label htmlFor={id} className="sr-only">
        Comparar antes y después
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  )
}
