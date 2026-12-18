// src/lib/social/config.ts

// ── Platform definitions ─────────────────────────────────────
export type SocialPlatform = 'x' | 'linkedin' | 'facebook'

export const PLATFORMS: {
  id:       SocialPlatform
  label:    string
  color:    string
  maxChars: number
  supports: ('text' | 'photo' | 'link')[]
}[] = [
  {
    id:       'x',
    label:    'X (Twitter)',
    color:    '#000000',
    maxChars: 280,
    supports: ['text', 'photo', 'link'],
  },
  {
    id:       'linkedin',
    label:    'LinkedIn',
    color:    '#0A66C2',
    maxChars: 3000,
    supports: ['text', 'photo', 'link'],
  },
  {
    id:       'facebook',
    label:    'Facebook',
    color:    '#1877F2',
    maxChars: 63206,
    supports: ['text', 'photo', 'link'],
  },
]

// ── Post templates ───────────────────────────────────────────
export type PostTemplate =
  | 'case-study'
  | 'brand-spotlight'
  | 'si-tip'
  | 'industry-news'

export const POST_TEMPLATES: {
  id:          PostTemplate
  label:       string
  description: string
  color:       string
  briefPrompt: string
}[] = [
  {
    id:          'case-study',
    label:       'Case study announcement',
    description: 'Announce a new project or case study',
    color:       '#F25C1A',
    briefPrompt:
      'e.g. Embassy in Nairobi — USD 150K, 28 SQM Unilumin LSK P2.9, ' +
      "Kenya's first curved outdoor LED. Installed by local Kenyan SI.",
  },
  {
    id:          'brand-spotlight',
    label:       'Brand spotlight',
    description: 'Highlight one brand from the Perlogy portfolio',
    color:       '#1635D4',
    briefPrompt:
      'e.g. Unilumin — LED display manufacturer, authorised distributor ' +
      'for sub-Saharan Africa. Top 3 globally. Key products: fine-pitch, outdoor, rental.',
  },
  {
    id:          'si-tip',
    label:       'SI partner tip',
    description: 'Educational tip for system integrators',
    color:       '#059669',
    briefPrompt:
      'e.g. How to specify the right outdoor LED pixel pitch for ' +
      'different viewing distances in African outdoor environments.',
  },
  {
    id:          'industry-news',
    label:       'Industry news commentary',
    description: 'React to a relevant news story',
    color:       '#7C3AED',
    briefPrompt:
      'e.g. [Paste news headline] — what this means for ProAV ' +
      'distribution and SI partners in East/West Africa.',
  },
]

// ── Quick links from the Perlogy website ─────────────────────
export const QUICK_LINKS: { label: string; url: string }[] = [
  { label: 'Homepage', url: 'https://perlogy.co.ke' },
  { label: 'Case Studies', url: 'https://perlogy.co.ke/resources/case-studies' },
  { label: 'Embassy Nairobi LED', url: 'https://perlogy.co.ke/resources/case-studies/embassy-nairobi' },
  { label: 'Uhuru Gardens Museum', url: 'https://perlogy.co.ke/resources/case-studies/uhuru-gardens-museum' },
  { label: 'Hilton Asaba', url: 'https://perlogy.co.ke/resources/case-studies/hilton-asaba' },
  { label: 'Brands Portfolio', url: 'https://perlogy.co.ke/brands' },
  { label: 'Partner Application', url: 'https://perlogy.co.ke/partners/apply' },
]

// ── Library of pre-made social assets in /public/images/social ─
export const SOCIAL_IMAGE_LIBRARY: { label: string; path: string }[] = [
  { label: 'Launch Banner', path: '/images/social/launch.png' },
  { label: 'Mon — LG', path: '/images/social/weekly/mon_lg.png' },
  { label: 'Tue — Power', path: '/images/social/weekly/tue_power.png' },
  { label: 'Wed — Hilton', path: '/images/social/weekly/wed_hilton.png' },
  { label: 'Thu — Unilumin', path: '/images/social/weekly/thu_unilumin.png' },
  { label: 'Fri — Pixel Pitch', path: '/images/social/weekly/fri_pixel_pitch.png' },
  { label: 'Sat — Uhuru Gardens', path: '/images/social/weekly/sat_uhuru.png' },
  { label: 'Sun — ProAV', path: '/images/social/weekly/sun_proav.png' },
]

// ── Optimal posting times (Africa/Nairobi, EAT = UTC+3) ─────
export const OPTIMAL_TIMES: Record<SocialPlatform, string> = {
  x:        '12:00', // 12pm EAT — peak X engagement in EA/WA
  linkedin: '08:30', // 8:30am EAT — before work, professional mindset
  facebook: '18:30', // 6:30pm EAT — after-work scrolling
}

export const POSTING_TIMEZONE = 'Africa/Nairobi'

// ── Upload-Post API ──────────────────────────────────────────
export const UPLOAD_POST_BASE = 'https://api.upload-post.com/api'

export const PLATFORM_MAP: Record<SocialPlatform, string> = {
  x:        'x',
  linkedin: 'linkedin',
  facebook: 'facebook',
}
