import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { recheckOnRefusal } from '@/integrations/auth'
import { reportQueryError } from '@/integrations/observability'
import { QUERY_STALE_TIME_MS, type QueryProviderProps } from './lib'

let clientQueryClient: QueryClient | undefined

function createAppQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        reportQueryError(error)
        recheckOnRefusal(queryClient, error, query.queryKey)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        reportQueryError(error)
        recheckOnRefusal(queryClient, error)
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
      },
    },
  })
  return queryClient
}

function getQueryClient() {
  if (typeof window === 'undefined') {
    return createAppQueryClient()
  }

  if (!clientQueryClient) {
    clientQueryClient = createAppQueryClient()
  }
  return clientQueryClient
}

export function getContext() {
  return { queryClient: getQueryClient() }
}

export function Provider({ children, queryClient }: QueryProviderProps) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
