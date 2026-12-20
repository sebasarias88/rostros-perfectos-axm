import { Eraser } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

/** Finger/stylus/mouse signature. Calls onChange with a PNG data URL, or null when cleared. */
export function SignaturePad({ onChange }: { onChange: (png: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const canvas = ref.current!
    const ratio = window.devicePixelRatio || 1
    const { width, height } = canvas.getBoundingClientRect()
    canvas.width = width * ratio
    canvas.height = height * ratio
    const ctx = canvas.getContext('2d')!
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#3A0A16'
  }, [])

  const point = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const ctx = ref.current!.getContext('2d')!
    const [x, y] = point(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 0.1, y + 0.1)
    ctx.stroke()
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return
    const ctx = ref.current!.getContext('2d')!
    const [x, y] = point(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  function up() {
    if (!drawing.current) return
    drawing.current = false
    setEmpty(false)
    onChange(ref.current!.toDataURL('image/png'))
  }
  function clear() {
    const c = ref.current!
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setEmpty(true)
    onChange(null)
  }
  return (
    <div>
      <div className="relative">
        <canvas
          ref={ref}
          aria-label="Espacio para firmar con el dedo"
          className="h-44 w-full touch-none rounded-[18px] border border-dashed border-line-strong bg-cherry-soft"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        {empty && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[15px] text-muted">Firma aquí con el dedo</span>}
        <span aria-hidden className="pointer-events-none absolute inset-x-6 bottom-9 border-b border-wine/20" />
      </div>
      <button type="button" onClick={clear} className="mt-2 inline-flex min-h-11 items-center gap-2 text-[14px] text-wine-soft underline-offset-4 hover:underline">
        <Eraser size={15} /> Borrar firma
      </button>
    </div>
  )
}
