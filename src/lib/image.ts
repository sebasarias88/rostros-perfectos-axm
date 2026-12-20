/**
 * Shrinks a photo in the browser before upload: max side `maxSide`, WebP.
 * Keeps uploads small (≈150–400 KB) and strips camera metadata (GPS, etc.).
 */
export async function toWebp(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Este formato de foto no se puede abrir aquí. Toma la foto en JPG o haz una captura.')
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
  if (!blob || blob.type !== 'image/webp') throw new Error('Tu navegador no pudo preparar la foto. Actualízalo e intenta de nuevo.')
  return blob
}
