// src/app/api/social/generate/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminAuth } from '@/lib/social/auth'
import { generatePostCopy } from '@/lib/social/generate-copy'
import type { PostBrief } from '@/lib/social/types'

export async function POST(req: NextRequest) {
  const authError = requireAdminAuth(req)
  if (authError) return authError

  try {
    const body: PostBrief = await req.json()

    if (!body.brief || !body.template || !body.platforms?.length) {
      return NextResponse.json(
        { error: 'brief, template, and platforms are required' },
        { status: 400 },
      )
    }

    const posts = await generatePostCopy(body)
    return NextResponse.json({ posts })
  } catch (err) {
    console.error('Generate copy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Generation failed' },
      { status: 500 },
    )
  }
}
