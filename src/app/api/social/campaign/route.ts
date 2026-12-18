// src/app/api/social/campaign/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminAuth } from '@/lib/social/auth'
import { POSTS } from '@/lib/social/posts'
import {
  getCurrentWeekNumber,
  getNextTuesdayEAT,
  runWeeklyCampaignPost,
} from '@/lib/social/campaign-runner'

export const maxDuration = 180

export async function GET(req: NextRequest) {
  const authError = requireAdminAuth(req)
  if (authError) return authError

  return NextResponse.json({
    currentWeek:      getCurrentWeekNumber(),
    nextScheduledRun: getNextTuesdayEAT(),
    cronSchedule:     'Every Tuesday at 10:00 AM EAT (07:00 UTC)',
    nanoBananaReady:  Boolean((process.env.NANO_BANANA_API_KEY || '').trim()),
    posts:            POSTS,
  })
}

export async function POST(req: NextRequest) {
  const authError = requireAdminAuth(req)
  if (authError) return authError

  try {
    const body = await req.json()
    const week = typeof body?.week === 'number' ? body.week : undefined
    const scheduleDate = typeof body?.scheduleDate === 'string' && body.scheduleDate.trim()
      ? body.scheduleDate.trim()
      : undefined
    const dryRun = Boolean(body?.dryRun)

    const result = await runWeeklyCampaignPost({ week, scheduleDate, dryRun })
    return NextResponse.json(result, {
      status: result.status === 'success' ? 200 : 500,
    })
  } catch (err) {
    console.error('Campaign run error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Campaign run failed' },
      { status: 500 },
    )
  }
}
