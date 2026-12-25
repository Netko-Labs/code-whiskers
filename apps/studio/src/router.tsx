import { createRouter } from '@tanstack/react-router'
import { PageFailed } from '@/components/console'
import { PAGE_SCROLLER } from '@/components/shared/page'
import { reportQueryError } from '@/integrations/observability'
import { getContext } from '@/integrations/tanstack-query'

// Import the generated route tree
import { routeTree } from './routeTree.gen'

// Create a new router instance
export const getRouter = () => {
  const { queryClient } = getContext()

  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    // Without this the router carries the place in one page over to the next. A change that must not
    // move the reader, such as picking a row, navigates with `resetScroll: false`.
    scrollToTopSelectors: [`[data-scroll-restoration-id="${PAGE_SCROLLER}"]`],
    defaultPreloadStaleTime: 0,
    // Search-only changes (filters, selection) must not blink the page; only path changes animate.
    defaultViewTransition: { types: ({ pathChanged }) => (pathChanged ? ['route'] : false) },
    // Loader and render errors land in route boundaries; a server response is the server's to report.
    defaultOnCatch: reportQueryError,
    // Every page of the console, each inside the shell; what is not a page of it names its own.
    defaultErrorComponent: PageFailed,
    context: {
      queryClient,
    },
  })

  return router
}
