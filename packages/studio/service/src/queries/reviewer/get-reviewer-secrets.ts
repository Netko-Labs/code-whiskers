import { createLogger } from '@code-whiskers/logger'
import { getLimits } from '../limits'
import { REVIEWER_SETTINGS_KEY } from './constants'
import type { ReviewerSecrets } from './types'
import { credentialNameOf, openCredential, readReviewerRows, settingsFrom } from './utils'

const logger = createLogger('studio-reviewer')

/**
 * All the worker is set to, in the one answer it already fetches. Keys are decrypted for it alone;
 * one that no longer decrypts (ENCRYPTION_KEY changed) is skipped.
 */
export const getReviewerSecrets = async (): Promise<ReviewerSecrets> => {
  const [rows, { limits }] = await Promise.all([readReviewerRows(), getLimits()])
  const credentials: ReviewerSecrets['credentials'] = {}
  for (const row of rows) {
    const name = credentialNameOf(row.key)
    if (!name) continue
    const secret = openCredential(row.value)
    if (secret === null) {
      logger.warn({ name }, 'stored reviewer credential does not decrypt; save it again')
    } else {
      credentials[name] = secret
    }
  }
  const settingsRow = rows.find((row) => row.key === REVIEWER_SETTINGS_KEY)
  return { settings: settingsFrom(settingsRow?.value), credentials, limits }
}
