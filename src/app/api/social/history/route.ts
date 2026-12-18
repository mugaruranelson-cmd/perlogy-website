// src/app/api/social/history/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminAuth } from '@/lib/social/auth'
import { getPostHistory } from '@/lib/social/publisher'

export async function GET(req: NextRequest) {
  const authError = requireAdminAuth(req)
  if (authError) return authError

  try {
    const posts = await getPostHistory(50)
    return NextResponse.json({ posts })
  } catch (err) {
    console.error('History fetch error:', err)
    return NextResponse.json(
      { error: 'Failed to fetch history' },
      { status: 500 },
    )
  }
}
