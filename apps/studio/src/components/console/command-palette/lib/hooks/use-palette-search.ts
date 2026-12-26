import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  whiskersIssuesQuery,
  whiskersProjectsQuery,
  whiskersPullRequestsQuery,
} from '@/integrations/whiskers'
import { useDebouncedValue } from '@/shared/debounced-text'
import { isUuid } from '@/shared/uuid'
import { ISSUE_RESULTS, MIN_SEARCH, PULL_REQUEST_RESULTS, SEARCH_DEBOUNCE_MS } from '../constants'
import type { PaletteSearch } from '../types'
import {
  issueCommand,
  issueIdCommand,
  needleOf,
  projectCommands,
  pullRequestCommand,
} from '../utils'

/** What the server knows by these words; a pasted issue id opens before it has answered. */
export function usePaletteSearch(query: string): PaletteSearch {
  const typed = needleOf(query)
  const asked = useDebouncedValue(typed, SEARCH_DEBOUNCE_MS)
  const enabled = asked.length >= MIN_SEARCH
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const issues = useInfiniteQuery({
    ...whiskersIssuesQuery({ status: 'all', sort: 'last_seen', q: asked, limit: ISSUE_RESULTS }),
    enabled,
    retry: false,
  })
  const pulls = useInfiniteQuery({
    ...whiskersPullRequestsQuery({ state: 'all', q: asked }),
    enabled,
    retry: false,
  })

  // The rows of the last words stay until the next ones land, and answer only for themselves.
  const foundBy = (search: typeof issues | typeof pulls) => (search.isPlaceholderData ? '' : asked)
  const issuesFoundBy = foundBy(issues)
  const pullsFoundBy = foundBy(pulls)
  // A pasted id can be that of an event, which the server knows and the page of an issue does not.
  const isIdLookedUp = issues.isSuccess && issuesFoundBy === typed

  const commands = useMemo(() => {
    const names = new Map(projects.data?.map((project) => [project.id, project.name]))
    const foundIssues = enabled ? (issues.data?.pages[0]?.issues ?? []) : []
    const foundPulls = enabled ? (pulls.data?.pages[0]?.pullRequests ?? []) : []
    return [
      ...(isUuid(typed) && !isIdLookedUp ? [issueIdCommand(typed)] : []),
      ...foundIssues.map((issue) => issueCommand(issue, names.get(issue.projectId), issuesFoundBy)),
      ...foundPulls
        .slice(0, PULL_REQUEST_RESULTS)
        .map((pull) => pullRequestCommand(pull, pullsFoundBy)),
      ...projectCommands(projects.data ?? []),
    ]
  }, [
    enabled,
    typed,
    isIdLookedUp,
    issues.data,
    issuesFoundBy,
    pulls.data,
    pullsFoundBy,
    projects.data,
  ])

  const isAsked = typed.length >= MIN_SEARCH
  const isBehind = typed !== asked || issuesFoundBy !== asked || pullsFoundBy !== asked
  const failed = [
    enabled && issues.isError && 'issues',
    enabled && pulls.isError && 'pull requests',
    !projects.data && projects.isError && 'projects',
  ].filter((name) => name !== false)

  return {
    commands,
    isSearching: isAsked && (isBehind || issues.isPending || pulls.isPending),
    failed: isAsked ? failed : [],
  }
}
