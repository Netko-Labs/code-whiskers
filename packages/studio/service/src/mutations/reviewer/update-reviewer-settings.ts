import type { ReviewerSettingsUpdate } from '@code-whiskers/studio-domain'
import {
  getReviewerSettings,
  REVIEWER_SETTINGS_KEY,
  type ReviewerSettingsRecord,
  settingsFrom,
} from '../../queries/reviewer'
import { changeSetting } from '../../shared'

export const updateReviewerSettings = async (
  userId: string,
  update: ReviewerSettingsUpdate,
): Promise<ReviewerSettingsRecord> => {
  await changeSetting(userId, REVIEWER_SETTINGS_KEY, (stored) => ({
    ...settingsFrom(stored),
    ...update,
  }))
  return getReviewerSettings()
}
