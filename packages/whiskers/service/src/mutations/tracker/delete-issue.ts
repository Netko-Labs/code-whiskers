import { type IssueDeleteBody, issueTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq } from 'drizzle-orm'
import { announce } from '../../realtime'
import { DELETED_FINGERPRINT, EMPTIED } from './constants'

const underWay = new Map<string, Promise<boolean>>()

/**
 * An event waits for the row that has its fingerprint, and a large issue takes seconds to go. So the
 * row gives up its fingerprint and its words first, in a write of their own: from then on the same
 * error opens a new issue, and no list or alert says this one's title. Its events go with it (FK
 * cascade).
 */
async function removeIssue({ projectId, issueId }: IssueDeleteBody): Promise<boolean> {
  const isIt = and(eq(issueTable.projectId, projectId), eq(issueTable.id, issueId))
  await db
    .update(issueTable)
    .set({ ...EMPTIED, fingerprint: DELETED_FINGERPRINT })
    .where(isIt)
  // A transaction has its connection to itself; any other statement gets the next ones in line.
  const removed = await db.transaction((tx) =>
    tx.delete(issueTable).where(isIt).returning({ id: issueTable.id }),
  )
  if (removed.length === 0) return false
  // A log pattern that only repeated the issue stands for itself again.
  for (const topic of ['issues', 'logs'] as const) announce(topic)
  return true
}

/**
 * False when there is none: asked again after an answer got lost, that is the answer. Asked while it
 * goes, whoever asks waits for the same deletion, and not with a connection of their own.
 */
export const deleteIssue = (issue: IssueDeleteBody): Promise<boolean> => {
  const key = `${issue.projectId}:${issue.issueId}`
  const removal = underWay.get(key) ?? removeIssue(issue).finally(() => underWay.delete(key))
  underWay.set(key, removal)
  return removal
}
