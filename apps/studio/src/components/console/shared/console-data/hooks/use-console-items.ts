import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { triageQuery, viewerQuery } from '@/integrations/studio-api'
import {
  whiskersLogPatternsQuery,
  whiskersProjectsQuery,
  whiskersReviewsQuery,
} from '@/integrations/whiskers'
import type { ConsoleItem } from '../../console-model'
import type { CountSource, SourceState } from '../types'
import {
  alertToConsoleItem,
  issueToConsoleItem,
  latestReviewPerOpenPullRequest,
  logPatternToConsoleItem,
  ownedIssueIds,
  reviewToConsoleItem,
} from '../utils'
import { useInboxIssues } from './use-inbox-issues'
import { useSources } from './use-sources'

export type ConsoleItemsResult = {
  items: ConsoleItem[]
  /** Counting `items` is only a total once everything `countSources` names has answered. */
  sources: Record<CountSource, SourceState>
  /** Every unresolved issue; `items` holds the ones worth reading. */
  unresolvedTotal: number
}

/** Triage reads unresolved issues only: resolving or archiving one takes it out of the inbox. */
export function useConsoleItems(): ConsoleItemsResult {
  const reviews = useQuery({ ...whiskersReviewsQuery(), retry: false })
  const logs = useQuery({ ...whiskersLogPatternsQuery(), retry: false })
  const alerts = useQuery({ ...alertRulesQuery(), retry: false })
  const decisions = useQuery({ ...triageQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const viewer = useQuery({ ...viewerQuery(), retry: false })
  const viewerId = viewer.data?.id
  const ownedIds = useMemo(
    () => ownedIssueIds(decisions.data ?? [], viewerId),
    [decisions.data, viewerId],
  )
  const { rows, total, source } = useInboxIssues(ownedIds)
  const sources = useSources({
    issues: source,
    reviews,
    logs,
    alerts,
    decisions,
    projects,
    viewer,
  })

  const items = useMemo(() => {
    const projectById = new Map((projects.data ?? []).map((project) => [project.id, project]))
    return [
      ...rows.map((issue) => issueToConsoleItem(issue, projectById.get(issue.projectId))),
      ...latestReviewPerOpenPullRequest(reviews.data ?? []).map(reviewToConsoleItem),
      ...(logs.data ?? []).map((pattern) =>
        logPatternToConsoleItem(pattern, projectById.get(pattern.projectId)),
      ),
      ...(alerts.data ?? []).filter((rule) => rule.state === 'firing').map(alertToConsoleItem),
    ].sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0))
  }, [rows, reviews.data, logs.data, projects.data, alerts.data])

  return { items, sources, unresolvedTotal: total }
}
