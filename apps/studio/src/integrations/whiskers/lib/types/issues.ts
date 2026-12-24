import type { z } from 'zod'
import type {
  ISSUE_BADGES,
  ISSUE_PERIODS,
  ISSUE_SORTS,
  ISSUE_STATUS_FILTERS,
  ISSUE_STATUSES,
  whiskersEventDetailSchema,
  whiskersIssueDetailSchema,
  whiskersIssueEventListSchema,
  whiskersIssueEventSummarySchema,
  whiskersIssuePageSchema,
  whiskersIssueSchema,
} from '../schemas'
import type { ProjectScope } from './projects'

export type WhiskersIssue = z.infer<typeof whiskersIssueSchema>
export type WhiskersIssuePage = z.infer<typeof whiskersIssuePageSchema>
export type WhiskersIssueDetail = z.infer<typeof whiskersIssueDetailSchema>
export type WhiskersIssueEventSummary = z.infer<typeof whiskersIssueEventSummarySchema>
export type WhiskersIssueEventList = z.infer<typeof whiskersIssueEventListSchema>
export type IssueStatus = (typeof ISSUE_STATUSES)[number]
export type IssueStatusFilter = (typeof ISSUE_STATUS_FILTERS)[number]
export type IssueBadge = (typeof ISSUE_BADGES)[number]
export type IssueSort = (typeof ISSUE_SORTS)[number]
export type IssuePeriod = (typeof ISSUE_PERIODS)[number]

/** `ids` narrows to known issues (studio's assignee filter); an empty list reads none. */
export type IssueListParams = {
  projectIds?: ProjectScope
  status: IssueStatusFilter
  environment?: string
  release?: string
  q?: string
  sort: IssueSort
  ids?: string[]
  isRegressed?: boolean
  limit?: number
}

export type WhiskersEventDetail = z.infer<typeof whiskersEventDetailSchema>
