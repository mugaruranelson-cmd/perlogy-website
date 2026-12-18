// src/lib/social/generate-copy.ts

import { PostBrief, GeneratedPost } from './types'
import { PLATFORMS, POST_TEMPLATES, type SocialPlatform } from './config'

function getSystemPrompt(
  template: PostBrief['template'],
  platform: SocialPlatform,
  maxChars: number,
): string {
  const platformContext: Record<SocialPlatform, string> = {
    x: `You are writing for X (Twitter). Maximum ${maxChars} characters.
Be punchy and direct. Use line breaks for readability.
Include 2-3 relevant hashtags at the end (#ProAV #AfricaTech #LEDdisplay etc).
Lead with the most compelling stat or fact.
Include the link naturally at the end.`,

    linkedin: `You are writing for LinkedIn. Maximum ${maxChars} characters.
Write in a professional but human tone. Use short paragraphs (2-3 sentences max).
Start with a hook — a bold statement or surprising fact.
Build the narrative: context → what happened → why it matters for SI partners.
End with a clear call to action.
Do NOT use excessive hashtags — maximum 3-5 at the end.
Do NOT write in a salesy or corporate tone.`,

    facebook: `You are writing for Facebook. Maximum ${maxChars} characters.
Conversational and warm. Shorter than LinkedIn.
Lead with the result or achievement, then explain briefly.
End with a question or invitation to engage.
Include the link clearly.
1-2 hashtags maximum.`,
  }

  const templateContext: Record<PostBrief['template'], string> = {
    'case-study': `You are announcing a completed project for Perlogy Technologies LLC,
a ProAV distributor based in Dubai serving English-speaking Africa.
Perlogy works ONLY through system integrator (SI) partners — never directly
with end clients. The SI partner did the installation; Perlogy supplied the technology.
Frame this as a partnership success, not a self-promotion.
Include the key project stats (value, size, product, location).
Link to the case study page on perlogy.co.ke if provided.`,

    'brand-spotlight': `You are highlighting one brand from Perlogy's 13-brand portfolio.
Perlogy is the authorised distributor for Unilumin (sub-Saharan Africa)
and LG Electronics (English-speaking Africa).
Focus on WHY this brand matters for African SI partners and their clients.
What problem does it solve? What makes it different in the African context?
End with how SI partners can access this brand through Perlogy.`,

    'si-tip': `You are sharing an educational tip for system integrators (SI partners)
working in East, West, and Southern Africa.
Perlogy's brand is "we exist to serve you, not compete with you."
Position Perlogy as the expert partner, not a sales pitch.
The tip should be genuinely useful — technical, practical, or business insight.
Examples: how to specify the right product, how to price a project,
how to avoid common installation mistakes, African market considerations.`,

    'industry-news': `You are commenting on a piece of industry news relevant to
ProAV, AV distribution, or technology in Africa.
Give Perlogy's unique perspective as a Dubai-based distributor
focused exclusively on English-speaking Africa.
Be opinionated but fair — this is thought leadership.
Connect the news to what it means for Perlogy's SI partners.`,
  }

  return `You are writing social media content for Perlogy Technologies LLC.

COMPANY CONTEXT:
- ProAV and ICT distributor, HQ Dubai, serving English-speaking Africa
- Works EXCLUSIVELY through SI (system integrator) partners
- NEVER sells direct to end users — this is a core brand promise
- Authorised LG Electronics rep and Unilumin distributor for sub-Saharan Africa
- 13 world-class brands total
- Flagship project: Uhuru Gardens Museum, Nairobi — USD 1.4M, East Africa's largest LCD video wall
- Director: Nelson Mandela Mugarura, MBA MSc BSc
- Website: https://perlogy.co.ke

TONE: Confident, plain English, partner-first, African in perspective.
Not salesy. Not generic global B2B. Genuinely helpful and informative.

POST STRUCTURE REQUIREMENTS (MANDATORY):
- A catchy title at the top
- A short, engaging caption/body
- Relevant hashtags
- The URL www.perlogy.co.ke MUST be included at the end of every post.

PLATFORM INSTRUCTIONS:
${platformContext[platform]}

CONTENT TYPE INSTRUCTIONS:
${templateContext[template]}

Return ONLY the post text. No preamble, no "here is your post", no quotes around it.
Just the post copy, ready to publish.`
}

export async function generatePostCopy(
  brief: PostBrief,
): Promise<GeneratedPost[]> {
  const templateMeta = POST_TEMPLATES.find(t => t.id === brief.template)
  if (!templateMeta) throw new Error(`Unknown template: ${brief.template}`)

  const results: GeneratedPost[] = []

  await Promise.all(
    brief.platforms.map(async (platformId) => {
      const platformMeta = PLATFORMS.find(p => p.id === platformId)
      if (!platformMeta) return

      const systemPrompt = getSystemPrompt(
        brief.template,
        platformId,
        platformMeta.maxChars,
      )

      const userMessage = [
        `BRIEF: ${brief.brief}`,
        brief.includeLink && brief.linkUrl
          ? `LINK TO INCLUDE: ${brief.linkUrl}`
          : '',
        `Write the ${platformMeta.label} post now.`,
      ].filter(Boolean).join('\n\n')

      let copy = ''
      if (process.env.ANTHROPIC_API_KEY) {
        const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514'
        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type':      'application/json',
            'x-api-key':         process.env.ANTHROPIC_API_KEY,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model,
            max_tokens: 1000,
            system:     systemPrompt,
            messages: [
              { role: 'user', content: userMessage },
            ],
          }),
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Anthropic API error: ${response.status} - ${errorText}`)
        }

        const data = await response.json()
        copy = data.content
          .filter((b: { type: string }) => b.type === 'text')
          .map((b: { text: string }) => b.text)
          .join('')
          .trim()
      } else {
        copy = brief.brief.trim()
        if (brief.includeLink && brief.linkUrl) {
          copy += `\n\n${brief.linkUrl}`
        }
      }

      results.push({
        platform:    platformId,
        copy,
        charCount:   copy.length,
        withinLimit: copy.length <= platformMeta.maxChars,
      })
    }),
  )

  return brief.platforms
    .map(p => results.find(r => r.platform === p)!)
    .filter(Boolean)
}
