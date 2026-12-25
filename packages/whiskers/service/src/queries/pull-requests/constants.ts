import type { SeverityCounts } from '@code-whiskers/whiskers-domain'
import type { FindingCounts } from './types'

export const NONE_OPEN: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 }
export const NO_FINDINGS: FindingCounts = { open: NONE_OPEN, raised: 0 }
