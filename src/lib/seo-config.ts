// src/lib/seo-config.ts
// Single source of truth for all SEO defaults

export const SEO = {
  // ── Site identity ──────────────────────────────
  siteName:      'Perlogy Technologies',
  siteUrl:       'https://www.perlogy.co.ke',
  alternateDomains: [
    'https://perlogy.africa',
    'https://www.perlogy.africa',
    'https://perlogy.co.ke',
  ],
  locale:        'en_KE',
  twitterHandle: '@perlogyT',

  // ── Default metadata ───────────────────────────
  defaultTitle:
    'Perlogy Technologies | ProAV & ICT Distribution Across Africa',
  defaultDescription:
    'Perlogy Technologies distributes world-class ProAV and ICT technology ' +
    'across English-speaking Africa — through authorised partnerships with ' +
    'LG Electronics and Unilumin. Exclusively through SI partners.',

  // ── Title template ─────────────────────────────
  titleTemplate: '%s | Perlogy Technologies',

  // ── Default OG image ───────────────────────────
  defaultOgImage: '/opengraph-image.png',

  // ── Company details (structured data) ──────────
  company: {
    name:          'Perlogy Technologies LLC',
    legalName:     'Perlogy Technologies LLC',
    alternateName: ['Perlogy', 'Perlogy Africa', 'Perlogy Technologies', 'Perlogy Kenya'],
    description:
      'ProAV and ICT distribution company serving English-speaking Africa ' +
      'through authorised partnerships with LG Electronics and Unilumin, ' +
      'and a portfolio of 14 leading technology brands.',
    foundingYear:  '2020',
    email:         'info@perlogy.africa',
    phone:         '+254792651241',
    address: {
      street:      'Westlands',
      city:        'Nairobi',
      country:     'Kenya',
      countryCode: 'KE',
    },
    logo:          'https://www.perlogy.co.ke/perlogy_logo.svg',
    socialProfiles: [
      'https://perlogy.africa',
      'https://www.perlogy.africa',
      'https://perlogy.co.ke',
      'https://www.perlogy.co.ke',
      'https://www.linkedin.com/company/perlogy/',
      'https://x.com/perlogyT',
      'https://www.facebook.com/PerlogyTechnologies',
    ],
    areaServed: [
      'Kenya', 'Nigeria', 'Ghana', 'South Africa',
      'Uganda', 'Tanzania', 'Zimbabwe', 'Rwanda', 'Zambia',
      'Ethiopia', 'DRC', 'Seychelles',
    ],
  },

  // ── Director ───────────────────────────────────
  director: {
    name:       'Nelson Mandela Mugarura',
    jobTitle:   'Director',
    honorific:  'MBA, MSc, BSc',
    company:    'Perlogy Technologies LLC',
    linkedin:   '',
  },
} as const

// ── Helper: build canonical URL ──────────────────
export function buildCanonical(path: string): string {
  const cleanPath = path === '/' ? '' : path.replace(/\/$/, '')
  return `${SEO.siteUrl}${cleanPath}`
}

// ── Helper: build alternates (hreflang) ─────────
export function buildAlternates(path: string) {
  const cleanPath = path === '/' ? '' : path.replace(/\/$/, '')
  return {
    canonical: `${SEO.siteUrl}${cleanPath}`,
    languages: {
      en: `${SEO.siteUrl}${cleanPath}`,
      fr: `${SEO.siteUrl}/fr${cleanPath}`,
      'x-default': `${SEO.siteUrl}${cleanPath}`,
    },
  }
}

// ── Helper: build page title ─────────────────────
export function buildTitle(pageTitle: string): string {
  return SEO.titleTemplate.replace('%s', pageTitle)
}
