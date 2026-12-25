import { useState } from 'react'
import { isNotFound } from '@/integrations/observability'
import type { ReadFailure } from '../types'
import { hasFailed } from '../utils'

/**
 * Whether what was asked for is not there. A read without data forgets its error while it is asked
 * again, as after every GitHub sync: the refusal stands until that same read hears something else.
 */
export function useIsGone(read: ReadFailure): boolean {
  const [refusedAt, setRefusedAt] = useState<number | null>(null)
  const isRefused = isNotFound(read.error)
  if (isRefused && refusedAt !== read.errorUpdatedAt) setRefusedAt(read.errorUpdatedAt)
  if (isRefused || refusedAt === null || read.error) return isRefused
  return refusedAt === read.errorUpdatedAt && hasFailed(read)
}
