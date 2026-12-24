import { createFileRoute, redirect } from '@tanstack/react-router'

/** API keys moved under Settings; old links land on the page there. */
export const Route = createFileRoute('/console/api-keys')({
  beforeLoad: () => {
    throw redirect({ to: '/console/settings/api-keys' })
  },
})
