import type { QueryObserverResult } from '@tanstack/react-query'
import type { LiveDotProps } from '@/components/shared/status'
import type { RangeSearch } from '../../telemetry-time'

export type WindowStatusProps = {
  search: RangeSearch
}

export type LastAnswer = Pick<QueryObserverResult, 'dataUpdatedAt' | 'errorUpdatedAt'>

/** asked: the first question of this visit is still open. */
export type WorkerPulse = 'asked' | 'answering' | 'silent'

export type WindowState = Pick<LiveDotProps, 'isLive' | 'label'>
