import { alertFiring } from '@code-whiskers/studio-domain'
import { type SQL, sql } from 'drizzle-orm'
import type { Transaction } from '../mutations'
import { asNames, type Rename } from '../shared'

const GITHUB = 'https://github.com/'

/** An alert about a review names no project, but opens its pull request on GitHub. */
export const isAboutPullOf = (repository: string): SQL =>
  sql`starts_with(lower(${alertFiring.url}), ${`${GITHUB}${repository}/pull/`.toLowerCase()})`

/** Where the alerts of these repositories lead goes along with their names. Their words stay as sent. */
export async function moveAlerts(tx: Transaction, renames: Rename[]): Promise<void> {
  await tx.execute(sql`
    UPDATE ${alertFiring}
    SET url = ${GITHUB} || names.now || substr(url, length(${GITHUB} || names.before) + 1)
    FROM ${asNames(renames)}
    WHERE substring(lower(url) from ${`^${GITHUB}([^/]+/[^/]+)/pull/`}) = lower(names.before)
  `)
}
