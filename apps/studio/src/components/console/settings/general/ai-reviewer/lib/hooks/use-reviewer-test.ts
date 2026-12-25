import { useMutation } from '@tanstack/react-query'
import { useConsoleStore } from '@/components/console/use-console-store'
import { testInstanceReviewer } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import type { ReviewerTest } from '../types'

/** A tiny review on demand. It spends a few tokens, so nothing runs it by itself. */
export function useReviewerTest(): ReviewerTest {
  const mutation = useMutation({
    mutationFn: testInstanceReviewer,
    onError: (error) =>
      useConsoleStore.getState().flashFailure(`Not tested: ${failureReason(error)}`),
  })

  return {
    result: mutation.data ?? null,
    isRunning: mutation.isPending,
    run: () => mutation.mutate(),
  }
}
