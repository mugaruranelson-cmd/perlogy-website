// src/app/api/social/cron/weekly/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireCronOrAdminAuth } from '@/lib/social/auth'
import { runWeeklyCampaignPost } from '@/lib/social/campaign-runner'

export const maxDuration = 300

async function handleWeeklyCron(req: NextRequest) {
  const authError = requireCronOrAdminAuth(req)
  if (authError) return authError

  const url = new URL(req.url)
  const weekParam = url.searchParams.get('week')
  const dryRun = url.searchParams.get('dryRun') === 'true'
  const week = weekParam ? Number(weekParam) : undefined

  const result = await runWeeklyCampaignPost({
    week: Number.isFinite(week) ? week : undefined,
    dryRun,
  })

  return NextResponse.json(result, {
    status: result.status === 'success' ? 200 : 500,
  })
}

// Vercel Cron invokes GET by default; POST also supported for manual/external triggers
export async function GET(req: NextRequest) {
  return handleWeeklyCron(req)
}

export async function POST(req: NextRequest) {
  return handleWeeklyCron(req)
}
