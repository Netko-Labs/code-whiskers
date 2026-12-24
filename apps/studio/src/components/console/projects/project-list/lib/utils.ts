import { countOf } from '@/components/shared/stats'
import type { ProjectScope, WhiskersProject } from '@/integrations/whiskers'
import { formatAge } from '@/shared/format-date'
import { isOnlyTested, isReceiving, isShut, lastSignalAt } from '../../../shared/ring-state'
import type { ProjectSignal } from './types'

/** Most recently heard from first; projects that never sent anything sink, newest first. */
export function sortProjects(projects: WhiskersProject[]): WhiskersProject[] {
  const heardAt = (project: WhiskersProject) => lastSignalAt(project)?.getTime() ?? 0
  return [...projects].sort(
    (a, b) => heardAt(b) - heardAt(a) || b.createdAt.getTime() - a.createdAt.getTime(),
  )
}

export const inScopeOf = (projects: WhiskersProject[], ids: ProjectScope): WhiskersProject[] =>
  ids ? projects.filter((project) => ids.includes(project.id)) : projects

export function filterProjects(projects: WhiskersProject[], query: string): WhiskersProject[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return projects
  return projects.filter((project) =>
    [project.name, project.repository ?? '', project.id].some((value) =>
      value.toLowerCase().includes(needle),
    ),
  )
}

export const signalsOf = (project: WhiskersProject): ProjectSignal[] => [
  { label: 'error', at: project.lastEventAt },
  { label: 'log', at: project.lastLogAt },
  { label: 'trace', at: project.lastSpanAt },
]

/** The ring in words. */
export function stateWords(project: WhiskersProject, now = new Date()): string {
  if (isShut(project)) return 'Every key disabled'
  const last = lastSignalAt(project)
  if (!last) return isOnlyTested(project) ? 'Only the test event' : 'Nothing received yet'
  return isReceiving(last, now) ? 'Receiving' : `Quiet for ${formatAge(last, now)}`
}

/** A worker that does not count open issues leaves them out rather than at zero. */
export function openIssueWords({ openIssues }: WhiskersProject): string {
  if (openIssues === undefined) return ''
  return openIssues === 0 ? 'no open issues' : countOf(openIssues, 'open issue')
}
