import { site } from './site'

/** wa.me link with a complete, prefilled message. */
export function whatsappLink(message: string, phone: string = site.whatsapp) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export const defaultWhatsappMessage =
  'Hola Natalia, vi su página web y quiero información para agendar una cita.'
