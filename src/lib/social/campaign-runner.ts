// src/lib/social/campaign-runner.ts
import { POSTS, type Post } from './posts'
import { generateSocialImage } from './nano-banana'
import { applyPerlogyLogo } from './image-processor'
import { publishBrandedCampaignPost } from './publisher'
import { sendCampaignSummaryEmail } from './mailer'
import type { CampaignRunResult } from './types'

export function getCurrentWeekNumber(referenceDate: Date = new Date()): number {
  const startDate = new Date(process.env.CAMPAIGN_START_DATE || '2025-09-02')
  const msSinceStart = referenceDate.getTime() - startDate.getTime()
  const weeksSinceStart = Math.floor(msSinceStart / (7 * 24 * 60 * 60 * 1000))
  return (((weeksSinceStart % 12) + 12) % 12) + 1
}

export function formatNairobiTimestamp(date: Date = new Date()): string {
  return (
    new Intl.DateTimeFormat('en-KE', {
      timeZone:  'Africa/Nairobi',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date) + ' EAT'
  )
}

export function getNextTuesdayEAT(from: Date = new Date()): string {
  const next = new Date(from.getTime())
  const day = next.getUTCDay() // 2 = Tuesday
  let daysUntilTuesday = (2 - day + 7) % 7
  if (daysUntilTuesday === 0 && next.getUTCHours() >= 7) {
    daysUntilTuesday = 7
  }
  next.setUTCDate(next.getUTCDate() + daysUntilTuesday)
  next.setUTCHours(7, 0, 0, 0) // 07:00 UTC = 10:00 AM EAT
  return formatNairobiTimestamp(next)
}

export function getCampaignPostByWeek(week?: number): Post {
  const resolvedWeek = week ?? getCurrentWeekNumber()
  const post = POSTS.find(p => p.week === resolvedWeek)
  if (!post) {
    throw new Error(`No campaign post found for week ${resolvedWeek} (valid range: 1-12)`)
  }
  return post
}

export interface RunCampaignOptions {
  week?:         number
  scheduleDate?: string
  dryRun?:       boolean
}

/**
 * Executes the full Perlogy weekly social automation pipeline:
 * 1. Resolve campaign week (1–12 cycling)
 * 2. Generate 16:9 image via Nano Banana Pro (or fallback)
 * 3. Download image and composite Perlogy logo bottom-right via sharp
 * 4. Publish separate LinkedIn & Facebook posts via Upload-Post
 * 5. Send email summary (or error alert — never fails silently)
 */
export async function runWeeklyCampaignPost(
  options: RunCampaignOptions = {},
): Promise<CampaignRunResult> {
  const post = getCampaignPostByWeek(options.week)
  const timestamp = formatNairobiTimestamp()

  try {
    // 1. Generate image
    const { imageUrl, engine } = await generateSocialImage(post.imagePrompt, 'nano banana pro')

    if (options.dryRun) {
      return {
        week:      post.week,
        title:     post.title,
        status:    'success',
        imageUrl,
        engine,
        timestamp,
      }
    }

    // 2. Download image to buffer
    const imgRes = await fetch(imageUrl)
    if (!imgRes.ok) {
      throw new Error(`Failed to download generated image (${imgRes.status})`)
    }
    const rawBuffer = Buffer.from(await imgRes.arrayBuffer())

    // 3. Apply Perlogy logo branding
    const brandedBuffer = await applyPerlogyLogo(rawBuffer)

    // 4. Publish to LinkedIn and Facebook with separate captions
    const results = await publishBrandedCampaignPost(
      brandedBuffer,
      post.linkedinCaption,
      post.facebookCaption,
      post.week,
      options.scheduleDate,
    )

    const allFailed = results.every(r => !r.success)
    const runResult: CampaignRunResult = {
      week:      post.week,
      title:     post.title,
      status:    allFailed ? 'error' : 'success',
      imageUrl,
      engine,
      results,
      error:     allFailed ? results.map(r => `${r.platform}: ${r.error}`).join('; ') : undefined,
      timestamp,
    }

    // 5. Send summary notification email
    await sendCampaignSummaryEmail(runResult)
    return runResult
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown automation error'
    const failedResult: CampaignRunResult = {
      week:      post.week,
      title:     post.title,
      status:    'error',
      error:     errorMessage,
      timestamp,
    }

    await sendCampaignSummaryEmail(failedResult)
    return failedResult
  }
}
