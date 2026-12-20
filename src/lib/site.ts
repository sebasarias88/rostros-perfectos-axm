/** Static business facts used across the public site (SEO, footer, WhatsApp). */
export const site = {
  name: 'Rostros Perfectos AXM',
  shortName: 'Rostros Perfectos',
  owner: 'Natalia Ortiz',
  tagline: 'Belleza precisa, resultados que brillan.',
  description:
    'Centro estético en Armenia, Quindío: extensiones de pestañas, cejas en henna, estética facial, bronceado brasilero y depilación láser. Reserva tu cita en línea.',
  whatsapp: '573142860940',
  phoneDisplay: '314 286 0940',
  instagram: 'rostrosperfectosaxm',
  address: {
    street: 'Calle 3 Norte #18-49, local 2',
    city: 'Armenia',
    region: 'Quindío',
    country: 'CO',
  },
  url: 'https://rostrosperfectosaxm.com',
} as const

export const instagramUrl = `https://www.instagram.com/${site.instagram}/`
