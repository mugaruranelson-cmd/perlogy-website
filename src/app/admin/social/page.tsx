'use client'

import { useState, useCallback, useEffect, type FormEvent } from 'react'
import Link from 'next/link'
import {
  PLATFORMS,
  POST_TEMPLATES,
  OPTIMAL_TIMES,
  POSTING_TIMEZONE,
  QUICK_LINKS,
  SOCIAL_IMAGE_LIBRARY,
  type SocialPlatform,
  type PostTemplate,
} from '@/lib/social/config'
import type {
  GeneratedPost,
  PublishResult,
  PostHistoryItem,
  CampaignRunResult,
} from '@/lib/social/types'
import type { Post as CampaignPost } from '@/lib/social/posts'

const platformColors: Record<SocialPlatform, string> = {
  x:        '#000000',
  linkedin: '#0A66C2',
  facebook: '#1877F2',
}

const templateColors: Record<PostTemplate, string> = {
  'case-study':      '#F25C1A',
  'brand-spotlight': '#1635D4',
  'si-tip':          '#059669',
  'industry-news':   '#7C3AED',
}

const tagColors: Record<string, string> = {
  led:         '#F25C1A',
  signage:     '#1635D4',
  proav:       '#059669',
  hospitality: '#D97706',
  strategy:    '#7C3AED',
}

interface CampaignOverview {
  currentWeek:      number
  nextScheduledRun: string
  cronSchedule:     string
  nanoBananaReady:  boolean
  posts:            CampaignPost[]
}

export default function SocialAdminPage() {
  // ── Auth state ─────────────────────────────────────────────
  const [authLoading, setAuthLoading]     = useState(true)
  const [authConfigured, setAuthConfigured] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)
  const [passwordInput, setPasswordInput] = useState('')
  const [authError, setAuthError]         = useState('')
  const [signingIn, setSigningIn]         = useState(false)

  // ── View state ─────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'compose' | 'campaign' | 'history'>('compose')

  // ── Compose state ──────────────────────────────────────────
  const [template, setTemplate]       = useState<PostTemplate>('case-study')
  const [brief, setBrief]             = useState('')
  const [platforms, setPlatforms]     = useState<SocialPlatform[]>(['x', 'linkedin', 'facebook'])
  const [includeLink, setIncludeLink] = useState(true)
  const [linkUrl, setLinkUrl]         = useState('https://perlogy.co.ke')
  const [scheduleDate, setScheduleDate] = useState('')
  const [imagePath, setImagePath]     = useState('')

  // ── Image generation state ─────────────────────────────────
  const [generatingImage, setGeneratingImage] = useState(false)
  const [imagePrompt, setImagePrompt]         = useState('')
  const [imageModel, setImageModel]           = useState<'nano banana' | 'nano banana pro'>('nano banana pro')
  const [imageEngineMsg, setImageEngineMsg]   = useState('')

  // ── Generated posts state ──────────────────────────────────
  const [generatedPosts, setGeneratedPosts] = useState<GeneratedPost[]>([])
  const [editedPosts, setEditedPosts]       = useState<Record<SocialPlatform, string>>({
    x:        '',
    linkedin: '',
    facebook: '',
  })

  // ── Campaign state ─────────────────────────────────────────
  const [campaign, setCampaign]                 = useState<CampaignOverview | null>(null)
  const [loadingCampaign, setLoadingCampaign]   = useState(false)
  const [expandedWeek, setExpandedWeek]         = useState<number | null>(null)
  const [runningWeek, setRunningWeek]           = useState<number | null>(null)
  const [campaignResult, setCampaignResult]     = useState<CampaignRunResult | null>(null)

  // ── Shared UI state ────────────────────────────────────────
  const [generating, setGenerating]         = useState(false)
  const [publishing, setPublishing]         = useState(false)
  const [results, setResults]               = useState<PublishResult[]>([])
  const [history, setHistory]               = useState<PostHistoryItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [error, setError]                   = useState('')

  const selectedTemplate = POST_TEMPLATES.find(t => t.id === template) ?? POST_TEMPLATES[0]

  // ── Check auth session on mount ────────────────────────────
  useEffect(() => {
    let active = true
    async function checkSession() {
      try {
        const res = await fetch('/api/social/auth')
        const data = await res.json()
        if (!active) return
        setAuthConfigured(Boolean(data.configured))
        setAuthenticated(Boolean(data.authenticated))
      } catch {
        if (active) setAuthError('Unable to reach authentication service.')
      } finally {
        if (active) setAuthLoading(false)
      }
    }
    checkSession()
    return () => { active = false }
  }, [])

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    if (!passwordInput.trim()) return
    setSigningIn(true)
    setAuthError('')

    try {
      const res = await fetch('/api/social/auth', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ password: passwordInput }),
      })
      const data = await res.json()
      if (!res.ok) {
        setAuthError(data.error || 'Sign-in failed')
        return
      }
      setAuthenticated(true)
      setPasswordInput('')
    } catch {
      setAuthError('Network error while signing in.')
    } finally {
      setSigningIn(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/social/auth', { method: 'DELETE' })
    setAuthenticated(false)
    setGeneratedPosts([])
    setResults([])
    setHistory([])
    setCampaign(null)
  }

  const togglePlatform = (p: SocialPlatform) => {
    setPlatforms(prev =>
      prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p],
    )
  }

  // ── Generate copy ──────────────────────────────────────────
  const handleGenerate = useCallback(async () => {
    if (!brief.trim()) {
      setError('Please write a brief before generating.')
      return
    }
    if (platforms.length === 0) {
      setError('Select at least one platform.')
      return
    }

    setGenerating(true)
    setError('')
    setResults([])

    try {
      const res = await fetch('/api/social/generate', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          template,
          brief,
          platforms,
          includeLink,
          linkUrl: includeLink ? linkUrl : undefined,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `Generate failed: ${res.status}`)

      setGeneratedPosts(data.posts)
      const edits: Record<SocialPlatform, string> = { x: '', linkedin: '', facebook: '' }
      data.posts.forEach((p: GeneratedPost) => {
        edits[p.platform] = p.copy
      })
      setEditedPosts(edits)

      if (!imagePrompt) {
        setImagePrompt(brief)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setGenerating(false)
    }
  }, [brief, template, platforms, includeLink, linkUrl, imagePrompt])

  // ── Generate Image ─────────────────────────────────────────
  const handleGenerateImage = useCallback(async () => {
    if (!imagePrompt.trim()) {
      setError('Please provide an image prompt.')
      return
    }

    setGeneratingImage(true)
    setError('')
    setImageEngineMsg('')

    const brandingInstruction =
      '\n\nMANDATORY: Include Perlogy Technologies logo bottom-right in white and subtle contact watermark "www.perlogy.co.ke | WhatsApp: +254 792 651 241".'
    const fullPrompt = `${imagePrompt}${brandingInstruction}`

    try {
      const res = await fetch('/api/social/generate-image', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          prompt: fullPrompt,
          model:  imageModel,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `Image generation failed: ${res.status}`)

      setImagePath(data.imagePath)
      setImageEngineMsg(data.message || '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image generation failed')
    } finally {
      setGeneratingImage(false)
    }
  }, [imagePrompt, imageModel])

  // ── Publish from Composer ──────────────────────────────────
  const handlePublish = useCallback(async (immediate: boolean) => {
    if (generatedPosts.length === 0) {
      setError('Generate copy first.')
      return
    }

    setPublishing(true)
    setError('')

    const postsToPublish = generatedPosts.map(p => ({
      ...p,
      copy: editedPosts[p.platform] ?? p.copy,
    }))

    try {
      const res = await fetch('/api/social/publish', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          posts:        postsToPublish,
          platforms,
          linkUrl:      includeLink ? linkUrl : undefined,
          scheduleDate: immediate ? undefined : scheduleDate || undefined,
          imagePath:    imagePath || undefined,
        }),
      })

      const data = await res.json()
      if (!res.ok && !data.results) {
        throw new Error(data.error || 'Publish failed')
      }
      setResults(data.results || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed')
    } finally {
      setPublishing(false)
    }
  }, [generatedPosts, editedPosts, platforms, includeLink, linkUrl, scheduleDate, imagePath])

  // ── Load 12-week campaign ──────────────────────────────────
  const loadCampaign = useCallback(async () => {
    setLoadingCampaign(true)
    setError('')
    try {
      const res = await fetch('/api/social/campaign')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load campaign')
      setCampaign(data)
      setExpandedWeek(prev => prev ?? data.currentWeek)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaign')
    } finally {
      setLoadingCampaign(false)
    }
  }, [])

  const handleRunCampaignWeek = async (week: number, dryRun: boolean) => {
    setRunningWeek(week)
    setCampaignResult(null)
    setError('')

    try {
      const res = await fetch('/api/social/campaign', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ week, dryRun }),
      })
      const data: CampaignRunResult = await res.json()
      setCampaignResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Campaign execution failed')
    } finally {
      setRunningWeek(null)
    }
  }

  const handleLoadCampaignIntoComposer = (post: CampaignPost) => {
    setPlatforms(['linkedin', 'facebook'])
    setBrief(`Week ${post.week}: ${post.title}`)
    setImagePrompt(post.imagePrompt)
    setGeneratedPosts([
      {
        platform:    'linkedin',
        copy:        post.linkedinCaption,
        charCount:   post.linkedinCaption.length,
        withinLimit: post.linkedinCaption.length <= 3000,
      },
      {
        platform:    'facebook',
        copy:        post.facebookCaption,
        charCount:   post.facebookCaption.length,
        withinLimit: post.facebookCaption.length <= 63206,
      },
    ])
    setEditedPosts({
      x:        '',
      linkedin: post.linkedinCaption,
      facebook: post.facebookCaption,
    })
    setResults([])
    setError('')
    setActiveTab('compose')
  }

  // ── Load history ───────────────────────────────────────────
  const loadHistory = useCallback(async () => {
    setLoadingHistory(true)
    setError('')
    try {
      const res = await fetch('/api/social/history')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load history')
      setHistory(data.posts || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load history')
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (!authenticated) return
    if (activeTab === 'history') loadHistory()
    if (activeTab === 'campaign' && !campaign) loadCampaign()
  }, [authenticated, activeTab, campaign, loadHistory, loadCampaign])

  // ── Loading gate ───────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A1128] text-white">
        <p className="text-[13px] text-white/70">Checking session...</p>
      </div>
    )
  }

  // ── Login gate ─────────────────────────────────────────────
  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A1128] px-4">
        <div className="w-full max-w-md bg-[#0F1E45] border border-white/10 rounded-2xl p-8 shadow-2xl">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#F25C1A] mb-2">
            Perlogy Technologies
          </p>
          <h1 className="text-[22px] font-semibold text-white mb-1">
            Social Media Admin
          </h1>
          <p className="text-[12px] text-white/60 mb-6">
            Sign in to compose posts, manage the 12-week campaign, and publish across Perlogy channels.
          </p>

          {!authConfigured ? (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-4 text-[12px] text-[#B91C1C]">
              <strong>ADMIN_PASSWORD</strong> is not configured on the server yet. Add it to{' '}
              <code>.env.local</code> (and Vercel environment variables) and restart the server.
            </div>
          ) : (
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <div>
                <label className="block text-[11px] font-medium text-white/80 mb-1.5">
                  Admin password
                </label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A1128] border border-white/15 text-white text-[13px] placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#1635D4]"
                />
              </div>

              {authError && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5 text-[12px] text-[#B91C1C]">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={signingIn || !passwordInput.trim()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#F25C1A] hover:bg-[#E04E12] disabled:opacity-50 text-white text-[13px] font-semibold transition-colors"
              >
                {signingIn ? 'Signing in...' : 'Sign in →'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-white/10 text-center">
            <Link href="/" className="text-[12px] text-white/60 hover:text-white transition-colors">
              ← Return to perlogy.co.ke
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ── Authenticated Dashboard ────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--color-background-tertiary)] text-[var(--color-text-primary)]">
      {/* Header */}
      <div className="bg-[#0A1128] border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#F25C1A] mb-0.5">
                Perlogy Technologies
              </p>
              <h1 className="text-[19px] font-semibold text-white">
                Social Media &amp; Campaign Manager
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'compose',  label: 'Compose' },
                { id: 'campaign', label: '12-Week Campaign' },
                { id: 'history',  label: 'History' },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'text-[12px] font-medium px-3.5 py-2 rounded-lg transition-all duration-150',
                  activeTab === tab.id
                    ? 'bg-[#1635D4] text-white'
                    : 'text-white/60 hover:text-white hover:bg-white/5',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}

            <div className="h-5 w-px bg-white/15 mx-1 hidden sm:block" />

            <Link
              href="/"
              className="text-[12px] text-white/60 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
            >
              ← Website
            </Link>
            <button
              onClick={handleLogout}
              className="text-[12px] text-white/60 hover:text-[#FF7A3D] px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-3 text-[12px] text-[#B91C1C]">
            {error}
          </div>
        )}

        {/* ── COMPOSE TAB ──────────────────────────────────── */}
        {activeTab === 'compose' && (
          <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
            {/* LEFT: Configuration panel */}
            <div className="flex flex-col gap-5">
              {/* Template selector */}
              <div className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl p-5 shadow-sm">
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-text-secondary)] mb-3">
                  Post type
                </p>
                <div className="flex flex-col gap-2">
                  {POST_TEMPLATES.map(t => (
                    <button
                      key={t.id}
                      onClick={() => setTemplate(t.id)}
                      className={[
                        'flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-150',
                        template === t.id
                          ? 'bg-[var(--color-background-secondary)] ring-1 ring-[#1635D4]/30'
                          : 'hover:bg-[var(--color-background-secondary)]',
                      ].join(' ')}
                    >
                      <div
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ background: t.color }}
                      />
                      <div>
                        <p className="text-[12px] font-medium text-[var(--color-text-primary)]">
                          {t.label}
                        </p>
                        <p className="text-[10px] text-[var(--color-text-secondary)]">
                          {t.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Platform selector */}
              <div className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl p-5 shadow-sm">
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-text-secondary)] mb-3">
                  Platforms
                </p>
                <div className="flex flex-col gap-2">
                  {PLATFORMS.map(p => (
                    <label key={p.id} className="flex items-center gap-3 cursor-pointer py-1">
                      <input
                        type="checkbox"
                        checked={platforms.includes(p.id)}
                        onChange={() => togglePlatform(p.id)}
                        className="w-4 h-4 rounded text-[#1635D4]"
                      />
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ background: p.color }}
                      />
                      <span className="text-[13px] text-[var(--color-text-primary)]">
                        {p.label}
                      </span>
                      <span className="text-[10px] text-[var(--color-text-secondary)] ml-auto">
                        {p.maxChars} chars
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Link option + quick website links */}
              <div className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl p-5 shadow-sm">
                <label className="flex items-center gap-2 mb-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeLink}
                    onChange={e => setIncludeLink(e.target.checked)}
                    className="w-4 h-4 rounded text-[#1635D4]"
                  />
                  <span className="text-[12px] font-medium text-[var(--color-text-primary)]">
                    Include link
                  </span>
                </label>
                {includeLink && (
                  <div className="flex flex-col gap-2">
                    <input
                      type="url"
                      value={linkUrl}
                      onChange={e => setLinkUrl(e.target.value)}
                      placeholder="https://perlogy.co.ke/..."
                      className="w-full text-[12px] px-3 py-2 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-primary)] focus:ring-1 focus:ring-[#1635D4]"
                    />
                    <select
                      value=""
                      onChange={e => {
                        if (e.target.value) setLinkUrl(e.target.value)
                      }}
                      className="w-full text-[11px] px-2.5 py-1.5 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-secondary)]"
                    >
                      <option value="">Quick-fill a perlogy.co.ke page...</option>
                      {QUICK_LINKS.map(item => (
                        <option key={item.url} value={item.url}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Image generation + library picker */}
              <div className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl p-5 shadow-sm">
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-text-secondary)] mb-3">
                  Image (Nano Banana AI or Library)
                </p>
                <textarea
                  value={imagePrompt}
                  onChange={e => setImagePrompt(e.target.value)}
                  placeholder="Describe the 16:9 image to generate..."
                  rows={3}
                  className="w-full text-[12px] px-3 py-2.5 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-primary)] resize-none mb-2.5 focus:ring-1 focus:ring-[#1635D4]"
                />
                <div className="flex gap-2 items-center mb-3">
                  <select
                    value={imageModel}
                    onChange={e => setImageModel(e.target.value as 'nano banana' | 'nano banana pro')}
                    className="flex-1 text-[11px] px-2 py-1.5 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-primary)]"
                  >
                    <option value="nano banana pro">Nano Banana Pro</option>
                    <option value="nano banana">Nano Banana 2</option>
                  </select>
                  <button
                    onClick={handleGenerateImage}
                    disabled={generatingImage || !imagePrompt.trim()}
                    className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-[11px] font-medium hover:bg-[#047857] disabled:opacity-50"
                  >
                    {generatingImage ? 'Generating...' : 'Generate'}
                  </button>
                </div>

                <select
                  value=""
                  onChange={e => {
                    if (e.target.value) {
                      setImagePath(e.target.value)
                      setImageEngineMsg('Selected from Perlogy social library')
                    }
                  }}
                  className="w-full text-[11px] px-2.5 py-1.5 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-secondary)] mb-2"
                >
                  <option value="">Or pick a saved Perlogy social graphic...</option>
                  {SOCIAL_IMAGE_LIBRARY.map(img => (
                    <option key={img.path} value={img.path}>
                      {img.label}
                    </option>
                  ))}
                </select>

                {imageEngineMsg && (
                  <p className="text-[10px] text-[var(--color-text-secondary)] mb-2">
                    {imageEngineMsg}
                  </p>
                )}

                {imagePath && (
                  <div className="mt-2 rounded-lg overflow-hidden border border-[var(--color-border-tertiary)] relative bg-black/5 aspect-video">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imagePath} alt="Selected social media visual" className="w-full h-full object-cover" />
                    <button
                      onClick={() => {
                        setImagePath('')
                        setImageEngineMsg('')
                      }}
                      className="absolute top-1.5 right-1.5 bg-white/90 rounded-full w-6 h-6 flex items-center justify-center text-[10px] hover:bg-white text-black shadow"
                      aria-label="Remove image"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              {/* Schedule option */}
              <div className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl p-5 shadow-sm">
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-text-secondary)] mb-2">
                  Schedule (optional)
                </p>
                <p className="text-[10px] text-[var(--color-text-secondary)] mb-3">
                  Timezone: {POSTING_TIMEZONE}. Leave blank to post immediately.
                </p>
                <input
                  type="datetime-local"
                  value={scheduleDate}
                  onChange={e => setScheduleDate(e.target.value)}
                  className="w-full text-[12px] px-3 py-2 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-primary)]"
                />
                <div className="mt-3 flex flex-col gap-1.5">
                  {PLATFORMS.filter(p => platforms.includes(p.id)).map(p => (
                    <p key={p.id} className="text-[10px] text-[var(--color-text-secondary)]">
                      <span style={{ color: p.color }}>{p.label}:</span> optimal {OPTIMAL_TIMES[p.id]} EAT
                    </p>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT: Brief + Generated posts */}
            <div className="flex flex-col gap-5">
              <div className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl p-5 shadow-sm">
                <p
                  className="text-[10px] font-bold tracking-[0.2em] uppercase mb-2"
                  style={{ color: templateColors[template] }}
                >
                  {selectedTemplate.label} — brief
                </p>
                <textarea
                  value={brief}
                  onChange={e => setBrief(e.target.value)}
                  placeholder={selectedTemplate.briefPrompt}
                  rows={5}
                  className="w-full text-[13px] px-4 py-3 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-primary)] resize-none leading-[1.6] focus:ring-1 focus:ring-[#1635D4]"
                />
                <button
                  onClick={handleGenerate}
                  disabled={generating || !brief.trim()}
                  className={[
                    'mt-4 w-full py-3 px-4 rounded-lg text-[13px] font-semibold text-white transition-all duration-150',
                    generating || !brief.trim()
                      ? 'opacity-50 cursor-not-allowed bg-[#1635D4]'
                      : 'bg-[#1635D4] hover:bg-[#2244E8] active:scale-[0.99] shadow-md',
                  ].join(' ')}
                >
                  {generating
                    ? 'Generating copy...'
                    : `Generate ${platforms.length} platform version${platforms.length !== 1 ? 's' : ''} →`}
                </button>
              </div>

              {generatedPosts.length > 0 && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[14px] font-semibold text-[var(--color-text-primary)]">
                      Review and edit before publishing:
                    </p>
                    <p className="text-[11px] text-[var(--color-text-secondary)] italic">
                      LinkedIn, Facebook, and X copy stay separate.
                    </p>
                  </div>

                  {generatedPosts.map(post => {
                    const plat = PLATFORMS.find(p => p.id === post.platform)!
                    const editedCopy = editedPosts[post.platform] ?? post.copy
                    const charCount = editedCopy.length
                    const overLimit = charCount > plat.maxChars

                    return (
                      <div
                        key={post.platform}
                        className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl overflow-hidden shadow-sm"
                      >
                        <div className="px-4 py-3 border-b border-[var(--color-border-tertiary)] flex items-center justify-between bg-black/5">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-2 h-2 rounded-full"
                              style={{ background: plat.color }}
                            />
                            <span className="text-[12px] font-bold text-[var(--color-text-primary)]">
                              {plat.label}
                            </span>
                          </div>
                          <span
                            className={[
                              'text-[11px] font-medium',
                              overLimit
                                ? 'text-[#B91C1C]'
                                : 'text-[var(--color-text-secondary)]',
                            ].join(' ')}
                          >
                            {charCount} / {plat.maxChars}
                          </span>
                        </div>
                        <div className="p-4">
                          <textarea
                            value={editedCopy}
                            onChange={e =>
                              setEditedPosts(prev => ({
                                ...prev,
                                [post.platform]: e.target.value,
                              }))
                            }
                            rows={8}
                            className="w-full text-[13px] px-3 py-3 border border-[var(--color-border-tertiary)] rounded-lg bg-[var(--color-background-secondary)] text-[var(--color-text-primary)] resize-none leading-[1.65] focus:ring-1 focus:ring-[#1635D4]"
                          />
                        </div>
                      </div>
                    )
                  })}

                  <div className="flex gap-3">
                    <button
                      onClick={() => handlePublish(true)}
                      disabled={publishing}
                      className={[
                        'flex-1 py-3 px-4 rounded-lg text-[13px] font-bold text-white bg-[#F25C1A] hover:bg-[#E04E12] active:scale-[0.99] transition-all duration-150 shadow-md',
                        publishing ? 'opacity-50 cursor-not-allowed' : '',
                      ].join(' ')}
                    >
                      {publishing ? 'Publishing...' : 'Publish now →'}
                    </button>
                    {scheduleDate && (
                      <button
                        onClick={() => handlePublish(false)}
                        disabled={publishing}
                        className={[
                          'flex-1 py-3 px-4 rounded-lg text-[13px] font-bold border border-[#1635D4]/40 text-[#1635D4] hover:bg-[#1635D4]/10 transition-all duration-150',
                          publishing ? 'opacity-50 cursor-not-allowed' : '',
                        ].join(' ')}
                      >
                        Schedule for {scheduleDate}
                      </button>
                    )}
                  </div>

                  {results.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {results.map(r => (
                        <div
                          key={r.platform}
                          className={[
                            'flex items-center justify-between px-4 py-3 rounded-lg',
                            r.success ? 'bg-[#F0FDF4]' : 'bg-[#FEF2F2]',
                          ].join(' ')}
                        >
                          <span
                            className={[
                              'text-[12px] font-medium capitalize',
                              r.success ? 'text-[#15803D]' : 'text-[#B91C1C]',
                            ].join(' ')}
                          >
                            {r.platform} — {r.success ? 'Published ✓' : `Failed: ${r.error}`}
                          </span>
                          {r.url && (
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-[#1635D4] hover:underline"
                            >
                              View post →
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── 12-WEEK CAMPAIGN TAB ─────────────────────────── */}
        {activeTab === 'campaign' && (
          <div className="flex flex-col gap-6">
            {/* Automation status bar */}
            <div className="bg-[#0A1128] text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#F25C1A] mb-1">
                  Automated 12-Week Thought Leadership Series
                </p>
                <h2 className="text-[17px] font-semibold">
                  {campaign
                    ? `Current Active Cycle: Week ${campaign.currentWeek} of 12`
                    : 'Loading 12-week campaign...'}
                </h2>
                {campaign && (
                  <p className="text-[12px] text-white/65 mt-1">
                    {campaign.cronSchedule} · Next scheduled run:{' '}
                    <span className="text-white font-medium">{campaign.nextScheduledRun}</span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                {campaign && (
                  <span
                    className={[
                      'text-[11px] font-medium px-3 py-1.5 rounded-full',
                      campaign.nanoBananaReady
                        ? 'bg-[#059669]/20 text-[#6EE7B7] border border-[#059669]/40'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-500/40',
                    ].join(' ')}
                  >
                    {campaign.nanoBananaReady
                      ? 'Nano Banana Pro Ready ✓'
                      : 'Pollinations Fallback (Add NANO_BANANA_API_KEY)'}
                  </span>
                )}
                <button
                  onClick={loadCampaign}
                  disabled={loadingCampaign}
                  className="text-[12px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition-colors"
                >
                  {loadingCampaign ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
            </div>

            {/* Live campaign run output */}
            {campaignResult && (
              <div
                className={[
                  'rounded-xl border p-5',
                  campaignResult.status === 'success'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]',
                ].join(' ')}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <p className="text-[13px] font-bold">
                    Week {campaignResult.week}: {campaignResult.title} —{' '}
                    {campaignResult.status === 'success' ? 'Completed ✓' : 'Failed'}
                  </p>
                  <span className="text-[11px] opacity-80">{campaignResult.timestamp}</span>
                </div>
                {campaignResult.engine && (
                  <p className="text-[12px] mb-2">Image engine: {campaignResult.engine}</p>
                )}
                {campaignResult.error && (
                  <p className="text-[12px] mb-2">{campaignResult.error}</p>
                )}
                {campaignResult.imageUrl && (
                  <div className="mt-3 max-w-md rounded-lg overflow-hidden border border-black/10 aspect-video">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={campaignResult.imageUrl}
                      alt={`Week ${campaignResult.week} preview`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {campaignResult.results && campaignResult.results.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {campaignResult.results.map(r => (
                      <span
                        key={r.platform}
                        className="text-[11px] font-medium px-2.5 py-1 rounded bg-white/70 capitalize"
                      >
                        {r.platform}: {r.success ? 'Published ✓' : `Error: ${r.error}`}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 12 finalized posts list */}
            <div className="flex flex-col gap-3">
              {campaign?.posts.map(post => {
                const isCurrent = post.week === campaign.currentWeek
                const isExpanded = expandedWeek === post.week
                const isRunning = runningWeek === post.week

                return (
                  <div
                    key={post.week}
                    className={[
                      'bg-[var(--color-background-primary)] border rounded-xl overflow-hidden shadow-sm',
                      isCurrent
                        ? 'border-[#F25C1A] ring-1 ring-[#F25C1A]/25'
                        : 'border-[var(--color-border-tertiary)]',
                    ].join(' ')}
                  >
                    <button
                      onClick={() => setExpandedWeek(isExpanded ? null : post.week)}
                      className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--color-background-secondary)] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#0A1128] text-white">
                          Week {post.week}
                        </span>
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-white"
                          style={{ background: tagColors[post.tag] || '#1635D4' }}
                        >
                          {post.tagLabel}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F25C1A]/15 text-[#F25C1A]">
                            Active Week
                          </span>
                        )}
                        <span className="text-[14px] font-medium text-[var(--color-text-primary)]">
                          {post.title}
                        </span>
                      </div>
                      <span className="text-[12px] text-[var(--color-text-secondary)]">
                        {isExpanded ? 'Hide ▲' : 'Inspect ▼'}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="px-5 pb-5 pt-2 border-t border-[var(--color-border-tertiary)] flex flex-col gap-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="bg-[var(--color-background-secondary)] rounded-lg p-4 border border-[var(--color-border-tertiary)]">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0A66C2] mb-2">
                              LinkedIn Caption
                            </p>
                            <pre className="text-[12px] whitespace-pre-wrap font-sans leading-[1.6] text-[var(--color-text-primary)]">
                              {post.linkedinCaption}
                            </pre>
                          </div>

                          <div className="bg-[var(--color-background-secondary)] rounded-lg p-4 border border-[var(--color-border-tertiary)]">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1877F2] mb-2">
                              Facebook Caption
                            </p>
                            <pre className="text-[12px] whitespace-pre-wrap font-sans leading-[1.6] text-[var(--color-text-primary)]">
                              {post.facebookCaption}
                            </pre>
                          </div>
                        </div>

                        <div className="bg-[var(--color-background-secondary)] rounded-lg p-3.5 border border-[var(--color-border-tertiary)]">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                            Nano Banana Pro Image Prompt
                          </p>
                          <p className="text-[12px] text-[var(--color-text-secondary)] leading-[1.5]">
                            {post.imagePrompt}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            onClick={() => handleLoadCampaignIntoComposer(post)}
                            className="px-4 py-2 rounded-lg text-[12px] font-semibold bg-[#1635D4] text-white hover:bg-[#2244E8] transition-colors"
                          >
                            Load into Composer
                          </button>
                          <button
                            onClick={() => handleRunCampaignWeek(post.week, true)}
                            disabled={runningWeek !== null}
                            className="px-4 py-2 rounded-lg text-[12px] font-semibold border border-[var(--color-border-tertiary)] text-[var(--color-text-primary)] hover:bg-[var(--color-background-secondary)] disabled:opacity-50 transition-colors"
                          >
                            {isRunning ? 'Running...' : 'Preview AI Image'}
                          </button>
                          <button
                            onClick={() => handleRunCampaignWeek(post.week, false)}
                            disabled={runningWeek !== null}
                            className="px-4 py-2 rounded-lg text-[12px] font-semibold bg-[#F25C1A] text-white hover:bg-[#E04E12] disabled:opacity-50 transition-colors"
                          >
                            {isRunning
                              ? 'Generating & Publishing...'
                              : `Generate Image & Publish Week ${post.week} →`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── HISTORY TAB ──────────────────────────────────── */}
        {activeTab === 'history' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[18px] font-medium text-[var(--color-text-primary)]">
                Post history
              </h2>
              <button
                onClick={loadHistory}
                disabled={loadingHistory}
                className="text-[12px] text-[#1635D4] hover:underline"
              >
                {loadingHistory ? 'Loading...' : 'Refresh'}
              </button>
            </div>

            {history.length === 0 && !loadingHistory && (
              <div className="text-center py-16 text-[var(--color-text-secondary)] text-[13px]">
                No posts yet. Publish something to see it here.
              </div>
            )}

            <div className="flex flex-col gap-3">
              {history.map(post => (
                <div
                  key={`${post.id}-${post.platform}`}
                  className="bg-[var(--color-background-primary)] border border-[var(--color-border-tertiary)] rounded-xl p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{
                          background:
                            platformColors[post.platform as SocialPlatform] ?? '#888',
                        }}
                      />
                      <span className="text-[12px] font-bold text-[var(--color-text-primary)] capitalize">
                        {post.platform}
                      </span>
                      <span
                        className={[
                          'text-[10px] font-medium px-2 py-0.5 rounded-full',
                          post.status === 'published'
                            ? 'bg-[#F0FDF4] text-[#15803D]'
                            : post.status === 'scheduled'
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'bg-[#FEF2F2] text-[#B91C1C]',
                        ].join(' ')}
                      >
                        {post.status}
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--color-text-secondary)] flex-shrink-0">
                      {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--color-text-secondary)] line-clamp-3 leading-[1.6]">
                    {post.content}
                  </p>
                  {post.metrics && (
                    <div className="flex gap-4 mt-2.5">
                      {Object.entries(post.metrics)
                        .filter(([, v]) => v && v > 0)
                        .map(([k, v]) => (
                          <span
                            key={k}
                            className="text-[10px] text-[var(--color-text-secondary)]"
                          >
                            {v} {k}
                          </span>
                        ))}
                    </div>
                  )}
                  {post.permalink && (
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#1635D4] hover:underline mt-2 block"
                    >
                      View on platform →
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
