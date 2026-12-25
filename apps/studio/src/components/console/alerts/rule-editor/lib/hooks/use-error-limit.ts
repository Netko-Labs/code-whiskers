import { useQuery } from '@tanstack/react-query'
import { instanceReviewerQuery } from '@/integrations/studio-api'

/** Errors a minute that Whiskers takes from one project, or undefined while it has not said. */
export function useErrorLimit(): number | undefined {
  const { data } = useQuery({ ...instanceReviewerQuery(), retry: false })
  return data?.limits?.ingestErrorsPerMinute?.value
}
