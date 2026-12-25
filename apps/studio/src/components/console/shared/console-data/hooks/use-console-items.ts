import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { triageQuery, viewerQuery } from '@/integrations/studio-api'
import {
  whiskersLogPatternsQuery,
  whiskersOpenPullRequestsQuery,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import { useMinute } from '@/shared/format-date'
import type { ConsoleScope } from '../../console-scope'
import { refreshEvery } from '../../failed-reads'
import type { ConsoleItemsResult } from '../types'
import {
  answerInScope,
  answerOf,
  consoleItemsOf,
  isPatternsCut,
  isWaitingCut,
  mergePulls,
} from '../utils'
import { CLOCK_REFRESH_MS } from '../values'
import { useHeldIssues } from './use-held-issues'
import { useHeldPulls } from './use-held-pulls'
import { useSources } from './use-sources'
import { useWaitingIssues } from './use-waiting-issues'

/**
 * What waits for a person, what somebody owns and what is snoozed. Issues and log patterns are asked
 * for by scope, so a busy project hides nothing of a quiet one; whoever shows the rest filters it.
 */
export function useConsoleItems(scope: ConsoleScope): ConsoleItemsResult {
  const now = useMinute()
  const reviews = useQuery({ ...whiskersOpenPullRequestsQuery(), retry: false })
  const logs = useQuery({
    ...whiskersLogPatternsQuery(scope.projectIds),
    refetchInterval: refreshEvery(CLOCK_REFRESH_MS),
    retry: false,
  })
  const alerts = useQuery({ ...alertRulesQuery(), retry: false })
  const decisions = useQuery({ ...triageQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const viewer = useQuery({ ...viewerQuery(), retry: false })
  const waiting = useWaitingIssues(scope)
  const held = useHeldIssues(decisions.data, viewer.data?.id, now)
  const heldPulls = useHeldPulls(decisions.data, viewer.data?.id, now, reviews)
  const sources = useSources({
    issues: answerInScope(waiting.source, scope, projects),
    held: held.source,
    reviews: answerOf(reviews, isWaitingCut(reviews.data)),
    heldReviews: heldPulls.source,
    logs: answerInScope(answerOf(logs, isPatternsCut(logs.data ?? [])), scope, projects),
    alerts,
    decisions,
    projects,
    viewer,
  })

  const items = useMemo(
    () =>
      consoleItemsOf({
        waiting: waiting.rows,
        held: held.rows,
        pulls: mergePulls(reviews.data?.pulls ?? [], heldPulls.rows),
        patterns: logs.data ?? [],
        rules: alerts.data ?? [],
        projects: projects.data ?? [],
      }),
    [waiting.rows, held.rows, reviews.data, heldPulls.rows, logs.data, alerts.data, projects.data],
  )
  return { items, now, sources, beyond: waiting.beyond }
}
