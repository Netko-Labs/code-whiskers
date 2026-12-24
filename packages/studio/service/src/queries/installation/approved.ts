import { organization, setting } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { type SQL, type SQLWrapper, sql } from 'drizzle-orm'
import { APPROVED_INSTALLATIONS_KEY } from './constants'

const APPROVALS = sql`SELECT 1 FROM ${setting} WHERE ${setting.key} = ${APPROVED_INSTALLATIONS_KEY}`

/** False on an instance from before approvals, until its next GitHub sync writes the list. */
export const hasApprovalList: SQL<boolean> = sql<boolean>`EXISTS (${APPROVALS})`

// The driver writes a value passed as a parameter as a JSON string holding the array; read both.
const APPROVED_IDS = sql`(${setting.value} #>> '{}')::jsonb`

export const isListedInstallation = (installationId: SQLWrapper): SQL<boolean> =>
  sql<boolean>`EXISTS (${APPROVALS} AND ${APPROVED_IDS} @> to_jsonb(${installationId}))`

/**
 * Holds for a connected installation a member let in. Without a list everything connected counts:
 * that is exactly what the list will start with.
 */
export const isApprovedInstallation = (installationId: SQLWrapper): SQL<boolean> =>
  sql<boolean>`(NOT ${hasApprovalList} OR ${isListedInstallation(installationId)})`

/** Whether anyone has connected GitHub yet. Until then there is no member who could approve. */
export const isInstanceClaimed = async (
  executor: Pick<typeof db, 'select'> = db,
): Promise<boolean> => {
  const [any] = await executor
    .select({ installationId: organization.installationId })
    .from(organization)
    .limit(1)
  return !!any
}
