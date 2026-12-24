import type { QueryClient, QueryKey } from '@tanstack/react-query'

/** For the `seed` of `renderPage`: a read that failed, which a mount would otherwise start over. */
export function failRead(
  queryClient: QueryClient,
  queryKey: QueryKey,
  error: Error = new Error('no answer'),
): void {
  queryClient.setDefaultOptions({ queries: { retryOnMount: false } })
  queryClient.getQueryCache().build(queryClient, { queryKey }).setState({ status: 'error', error })
}
