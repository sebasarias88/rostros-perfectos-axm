const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Short, unambiguous appointment code: RP-4K7Q */
export function appointmentCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return 'RP-' + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

/** "314 286 0940" / "+57 314…" → "573142860940" */
export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`
  return digits
}
