import { useEffect, useState } from 'react'
import type { TrackedRepository } from './api'

export type Section = 'facts' | 'trend' | 'code' | 'ai'
export type FileFilters = {
  q?: string
  sort?: 'hotspot' | 'ccn' | 'churn' | 'hhi'
  minHotspot?: string
  minCcn?: string
  minChurn?: string
  minHhi?: string
}
export type Route = {
  filters?: FileFilters
  comparisonPage?: number
  openAlertsOnly?: boolean
  repo?: TrackedRepository
  tab?: 'snapshot' | 'comparison' | 'monitoring' | 'jobs'
  snapshot?: number
  file?: number
  section?: Section
  page?: number
  compare?: [number, number]
}
export type Navigate = (route: Route, replace?: boolean) => void

// Keep browser Back useful on narrow screens. Never persist a preview, code, or AI consent.
export function useNavigation() {
  const [route, setRoute] = useState<Route>(() => history.state?.ghm ?? {})
  useEffect(() => {
    const restore = (event: PopStateEvent) => setRoute(event.state?.ghm ?? {})
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const navigate: Navigate = (next, replace = false) => {
    if (replace) history.replaceState({ ghm: next }, '')
    else history.pushState({ ghm: next }, '')
    setRoute(next)
  }
  return { route, navigate }
}
