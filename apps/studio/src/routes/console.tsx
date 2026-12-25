import { createFileRoute, Outlet, redirect, retainSearchParams } from '@tanstack/react-router'
import { ConsoleAccess } from '@/components/auth/console-access'
import { returnTo } from '@/components/auth/shared/return-path'
import { ConsoleShell, PageNotFound, titleFor } from '@/components/console'
import { useViewer } from '@/components/console/shared/console-data'
import { parseConsoleScope } from '@/components/console/shared/console-routing'
import { AppFailed } from '@/components/core/root'
import { readViewerSeed } from '@/integrations/auth'
import { useRealtimeInvalidation } from '@/integrations/realtime'

/** Mounted for members only: the shell's queries and the socket never run for anyone else. */
function MemberConsole() {
  useRealtimeInvalidation(useViewer()?.id)

  return (
    <ConsoleShell>
      <Outlet />
    </ConsoleShell>
  )
}

function ConsoleLayout() {
  const { seed } = Route.useRouteContext()

  return (
    <ConsoleAccess seed={seed}>
      <MemberConsole />
    </ConsoleAccess>
  )
}

export const Route = createFileRoute('/console')({
  validateSearch: parseConsoleScope,
  search: { middlewares: [retainSearchParams(['org', 'scope'])] },
  beforeLoad: async ({ location }) => {
    const seed = await readViewerSeed()
    if (seed.status === 'signed-out') {
      throw redirect({ to: '/sign-in', search: returnTo(location.href) })
    }
    return { seed }
  },
  component: ConsoleLayout,
  errorComponent: AppFailed,
  notFoundComponent: PageNotFound,
  // A page that names itself wins; the rest are named by where they are. Stays last: the router
  // infers a route's types in property order, and `matches` reads what comes before it.
  head: ({ matches }) => ({ meta: [{ title: titleFor(matches.at(-1)?.pathname ?? '') }] }),
})
