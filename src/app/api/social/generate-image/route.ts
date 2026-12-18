// src/app/api/social/generate-image/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminAuth } from '@/lib/social/auth'
import {
  generateSocialImage,
  type NanoBananaModelChoice,
} from '@/lib/social/nano-banana'

export const maxDuration = 180

export async function POST(req: NextRequest) {
  const authError = requireAdminAuth(req)
  if (authError) return authError

  try {
    const body = await req.json()
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : ''
    const model = body?.model as NanoBananaModelChoice | undefined

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })
    }

    const { imageUrl, engine } = await generateSocialImage(prompt, model)

    return NextResponse.json({
      success:   true,
      imagePath: imageUrl,
      engine,
      message:   `Image generated via ${engine}`,
    })
  } catch (err) {
    console.error('Generate image error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Image generation failed' },
      { status: 500 },
    )
  }
}
