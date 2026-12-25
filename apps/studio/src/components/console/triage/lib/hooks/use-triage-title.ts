import { useBucketCount } from '../../../console-nav'
import { TRIAGE_TITLES } from '../../../shared/console-data'
import type { TriageBucket } from '../../../shared/console-model'

/** What waits behind the browser's tab, by the number the sidebar has: no tab or search narrows it. */
export function useTriageTitle(bucket: TriageBucket): string {
  const count = useBucketCount(bucket)
  return count ? `${TRIAGE_TITLES[bucket]} (${count})` : TRIAGE_TITLES[bucket]
}
