import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { repositoriesQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import {
  countSources,
  inboxItems,
  unansweredOf,
  useConsoleItems,
  useTriageRecords,
} from '../../../shared/console-data'
import {
  isInScope,
  projectScopeValue,
  repositoryName,
  resolveScope,
  useConsoleScope,
} from '../../../shared/console-scope'
import { useConsoleStore } from '../../../use-console-store'
import type { ScopeChoice, ScopeChoices } from '../types'

/** Repositories from the GitHub sync plus any a review names; projects only when unlinked. */
export function useScopeChoices(): ScopeChoices {
  const navigate = useNavigate()
  const scope = useConsoleScope()
  const orgLogin = useConsoleStore((s) => s.orgLogin)
  const { items, sources } = useConsoleItems()
  const records = useTriageRecords()
  const { data: synced } = useQuery({ ...repositoriesQuery(), retry: false })
  const { data: projects } = useQuery({ ...whiskersProjectsQuery(), retry: false })

  return useMemo(() => {
    const { missing, waiting } = unansweredOf(sources, countSources({ isScoped: true }))
    const isTotal = missing.length + waiting.length === 0
    const open = inboxItems(items, records, orgLogin)
    const countIn = (value: string | null) => {
      if (!isTotal) return null
      const choice = resolveScope(value, projects ?? [])
      return open.filter((item) => isInScope(choice, item)).length
    }
    const inOrg = (slug: string) =>
      !orgLogin || slug.toLowerCase().startsWith(`${orgLogin.toLowerCase()}/`)

    const slugs = new Map<string, string>()
    for (const repo of synced ?? [])
      slugs.set(`${repo.owner}/${repo.name}`.toLowerCase(), `${repo.owner}/${repo.name}`)
    for (const item of items)
      if (item.repository) slugs.set(item.repository.toLowerCase(), item.repository)

    const repositories: ScopeChoice[] = [...slugs.values()]
      .filter(inOrg)
      .map((slug) => ({
        value: slug,
        kind: 'repository' as const,
        label: repositoryName(slug),
        detail: slug,
        count: countIn(slug),
      }))
      .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.label.localeCompare(b.label))

    const unlinked: ScopeChoice[] = (projects ?? [])
      .filter((project) => !project.repository)
      .map((project) => ({
        value: projectScopeValue(project.id),
        kind: 'project' as const,
        label: project.name,
        detail: `project ${project.id} · no repository`,
        count: countIn(projectScopeValue(project.id)),
      }))

    const all: ScopeChoice = {
      value: null,
      kind: 'all',
      label: 'All repositories',
      detail: 'Everything this instance sees',
      count: countIn(null),
    }
    const current =
      [...repositories, ...unlinked].find(
        (choice) => choice.value?.toLowerCase() === scope.value?.toLowerCase(),
      ) ?? (scope.value ? { ...all, value: scope.value, label: scope.label } : all)

    return {
      repositories,
      projects: unlinked,
      all,
      current,
      pick: (value) =>
        navigate({ to: '.', search: (prev) => ({ ...prev, scope: value ?? undefined }) }),
    }
  }, [items, sources, records, synced, projects, orgLogin, scope, navigate])
}
