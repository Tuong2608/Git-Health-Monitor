import { useEffect, useState } from 'react'
import { ApiError, request } from '../api'

export type Row = Record<string, unknown>
export type Page<T = Row> = { items: T[]; overview?: Row; page: number; size: number; hasNext: boolean }
export type Capabilities = { canAnalyze: boolean; writesEnabled: boolean }

export const text = (value: unknown) => (value == null ? 'Chưa đo được' : String(value))
export const num = (value: unknown) =>
  typeof value === 'number'
    ? value.toLocaleString('vi-VN', { maximumFractionDigits: 4 })
    : 'Chưa đo được'
export const date = (value: unknown) =>
  typeof value === 'string' ? new Date(value).toLocaleString('vi-VN') : '—'

export function riskLevel(score: unknown): 'high' | 'medium' | 'low' | 'unknown' {
  if (typeof score !== 'number') return 'unknown'
  if (score >= 0.7) return 'high'
  if (score >= 0.4) return 'medium'
  return 'low'
}

export function statusTone(status: unknown): 'ok' | 'warn' | 'danger' | 'neutral' {
  const s = String(status ?? '').toUpperCase()
  if (s === 'SUCCEEDED' || s === 'COMPLETE' || s === 'CLOSED') return 'ok'
  if (s === 'RUNNING' || s === 'QUEUED' || s === 'ACKNOWLEDGED') return 'warn'
  if (s === 'FAILED' || s === 'OPEN') return 'danger'
  return 'neutral'
}

// Cancel on selection changes; an older request may never overwrite a new selection.
export function useRemote<T>(path: string | null, refresh = 0, poll = 0) {
  const [state, setState] = useState<{ path: string; refresh: number; data?: T; error?: string; code?: string }>({
    path: '',
    refresh: -1,
  })
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const load = async () => {
      try {
        const data = await request<T>(path, { signal: controller.signal })
        if (!controller.signal.aborted) setState({ path, refresh, data })
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            path,
            refresh,
            code: error instanceof ApiError ? error.code : undefined,
            error: error instanceof Error ? error.message : 'Không tải được dữ liệu.',
          })
        }
      } finally {
        if (poll && !controller.signal.aborted) timer = setTimeout(load, poll)
      }
    }
    // Strict Mode may unmount immediately. Avoid a second expensive range lookup.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load()
    })
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [path, refresh, poll])
  return state.path === path && state.refresh === refresh
    ? state
    : { data: undefined, error: undefined, code: undefined }
}

export type Snapshot = {
  id: number
  repositoryId: number
  windowStart: string
  windowEnd: string
  createdAt: string
  headSha: string
  configVersion: string
  configHash: string
  truncated: boolean
  commitCount: number
  coverageComplete?: boolean
  summary?: {
    currentJavaFiles?: number
    hotspotPopulation?: number
    ambiguousFiles?: number
    qualityFlags?: string[]
    historyFlags?: string[]
    coverageComplete?: boolean
  }
  evaluationStatus: string
  evaluationNotes?: Row[]
}

export type FileMetric = {
  fileId: number
  hotspotRank?: number | null
  matchCount?: number
  pathAtSnapshot: string
  hotspotScore: number | null
  changeFrequency: number | null
  maxCcn: number | null
  avgCcn: number | null
  hhi: number | null
  nloc: number | null
  functionCount: number | null
  churn: number | null
  unavailableReason?: string
  evidenceAvailable?: boolean
}

export const basename = (path: string) => path.split('/').at(-1) ?? path
export const directory = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))
export const incomplete = (s: Snapshot) =>
  s.truncated || (s.summary?.coverageComplete ?? s.coverageComplete) !== true

export function focusRegion(id: string) {
  const node = document.getElementById(id)
  if (!node) return
  node.focus({ preventScroll: true })
  node.scrollIntoView({ block: 'nearest' })
}
