import { createFileRoute, redirect } from '@tanstack/react-router'

/** Members moved under Settings; old links land on the page there. */
export const Route = createFileRoute('/console/members')({
  beforeLoad: () => {
    throw redirect({ to: '/console/settings/members' })
  },
})
