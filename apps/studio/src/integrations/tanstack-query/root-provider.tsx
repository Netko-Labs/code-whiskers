import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { recheckOnRefusal } from '@/integrations/auth'
import { reportQueryError } from '@/integrations/observability'
import { keepFailures, QUERY_STALE_TIME_MS, type QueryProviderProps } from './lib'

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
    // Without a network the library would hold every request back and say nothing: a page that never
    // loads, a Save that never ends. Asked all the same, it fails like any server that is away.
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
        networkMode: 'always',
        refetchOnReconnect: true,
      },
      mutations: { networkMode: 'always' },
    },
  })
  keepFailures(queryClient.getQueryCache())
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
