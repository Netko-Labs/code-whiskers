import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertPreviewQuery } from '@/integrations/alerts-api'
import { isRefusal } from '@/integrations/observability'
import { useDebouncedValue } from '@/shared/debounced-text'
import { failureReason } from '@/shared/failure-reason'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { PreviewState, RuleDraft } from '../types'
import { previewInputOf } from '../utils'
import { PREVIEW_DEBOUNCE_MS } from '../values'

/** Last week with this rule in place, recounted when the condition holds still. */
export function useRulePreview(draft: RuleDraft): PreviewState {
  const input = useMemo(() => previewInputOf(draft), [draft])
  const settled = useDebouncedValue(input, PREVIEW_DEBOUNCE_MS)
  const preview = useQuery({
    ...alertPreviewQuery(settled),
    placeholderData: keepPreviousData,
    retry: false,
  })
  const retry = useRetryFailed()

  if (!input || !settled) return { status: 'idle' }
  if (isRefusal(preview.error)) {
    return { status: 'refused', reason: failureReason(preview.error) }
  }
  if (preview.isError) return { status: 'unavailable', retry }
  if (!preview.data) return { status: 'loading' }
  return {
    status: 'ready',
    preview: preview.data,
    isRecounting: preview.isPlaceholderData || preview.isRefetching,
  }
}
