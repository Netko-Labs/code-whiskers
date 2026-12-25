import { useQuery } from '@tanstack/react-query'
import {
  type OverviewRange,
  whiskersInstanceQuery,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import type { OverviewModel } from '../types'
import { isFreshInstance } from '../utils'
import { useActivityFeed } from './use-activity-feed'
import { useOverviewData } from './use-overview-data'
import { useOverviewSignals } from './use-overview-signals'
import { useTimeline } from './use-timeline'

/** Everything the page reads, asked for at once: no section waits for the one above it. */
export function useOverview(range: OverviewRange): OverviewModel {
  const { data: worker } = useQuery({ ...whiskersInstanceQuery(), retry: false })
  const { data: projects } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const signals = useOverviewSignals()
  const data = useOverviewData(range)
  const timeline = useTimeline(data.overview, signals.attention)
  const feed = useActivityFeed()
  return { isFresh: isFreshInstance(worker, projects), signals, data, timeline, feed }
}
