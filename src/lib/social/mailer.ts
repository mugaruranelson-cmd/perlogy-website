// src/lib/social/mailer.ts
import nodemailer from 'nodemailer'
import { Resend } from 'resend'
import type { CampaignRunResult } from './types'

export async function sendCampaignSummaryEmail(
  data: CampaignRunResult,
): Promise<void> {
  const notifyTo = (process.env.NOTIFY_EMAIL || process.env.SMTP_USER || '').trim()
  if (!notifyTo) {
    console.warn('[Perlogy Social] NOTIFY_EMAIL / SMTP_USER not configured; skipping summary email.')
    return
  }

  const subject = `Perlogy Social Automation: Week ${data.week} — ${data.status.toUpperCase()}`
  const text = JSON.stringify(data, null, 2)

  // 1. Prefer SMTP via nodemailer (matches perlogy-social-automation)
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const port = parseInt(process.env.SMTP_PORT || '587', 10)
      const transporter = nodemailer.createTransport({
        host:   process.env.SMTP_HOST || 'smtp.gmail.com',
        port,
        secure: port === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      })

      await transporter.sendMail({
        from: process.env.SMTP_USER,
        to:   notifyTo,
        subject,
        text,
      })
      return
    } catch (err) {
      console.error('[Perlogy Social] SMTP notification failed:', err)
    }
  }

  // 2. Fallback to Resend (already configured for perlogy.co.ke)
  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY)
      await resend.emails.send({
        from:    'Perlogy Social Automation <info@perlogy.co.ke>',
        to:      [notifyTo],
        subject,
        text,
      })
    } catch (err) {
      console.error('[Perlogy Social] Resend notification failed:', err)
    }
  }
}
