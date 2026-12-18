// src/app/api/social/publish/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminAuth } from '@/lib/social/auth'
import { publishToAllPlatforms } from '@/lib/social/publisher'
import type { PublishRequest } from '@/lib/social/types'

export async function POST(req: NextRequest) {
  const authError = requireAdminAuth(req)
  if (authError) return authError

  try {
    const body: PublishRequest = await req.json()

    if (!body.posts?.length || !body.platforms?.length) {
      return NextResponse.json(
        { error: 'posts and platforms are required' },
        { status: 400 },
      )
    }

    const results = await publishToAllPlatforms(body)

    const allSucceeded = results.every(r => r.success)
    const anySucceeded = results.some(r => r.success)

    return NextResponse.json(
      { results, success: anySucceeded },
      { status: allSucceeded ? 200 : anySucceeded ? 207 : 500 },
    )
  } catch (err) {
    console.error('Publish error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Publish failed' },
      { status: 500 },
    )
  }
}
