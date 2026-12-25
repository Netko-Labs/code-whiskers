import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { triageQuery, viewerQuery } from '@/integrations/studio-api'
import {
  whiskersIssuesQuery,
  whiskersLogPatternsQuery,
  whiskersOpenPullRequestsQuery,
  whiskersProjectsQuery,
  whiskersPullRequestsQuery,
} from '@/integrations/whiskers'
import type { ConsoleScope } from '../../console-scope'
import type { DoneItemsResult } from '../types'
import {
  answerInScope,
  answerOf,
  consoleItemsOf,
  doneRecords,
  issueIdsOf,
  issuesById,
  issuesOf,
  matchRecords,
  mergePulls,
} from '../utils'
import { DONE_READ } from '../values'
import { useSources } from './use-sources'

/**
 * What was put away in the last week, whether or not anybody still waits for it. Studio keeps the
 * decision and no title, so each is read again from where it lives. Nothing is asked until `isOn`.
 */
export function useDoneItems(scope: ConsoleScope, isOn: boolean, now: Date): DoneItemsResult {
  const decisions = useQuery({ ...triageQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const viewer = useQuery({ ...viewerQuery(), retry: false })
  const records = useMemo(
    () => (isOn ? doneRecords(decisions.data ?? [], now) : []),
    [decisions.data, isOn, now],
  )
  const ids = useMemo(() => issueIdsOf(records), [records])
  const issues = useInfiniteQuery({
    ...whiskersIssuesQuery(issuesById(ids)),
    enabled: isOn,
    retry: false,
  })
  const open = useQuery({ ...whiskersOpenPullRequestsQuery(), enabled: isOn, retry: false })
  const recent = useInfiniteQuery({
    ...whiskersPullRequestsQuery({ state: 'all' }),
    enabled: isOn,
    retry: false,
  })
  const logs = useQuery({
    ...whiskersLogPatternsQuery(scope.projectIds),
    enabled: isOn,
    retry: false,
  })
  const sources = useSources({
    issues: answerOf(issues),
    reviews: open.data ? answerOf(recent, open.data.isCut) : open,
    logs: answerInScope(answerOf(logs), scope, projects),
    decisions: answerOf(decisions, records.length >= DONE_READ),
    projects,
    viewer,
  })

  return useMemo(() => {
    const items = consoleItemsOf({
      waiting: [],
      held: issuesOf(issues.data),
      pulls: mergePulls(
        open.data?.pulls ?? [],
        (recent.data?.pages ?? []).flatMap((page) => page.pullRequests),
      ),
      patterns: logs.data ?? [],
      rules: [],
      projects: projects.data ?? [],
    })
    return { ...matchRecords(items, records, scope, sources), sources }
  }, [issues.data, open.data, recent.data, logs.data, projects.data, records, scope, sources])
}
