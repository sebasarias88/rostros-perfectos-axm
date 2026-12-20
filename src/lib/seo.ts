import { site } from './site'

/** Per-page meta: title, description, canonical, Open Graph (es_CO). */
export function seo({
  title,
  description = site.description,
  path = '/',
}: {
  title: string
  description?: string
  path?: string
}) {
  const url = `${site.url}${path}`
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:type', content: 'website' },
      { property: 'og:locale', content: 'es_CO' },
      { property: 'og:site_name', content: site.name },
      { property: 'og:image', content: `${site.url}/og.jpg` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: `${site.name}, centro estético en Armenia` },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'canonical', href: url }],
  }
}

/** schema.org BeautySalon for local search. */
export const localBusinessJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'BeautySalon',
  name: site.name,
  url: site.url,
  telephone: `+${site.whatsapp}`,
  image: `${site.url}/og.jpg`,
  address: {
    '@type': 'PostalAddress',
    streetAddress: site.address.street,
    addressLocality: site.address.city,
    addressRegion: site.address.region,
    addressCountry: site.address.country,
  },
  sameAs: [`https://www.instagram.com/${site.instagram}/`],
  priceRange: '$$',
}
