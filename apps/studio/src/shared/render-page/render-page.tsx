import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { RenderPageOptions } from './types'

/**
 * For tests: a page the way the server sends it. No effect runs, so nothing is fetched and the page
 * knows only what `seed` cached, which is enough to test what it says about that.
 */
export async function renderPage(
  page: ReactNode,
  { path = '/', search = '', seed }: RenderPageOptions = {},
): Promise<string> {
  const queryClient = new QueryClient()
  seed?.(queryClient)
  const router = createRouter({
    routeTree: createRootRoute({ component: () => page }),
    history: createMemoryHistory({ initialEntries: [`${path}${search}`] }),
  })
  await router.load()
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}
