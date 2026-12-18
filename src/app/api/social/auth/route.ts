// src/app/api/social/auth/route.ts
import { NextRequest, NextResponse } from 'next/server'
import {
  clearAdminSessionCookie,
  isAdminAuthConfigured,
  isAdminRequestAuthenticated,
  setAdminSessionCookie,
  verifyPassword,
} from '@/lib/social/auth'

export async function GET(req: NextRequest) {
  return NextResponse.json({
    configured:    isAdminAuthConfigured(),
    authenticated: isAdminRequestAuthenticated(req),
  })
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      { error: 'ADMIN_PASSWORD is not configured in environment variables.' },
      { status: 503 },
    )
  }

  try {
    const body = await req.json()
    const password = typeof body?.password === 'string' ? body.password : ''

    if (!verifyPassword(password)) {
      return NextResponse.json(
        { error: 'Invalid password.' },
        { status: 401 },
      )
    }

    const res = NextResponse.json({ authenticated: true })
    setAdminSessionCookie(res)
    return res
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body.' },
      { status: 400 },
    )
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false })
  clearAdminSessionCookie(res)
  return res
}
