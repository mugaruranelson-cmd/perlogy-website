// src/lib/social/nano-banana.ts

const API_BASE = 'https://api.nanobananaapi.ai/api/v1/nanobanana'
const MAX_POLL_ATTEMPTS = 45  // 45 × 3s = 135s max wait
const POLL_INTERVAL_MS = 3000

export type NanoBananaModelChoice = 'nano banana' | 'nano banana pro' | '2' | 'pro'

export interface GeneratedImageResult {
  imageUrl: string
  engine:   string
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Generates an image using the Nano Banana API (Pro or 2 model) when
 * NANO_BANANA_API_KEY is configured, or falls back to Pollinations.ai.
 */
export async function generateSocialImage(
  prompt: string,
  modelChoice?: NanoBananaModelChoice,
): Promise<GeneratedImageResult> {
  const apiKey = (process.env.NANO_BANANA_API_KEY || '').trim()

  // Normalize prompt to include Perlogy Technologies logo guidance if missing
  const hasLogoInstruction = prompt.toLowerCase().includes('perlogy')
  const finalPrompt = hasLogoInstruction
    ? prompt
    : `${prompt}\n\nPerlogy Technologies logo bottom-right in white.`

  if (!apiKey) {
    const publicImageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=1280&height=720&nologo=true`
    return {
      imageUrl: publicImageUrl,
      engine:   `Pollinations.ai fallback (${modelChoice || 'nano banana'} — set NANO_BANANA_API_KEY to use Nano Banana Pro)`,
    }
  }

  const normalizedModel = (modelChoice || process.env.NANO_BANANA_MODEL || 'pro').toLowerCase()
  const useNanoBanana2 = normalizedModel === '2' || normalizedModel === 'nano banana'
  const endpoint = useNanoBanana2
    ? `${API_BASE}/generate-2`
    : `${API_BASE}/generate-pro`

  const resolution = process.env.NANO_BANANA_IMAGE_QUALITY || '2K'
  const aspectRatio = process.env.NANO_BANANA_ASPECT_RATIO || '16:9'

  // Step 1: Submit generation task
  const submitRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: finalPrompt,
      resolution,
      aspectRatio,
      callBackUrl: 'https://perlogy.co.ke/api/social/generate-image',
    }),
  })

  if (!submitRes.ok) {
    const errText = await submitRes.text()
    throw new Error(`Nano Banana request failed (${submitRes.status}): ${errText}`)
  }

  const submitData = await submitRes.json()
  const taskId: string | undefined = submitData?.data?.taskId || submitData?.taskId
  if (!taskId) {
    throw new Error(`No taskId returned from Nano Banana API: ${JSON.stringify(submitData)}`)
  }

  // Step 2: Poll record-info until ready
  for (let attempt = 1; attempt <= MAX_POLL_ATTEMPTS; attempt++) {
    await sleep(POLL_INTERVAL_MS)

    const pollRes = await fetch(
      `${API_BASE}/record-info?taskId=${encodeURIComponent(taskId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store',
      },
    )

    if (!pollRes.ok) {
      continue
    }

    const pollJson = await pollRes.json()
    const data = pollJson?.data || pollJson

    if (
      data?.successFlag === 1 ||
      data?.status === 'completed' ||
      data?.status === 'success'
    ) {
      const imageUrl =
        data?.response?.resultImageUrl ||
        data?.resultImageUrl ||
        data?.imageUrl ||
        data?.response?.imageUrl

      if (!imageUrl) {
        throw new Error(`Nano Banana completed but no image URL found: ${JSON.stringify(data)}`)
      }

      return {
        imageUrl,
        engine: useNanoBanana2 ? 'Nano Banana 2' : 'Nano Banana Pro',
      }
    }

    if (
      data?.successFlag === -1 ||
      data?.status === 'failed' ||
      data?.status === 'error'
    ) {
      throw new Error(`Nano Banana generation failed: ${JSON.stringify(data)}`)
    }
  }

  throw new Error(
    `Nano Banana image generation timed out after ${(MAX_POLL_ATTEMPTS * POLL_INTERVAL_MS) / 1000}s`,
  )
}
