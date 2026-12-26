import { issueTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { desc, eq, inArray } from 'drizzle-orm'
import { KNOWN_ISSUE_LIMIT } from './constants'
import type { KnownIssue, LogGroup } from './types'
import { tellingOf, tellingsOfIssue } from './utils'

/** A resolved issue answers for the lines before it was closed, or until its next release ships. */
function isAnsweredBy(issue: KnownIssue, lastSeen: Date): boolean {
  if (issue.status !== 'resolved' || issue.resolvedInRelease) return true
  return issue.resolvedAt !== null && issue.resolvedAt >= lastSeen
}

async function knownIssues(projectIds: string[]): Promise<Map<string, KnownIssue[]>> {
  const issues = await db
    .select({
      id: issueTable.id,
      projectId: issueTable.projectId,
      title: issueTable.title,
      status: issueTable.status,
      resolvedAt: issueTable.resolvedAt,
      resolvedInRelease: issueTable.resolvedInRelease,
    })
    .from(issueTable)
    .where(inArray(issueTable.projectId, projectIds))
    .orderBy(desc(eq(issueTable.status, 'unresolved')), desc(issueTable.lastSeen))
    .limit(KNOWN_ISSUE_LIMIT)
  const byTelling = new Map<string, KnownIssue[]>()
  for (const issue of issues) {
    for (const telling of new Set(tellingsOfIssue(Bun.stripANSI(issue.title)))) {
      const key = `${issue.projectId}\u0000${telling}`
      byTelling.set(key, [...(byTelling.get(key) ?? []), issue])
    }
  }
  return byTelling
}

/** The issue its newest line repeats, if every other line repeats one as well. */
function issueToldBy(
  { projectId, messages, lastSeen }: LogGroup,
  known: Map<string, KnownIssue[]>,
): KnownIssue | undefined {
  let newest: KnownIssue | undefined
  for (const message of messages) {
    const issue = known
      .get(`${projectId}\u0000${tellingOf(message)}`)
      ?.find((candidate) => isAnsweredBy(candidate, lastSeen))
    if (!issue) return undefined
    newest ??= issue
  }
  return newest
}

/**
 * The issue each group of lines only repeats, because a handler logged the error it also reported.
 * A group with one line that no issue tells keeps standing for itself.
 */
export async function issuesToldBy(groups: LogGroup[]): Promise<Map<LogGroup, string>> {
  const told = new Map<LogGroup, string>()
  if (groups.length === 0) return told
  const known = await knownIssues([...new Set(groups.map((group) => group.projectId))])
  for (const group of groups) {
    const issue = issueToldBy(group, known)
    if (issue) told.set(group, issue.id)
  }
  return told
}
