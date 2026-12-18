// src/lib/social/publisher.ts
import {
  PublishRequest,
  PublishResult,
  PostHistoryItem,
} from './types'
import {
  PLATFORM_MAP,
  POSTING_TIMEZONE,
  UPLOAD_POST_BASE,
  type SocialPlatform,
} from './config'

function getConfig() {
  const apiKey = (process.env.UPLOAD_POST_API_KEY || '').trim()
  const user = (process.env.UPLOAD_POST_USER || process.env.UPLOAD_POST_PROFILE || '').trim()
  const fbPage = (process.env.UPLOAD_POST_FACEBOOK_PAGE_ID || process.env.FACEBOOK_PAGE_ID || '').trim() || undefined
  const liPage = (process.env.UPLOAD_POST_LINKEDIN_PAGE_ID || process.env.LINKEDIN_COMPANY_PAGE_ID || '').trim() || undefined
  const timezone = process.env.POST_TIMEZONE || POSTING_TIMEZONE

  if (!apiKey) throw new Error('UPLOAD_POST_API_KEY is not configured')
  if (!user) throw new Error('UPLOAD_POST_USER (or UPLOAD_POST_PROFILE) is not configured')

  return { apiKey, user, fbPage, liPage, timezone }
}

async function uploadPostRequest(
  endpoint: string,
  method:   'GET' | 'POST',
  body?:    FormData,
): Promise<Record<string, unknown>> {
  const { apiKey } = getConfig()
  const res = await fetch(`${UPLOAD_POST_BASE}${endpoint}`, {
    method,
    headers: {
      Authorization: `Apikey ${apiKey}`,
    },
    body:  method === 'POST' ? body : undefined,
    cache: 'no-store',
  })

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok || data.success === false) {
    const message =
      (typeof data.message === 'string' && data.message) ||
      (typeof data.detail === 'string' && data.detail) ||
      (typeof data.error === 'string' && data.error) ||
      `HTTP ${res.status}`
    throw new Error(`Upload-Post API error: ${message}`)
  }

  return data
}

function extractPostUrl(data: Record<string, unknown>): string | undefined {
  const nested = data.data as { platforms?: Array<{ url?: string }> } | undefined
  if (nested?.platforms?.[0]?.url) return nested.platforms[0].url
  if (typeof data.permalink === 'string') return data.permalink
  if (typeof data.post_url === 'string') return data.post_url
  return undefined
}

function extractPostId(data: Record<string, unknown>): string | undefined {
  if (typeof data.request_id === 'string') return data.request_id
  if (typeof data.id === 'string' || typeof data.id === 'number') return String(data.id)
  return undefined
}

// ── Text post publisher ──────────────────────────────────────
export async function publishTextPost(
  platform:       SocialPlatform,
  copy:           string,
  linkUrl?:       string,
  scheduledDate?: string,
): Promise<PublishResult> {
  try {
    const { user, fbPage, liPage, timezone } = getConfig()
    const form = new FormData()

    form.append('user', user)
    form.append('title', copy)
    form.append('platform[]', PLATFORM_MAP[platform])
    form.append('timezone', timezone)
    form.append('async_upload', 'false')

    if (scheduledDate) {
      form.append('scheduled_date', scheduledDate)
    }

    if (platform === 'facebook' && fbPage) {
      form.append('facebook_page_id', fbPage)
      form.append('facebook_description', copy)
      if (linkUrl) form.append('facebook_link_url', linkUrl)
    }

    if (platform === 'linkedin' && liPage) {
      form.append('target_linkedin_page_id', liPage)
    }

    const data = await uploadPostRequest('/upload_text', 'POST', form)

    return {
      platform,
      success: true,
      postId:  extractPostId(data),
      url:     extractPostUrl(data),
    }
  } catch (err) {
    return {
      platform,
      success: false,
      error:   err instanceof Error ? err.message : 'Unknown error',
    }
  }
}

// ── Photo post publisher (via URL) ───────────────────────────
export async function publishPhotoPost(
  platform:       SocialPlatform,
  copy:           string,
  imageUrls:      string[],
  linkUrl?:       string,
  scheduledDate?: string,
): Promise<PublishResult> {
  try {
    const { user, fbPage, liPage, timezone } = getConfig()
    const form = new FormData()

    for (const url of imageUrls) {
      form.append('photos[]', url)
    }

    let finalCopy = copy
    if (platform === 'x' && linkUrl && !copy.includes(linkUrl)) {
      finalCopy = `${copy}\n\n${linkUrl}`
    }

    form.append('user', user)
    form.append('title', finalCopy)
    form.append('description', finalCopy)
    form.append('platform[]', PLATFORM_MAP[platform])
    form.append('timezone', timezone)
    form.append('async_upload', 'false')

    if (scheduledDate) {
      form.append('scheduled_date', scheduledDate)
    }

    if (platform === 'facebook' && fbPage) {
      form.append('facebook_page_id', fbPage)
      form.append('target_facebook_page_id', fbPage)
      form.append('facebook_description', finalCopy)
    }

    if (platform === 'linkedin' && liPage) {
      form.append('target_linkedin_page_id', liPage)
    }

    const data = await uploadPostRequest('/upload_photos', 'POST', form)

    return {
      platform,
      success: true,
      postId:  extractPostId(data),
      url:     extractPostUrl(data),
    }
  } catch (err) {
    return {
      platform,
      success: false,
      error:   err instanceof Error ? err.message : 'Unknown error',
    }
  }
}

// ── Branded Buffer publisher (for 12-week campaign automation) ─
// LinkedIn caption and Facebook caption are ALWAYS kept separate.
export async function publishBrandedCampaignPost(
  imageBuffer:     Buffer,
  linkedinCaption: string,
  facebookCaption: string,
  week:            number,
  scheduledDate?:  string,
): Promise<PublishResult[]> {
  const { user, fbPage, liPage, timezone } = getConfig()
  const results: PublishResult[] = []

  const uploadBufferToPlatform = async (
    platform: 'linkedin' | 'facebook',
    caption:  string,
  ): Promise<PublishResult> => {
    try {
      const form = new FormData()
      const blob = new Blob([new Uint8Array(imageBuffer)], { type: 'image/jpeg' })
      form.append('photos[]', blob, `perlogy-week${week}.jpg`)
      form.append('title', caption)
      form.append('description', caption)
      form.append('user', user)
      form.append('platform[]', platform)
      form.append('async_upload', 'false')

      if (platform === 'linkedin' && liPage) {
        form.append('target_linkedin_page_id', liPage)
      }
      if (platform === 'facebook' && fbPage) {
        form.append('facebook_page_id', fbPage)
        form.append('target_facebook_page_id', fbPage)
        form.append('facebook_description', caption)
      }
      if (scheduledDate) {
        form.append('scheduled_date', scheduledDate)
        form.append('timezone', timezone)
      }

      const data = await uploadPostRequest('/upload_photos', 'POST', form)

      return {
        platform,
        success: true,
        postId:  extractPostId(data),
        url:     extractPostUrl(data),
      }
    } catch (err) {
      return {
        platform,
        success: false,
        error:   err instanceof Error ? err.message : 'Unknown error',
      }
    }
  }

  // 1. LinkedIn
  results.push(await uploadBufferToPlatform('linkedin', linkedinCaption))

  // Brief pause between platform calls to respect rate limits
  await new Promise(r => setTimeout(r, 3000))

  // 2. Facebook
  results.push(await uploadBufferToPlatform('facebook', facebookCaption))

  return results
}

// ── Publish to all selected platforms ───────────────────────
export async function publishToAllPlatforms(
  request: PublishRequest,
): Promise<PublishResult[]> {
  const { posts, platforms, linkUrl, scheduleDate, imagePath } = request

  const finalImagePath =
    imagePath && (imagePath.startsWith('/') || !imagePath.startsWith('http'))
      ? `https://perlogy.co.ke${imagePath.startsWith('/') ? '' : '/'}${imagePath}`
      : imagePath

  const results = await Promise.all(
    platforms.map(async (platform) => {
      const post = posts.find(p => p.platform === platform)
      if (!post) {
        return {
          platform,
          success: false,
          error:   'No copy generated for this platform',
        }
      }

      if (finalImagePath) {
        return publishPhotoPost(
          platform,
          post.copy,
          [finalImagePath],
          linkUrl,
          scheduleDate,
        )
      }

      return publishTextPost(
        platform,
        post.copy,
        linkUrl,
        scheduleDate,
      )
    }),
  )

  return results
}

// ── Fetch post history ───────────────────────────────────────
export async function getPostHistory(
  limit = 20,
): Promise<PostHistoryItem[]> {
  try {
    const data = await uploadPostRequest(
      `/uploadposts/history?page=1&limit=${encodeURIComponent(String(limit))}`,
      'GET',
    )
    const items = (data.uploads || data.posts || data.items || []) as Array<Record<string, unknown>>

    return items.map((item) => ({
      id:          String(item.id || item.request_id || ''),
      platform:    String(item.platform || ''),
      content:     String(item.title || item.content || item.text || ''),
      status:
        item.status === 'done' || item.success
          ? 'published'
          : item.status === 'scheduled'
          ? 'scheduled'
          : 'failed',
      createdAt:   String(item.created_at || item.upload_timestamp || ''),
      publishedAt: String(item.published_at || item.upload_timestamp || ''),
      permalink:   String(item.post_url || item.permalink || ''),
      metrics: {
        likes:    Number(item.likes    || 0),
        comments: Number(item.comments || 0),
        shares:   Number(item.shares   || 0),
        views:    Number(item.views    || 0),
      },
    }))
  } catch (err) {
    console.error('Failed to load Upload-Post history:', err)
    return []
  }
}
