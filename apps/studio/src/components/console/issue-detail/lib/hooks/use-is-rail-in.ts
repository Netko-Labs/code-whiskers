import { useQuery } from '@tanstack/react-query'
import { triageActivityQuery } from '@/integrations/studio-api'
import { whiskersSuspectCommitsQuery } from '@/integrations/whiskers'
import { issueTriageRef } from '../../../shared/console-data'
import { useIsRevealed } from '../../../shared/reveal'
import type { IssueRailProps } from '../types'

/** The parts of the rail stand on each other: one that came first would be pushed by the next. */
export function useIsRailIn({ issue, detail, isFailed }: IssueRailProps): boolean {
  const suspects = useQuery({ ...whiskersSuspectCommitsQuery(issue.id), retry: false })
  const activity = useQuery({ ...triageActivityQuery(issueTriageRef(issue)), retry: false })
  return useIsRevealed(suspects.isPending || activity.isPending || (!detail && !isFailed))
}
