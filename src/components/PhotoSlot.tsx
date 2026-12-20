/**
 * Photo placeholder until Natalia sends her pictures. When `src` is set it
 * renders the real image; otherwise a soft block with a label for the designer.
 */
export function PhotoSlot({
  label,
  src,
  alt,
  className = '',
  priority = false,
}: {
  label: string
  src?: string | null
  alt?: string
  className?: string
  priority?: boolean
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt ?? label}
        className={`object-cover ${className}`}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
      />
    )
  }
  return (
    <div
      role="img"
      aria-label={alt ?? label}
      className={`flex items-center justify-center bg-photo text-center text-[13px] text-muted ${className}`}
    >
      <span className="px-4">{label}</span>
    </div>
  )
}
