import { eventTable, issueTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, ilike, inArray, or, type SQL, sql } from 'drizzle-orm'
import { containsPattern, says } from '../shared/sql'

const ID = /^([\da-f]{8})-?([\da-f]{4})-?([\da-f]{4})-?([\da-f]{4})-?([\da-f]{12})$/
/** As much of an issue's id as its page shows. */
const SHORT_ID = /^[\da-f]{8}$/

/**
 * An issue by its own id, or by the id of one of its events: an SDK returns that one, and an app
 * shows it to whoever hit the error.
 */
function idWhere(text: string): SQL | undefined {
  const id = text.toLowerCase()
  if (SHORT_ID.test(id)) return sql`${issueTable.id}::text like ${`${id}%`}`
  const parts = ID.exec(id)?.slice(1)
  if (!parts) return undefined
  const dashed = parts.join('-')
  // From the projects on, because the index of the event ids begins with them.
  const holders = db
    .select({ id: eventTable.issueId })
    .from(projectTable)
    .innerJoin(
      eventTable,
      and(
        eq(eventTable.projectId, projectTable.id),
        inArray(eventTable.eventId, [parts.join(''), dashed]),
      ),
    )
  return or(eq(issueTable.id, dashed), inArray(issueTable.id, holders))
}

/** Both lines of a row in the list, what broke and where, or an id. */
export function searchWhere(text: string): SQL | undefined {
  return or(
    says(issueTable.title, text),
    ilike(issueTable.culprit, containsPattern(text)),
    idWhere(text),
  )
}
