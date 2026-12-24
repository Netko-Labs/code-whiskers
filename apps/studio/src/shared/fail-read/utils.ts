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

/** The same for whatever a page asks for that `isDown` names; without it, for all of it. */
export function failReads(
  queryClient: QueryClient,
  isDown: (queryKey: QueryKey) => boolean = () => true,
): void {
  queryClient.setDefaultOptions({ queries: { retryOnMount: false } })
  queryClient.getQueryCache().subscribe(({ type, query }) => {
    if (type === 'added' && isDown(query.queryKey)) {
      query.setState({ status: 'error', error: new Error('no answer') })
    }
  })
}
