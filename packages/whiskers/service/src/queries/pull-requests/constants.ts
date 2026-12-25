import { pullRequestTable, type SeverityCounts } from '@code-whiskers/whiskers-domain'
import { getTableColumns } from 'drizzle-orm'
import type { FindingCounts } from './types'

// Between the worker and itself: when to look whether GitHub still counts the verdict.
const { stackDueAt: _stackDueAt, ...shown } = getTableColumns(pullRequestTable)
export const SHOWN_COLUMNS = shown

export const NONE_OPEN: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 }
export const NO_FINDINGS: FindingCounts = { open: NONE_OPEN, raised: 0 }
