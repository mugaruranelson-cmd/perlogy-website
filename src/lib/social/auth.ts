// src/lib/social/auth.ts
import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'

export const ADMIN_COOKIE_NAME = 'perlogy_admin_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

function getAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim()
}

function getSigningSecret(): string {
  const customSecret = (process.env.ADMIN_SESSION_SECRET || '').trim()
  if (customSecret) return customSecret
  const password = getAdminPassword()
  return crypto
    .createHash('sha256')
    .update(`perlogy-admin-session:${password}`)
    .digest('hex')
}

export function isAdminAuthConfigured(): boolean {
  return getAdminPassword().length > 0
}

export function verifyPassword(candidate: string): boolean {
  const configured = getAdminPassword()
  if (!configured || !candidate) return false

  const a = crypto.createHash('sha256').update(candidate).digest()
  const b = crypto.createHash('sha256').update(configured).digest()
  return crypto.timingSafeEqual(a, b)
}

export function createSessionToken(): string {
  const expiresAt = Date.now() + SESSION_TTL_MS
  const payload = String(expiresAt)
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex')
  return `${payload}.${sig}`
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !isAdminAuthConfigured()) return false

  const parts = token.split('.')
  if (parts.length !== 2) return false

  const [payload, sig] = parts
  const expiresAt = Number(payload)
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex')

  const sigBuf = Buffer.from(sig, 'utf8')
  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  if (sigBuf.length !== expectedBuf.length) return false

  return crypto.timingSafeEqual(sigBuf, expectedBuf)
}

export function isAdminRequestAuthenticated(req: NextRequest): boolean {
  const cookieToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value
  return verifySessionToken(cookieToken)
}

export function isCronRequestAuthenticated(req: NextRequest): boolean {
  const cronSecret = (process.env.CRON_SECRET || '').trim()
  if (!cronSecret) return false

  const authHeader = req.headers.get('authorization') || ''
  if (!authHeader.startsWith('Bearer ')) return false

  const provided = authHeader.slice(7).trim()
  if (!provided) return false

  const a = crypto.createHash('sha256').update(provided).digest()
  const b = crypto.createHash('sha256').update(cronSecret).digest()
  return crypto.timingSafeEqual(a, b)
}

/**
 * Returns a NextResponse error if the request is not authenticated as admin,
 * or null if authentication passes.
 */
export function requireAdminAuth(req: NextRequest): NextResponse | null {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      { error: 'ADMIN_PASSWORD is not configured on the server.' },
      { status: 503 },
    )
  }

  if (!isAdminRequestAuthenticated(req)) {
    return NextResponse.json(
      { error: 'Unauthorized. Please sign in at /admin/social.' },
      { status: 401 },
    )
  }

  return null
}

/**
 * Allows either Vercel Cron Bearer CRON_SECRET or an authenticated admin session.
 */
export function requireCronOrAdminAuth(req: NextRequest): NextResponse | null {
  if (isCronRequestAuthenticated(req) || isAdminRequestAuthenticated(req)) {
    return null
  }
  return NextResponse.json(
    { error: 'Unauthorized. Valid CRON_SECRET or admin session required.' },
    { status: 401 },
  )
}

export function setAdminSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name:     ADMIN_COOKIE_NAME,
    value:    createSessionToken(),
    httpOnly: true,
    sameSite: 'lax',
    secure:   process.env.NODE_ENV === 'production',
    path:     '/',
    maxAge:   Math.floor(SESSION_TTL_MS / 1000),
  })
}

export function clearAdminSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name:     ADMIN_COOKIE_NAME,
    value:    '',
    httpOnly: true,
    sameSite: 'lax',
    secure:   process.env.NODE_ENV === 'production',
    path:     '/',
    maxAge:   0,
  })
}
