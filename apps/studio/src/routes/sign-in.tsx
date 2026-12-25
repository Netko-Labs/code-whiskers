import { createFileRoute, redirect } from '@tanstack/react-router'
import { CONSOLE_PATH, parseSignInSearch } from '@/components/auth/shared/return-path'
import { SignInPage } from '@/components/auth/sign-in'
import { AppFailed } from '@/components/core/root'
import { readViewerSeed } from '@/integrations/auth'

function SignInRoute() {
  return <SignInPage search={Route.useSearch()} />
}

export const Route = createFileRoute('/sign-in')({
  head: () => ({ meta: [{ title: 'Sign in · CodeWhiskers' }] }),
  validateSearch: parseSignInSearch,
  beforeLoad: async ({ search }) => {
    const seed = await readViewerSeed()
    if (seed.status === 'signed-in') throw redirect({ href: search.redirect ?? CONSOLE_PATH })
  },
  component: SignInRoute,
  errorComponent: AppFailed,
})
