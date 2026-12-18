// src/lib/social/types.ts
import type { PostTemplate, SocialPlatform } from './config'

export interface PostBrief {
  template:      PostTemplate
  brief:         string
  platforms:     SocialPlatform[]
  includeLink:   boolean
  linkUrl?:      string
  scheduleDate?: string
  imagePath?:    string
}

export interface GeneratedPost {
  platform:    SocialPlatform
  copy:        string
  charCount:   number
  withinLimit: boolean
}

export interface PublishRequest {
  posts:         GeneratedPost[]
  platforms:     SocialPlatform[]
  linkUrl?:      string
  scheduleDate?: string
  imagePath?:    string
}

export interface PublishResult {
  platform: SocialPlatform
  success:  boolean
  postId?:  string
  error?:   string
  url?:     string
}

export interface PostHistoryItem {
  id:           string
  platform:     string
  content:      string
  status:       'published' | 'scheduled' | 'failed'
  createdAt:    string
  publishedAt?: string
  permalink?:   string
  metrics?: {
    likes?:    number
    comments?: number
    shares?:   number
    views?:    number
  }
}

export interface CampaignRunResult {
  week:      number
  title:     string
  status:    'success' | 'error'
  imageUrl?: string
  engine?:   string
  results?:  PublishResult[]
  error?:    string
  timestamp: string
}
