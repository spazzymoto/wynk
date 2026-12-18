import PocketBase from 'pocketbase'
import type { HistoryRange, HistoryResponse, PublicDashboardPayload } from './types'

const baseUrl =
  (import.meta.env.VITE_PB_URL as string | undefined)?.replace(/\/$/, '') ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8090')

export const pb = new PocketBase(baseUrl)
pb.autoCancellation(false)

export function getApiBaseUrl(): string {
  return baseUrl
}

export async function fetchPinHistory(
  deviceId: string,
  pinKey: string,
  range: HistoryRange = '24h',
  buckets?: number
): Promise<HistoryResponse> {
  const params = new URLSearchParams({
    device: deviceId,
    key: pinKey,
    range
  })
  if (buckets) params.set('buckets', String(buckets))

  const res = await fetch(`${baseUrl}/api/wynk/history?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${pb.authStore.token}`
    }
  })
  if (!res.ok) {
    throw new Error(`Failed to fetch history (${res.status})`)
  }
  return res.json()
}

export async function fetchPublicDashboard(shareToken: string): Promise<PublicDashboardPayload> {
  const res = await fetch(`${baseUrl}/api/wynk/public/${encodeURIComponent(shareToken)}`)
  if (!res.ok) {
    throw new Error(res.status === 404 ? 'Shared dashboard not found or sharing is disabled' : `HTTP ${res.status}`)
  }
  return res.json()
}

export async function fetchPublicPinHistory(
  shareToken: string,
  deviceId: string,
  pinKey: string,
  range: HistoryRange = '24h',
  buckets?: number
): Promise<HistoryResponse> {
  const params = new URLSearchParams({
    device: deviceId,
    key: pinKey,
    range
  })
  if (buckets) params.set('buckets', String(buckets))

  const res = await fetch(
    `${baseUrl}/api/wynk/public/${encodeURIComponent(shareToken)}/history?${params.toString()}`
  )
  if (!res.ok) {
    throw new Error(`Failed to fetch public history (${res.status})`)
  }
  return res.json()
}

export function isDeviceOnline(device: { last_seen?: string; offline_timeout_seconds?: number }, nowMs = Date.now()): boolean {
  if (!device.last_seen) return false
  const parsed = Date.parse(device.last_seen.includes('T') ? device.last_seen : device.last_seen.replace(' ', 'T'))
  if (Number.isNaN(parsed)) return false
  const timeoutSec = device.offline_timeout_seconds && device.offline_timeout_seconds >= 5 ? device.offline_timeout_seconds : 300
  return nowMs - parsed <= timeoutSec * 1000
}

export function formatRelativeTime(iso?: string, nowMs = Date.now()): string {
  if (!iso) return 'Never'
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T')
  const ts = Date.parse(normalized)
  if (Number.isNaN(ts)) return iso
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000))
  if (diffSec < 5) return 'Just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  return `${diffDay}d ago`
}

export function formatPinValue(val: unknown, decimals?: number): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'number') {
    if (typeof decimals === 'number' && decimals >= 0) {
      return val.toFixed(decimals)
    }
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(3)))
  }
  if (typeof val === 'boolean') return val ? 'true' : 'false'
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}
