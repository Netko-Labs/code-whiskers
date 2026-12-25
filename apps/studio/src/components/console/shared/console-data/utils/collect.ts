import type { WhiskersLogPattern } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../console-model'
import type { ItemRows } from '../types'
import { alertToConsoleItem } from './alerts'
import { issueToConsoleItem, logPatternToConsoleItem, pullToConsoleItem } from './items'

function echoesByIssue(patterns: WhiskersLogPattern[]): Map<string, WhiskersLogPattern[]> {
  const echoes = new Map<string, WhiskersLogPattern[]>()
  for (const pattern of patterns) {
    if (!pattern.issueId) continue
    echoes.set(pattern.issueId, [...(echoes.get(pattern.issueId) ?? []), pattern])
  }
  return echoes
}

/**
 * One item per thing, the one that moved last first. An issue that waits and is held too is the one
 * that waits; a log pattern that repeats an issue goes along with it.
 */
export function consoleItemsOf(rows: ItemRows): ConsoleItem[] {
  const { waiting, held, pulls, patterns, rules, projects } = rows
  const projectById = new Map(projects.map((project) => [project.id, project]))
  const echoes = echoesByIssue(patterns)
  const waitingIds = new Set(waiting.map(({ id }) => id))
  const issues = [
    ...waiting.map((issue) => issueToConsoleItem(issue, projectById.get(issue.projectId))),
    ...held
      .filter(({ id }) => !waitingIds.has(id))
      .map((issue) => issueToConsoleItem(issue, projectById.get(issue.projectId), false)),
  ].map((item) => ({ ...item, echoes: echoes.get(item.issue?.id ?? '') }))

  return [
    ...issues,
    ...pulls.flatMap((pull) => pullToConsoleItem(pull) ?? []),
    ...patterns.map((pattern) =>
      logPatternToConsoleItem(pattern, projectById.get(pattern.projectId)),
    ),
    ...rules.map(alertToConsoleItem),
  ].sort((a, b) => b.at.getTime() - a.at.getTime())
}
