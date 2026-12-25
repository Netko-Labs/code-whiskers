import type { z } from 'zod'
import type {
  ISSUE_BADGES,
  ISSUE_PERIODS,
  ISSUE_SORTS,
  ISSUE_STATUS_FILTERS,
  whiskersEnvironmentsSchema,
  whiskersIssueDetailSchema,
  whiskersIssuePageSchema,
  whiskersIssueSchema,
} from '../schemas'
import type { ProjectScope } from './projects'

export type WhiskersIssue = z.infer<typeof whiskersIssueSchema>
export type WhiskersIssuePage = z.infer<typeof whiskersIssuePageSchema>
export type WhiskersIssueDetail = z.infer<typeof whiskersIssueDetailSchema>
export type WhiskersProjectEnvironments = NonNullable<
  z.infer<typeof whiskersEnvironmentsSchema>['projects']
>[number]
export type IssueStatusFilter = (typeof ISSUE_STATUS_FILTERS)[number]
export type IssueBadge = (typeof ISSUE_BADGES)[number]
export type IssueMarks = Pick<WhiskersIssue, 'badges'> &
  Partial<Pick<WhiskersIssue, 'regressedAt' | 'unarchivedAt'>>
export type IssueSort = (typeof ISSUE_SORTS)[number]
export type IssuePeriod = (typeof ISSUE_PERIODS)[number]

/** `ids` narrows to known issues (studio's assignee filter), any number; an empty list reads none. */
export type IssueListParams = {
  projectIds?: ProjectScope
  status: IssueStatusFilter
  environment?: string
  release?: string
  q?: string
  sort: IssueSort
  ids?: string[]
  /** Only what waits for a person: open and new, back or spiking. */
  isWaiting?: boolean
  isRegressed?: boolean
  /** Only those an archive that ran out brought back. */
  isReturned?: boolean
  limit?: number
}
