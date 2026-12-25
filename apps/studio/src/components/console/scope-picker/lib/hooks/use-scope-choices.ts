import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { repositoriesQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import {
  countSources,
  cutNote,
  inboxItems,
  unansweredOf,
  useConsoleItems,
  useTriageRecords,
} from '../../../shared/console-data'
import {
  isInScope,
  projectScopeValue,
  resolveScope,
  useConsoleScope,
  useOrganizationScope,
} from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { ScopeChoices } from '../types'
import { currentChoice, everythingIn, projectChoices, repositoryChoices, stateOf } from '../utils'

/** Repositories from the GitHub sync plus any an item names; projects only when unlinked. */
export function useScopeChoices(): ScopeChoices {
  const navigate = useNavigate()
  const retry = useRetryFailed()
  const scope = useConsoleScope()
  const wide = useOrganizationScope()
  const { items, now, sources, beyond } = useConsoleItems(wide)
  const records = useTriageRecords()
  const synced = useQuery({ ...repositoriesQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const state = stateOf([synced, projects])

  return useMemo(() => {
    const reads = countSources({ isScoped: true })
    const { missing, waiting } = unansweredOf(sources, reads)
    const isTotal = missing.length + waiting.length === 0
    const isCut = cutNote(sources, reads) !== null
    const open = inboxItems(items, records, wide, now)
    const known = projects.data ?? []
    const countIn = (value: string) => {
      const choice = resolveScope(value, known)
      return {
        count: isTotal ? open.filter((item) => isInScope(choice, item)).length : null,
        isFloor: isCut || beyond.count !== 0,
      }
    }

    const slugs = [
      ...(synced.data ?? []).map(slugOf),
      ...items.flatMap(({ repository }) => repository ?? []),
    ].filter((repository) => isInScope(wide, { repository }))
    const repositories = repositoryChoices(slugs, countIn)
    // Without a repository there is nobody to say which organization a project belongs to.
    const unlinked = wide.organization
      ? []
      : projectChoices(
          known.filter((project) => !project.repository),
          (id) => countIn(projectScopeValue(id)),
        )

    const all = everythingIn(wide, {
      count: isTotal ? open.length + (beyond.count ?? 0) : null,
      isFloor: isCut,
    })
    return {
      repositories,
      projects: unlinked,
      all,
      current: currentChoice(scope, [...repositories, ...unlinked], all),
      state,
      retry,
      pick: (value) =>
        navigate({ to: '.', search: (prev) => ({ ...prev, scope: value ?? undefined }) }),
    }
  }, [
    items,
    now,
    sources,
    beyond,
    records,
    synced.data,
    projects.data,
    wide,
    scope,
    state,
    retry,
    navigate,
  ])
}
