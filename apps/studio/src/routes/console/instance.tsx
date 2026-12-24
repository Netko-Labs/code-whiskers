import { createFileRoute, redirect } from '@tanstack/react-router'

/** The instance page became Settings → General; old links land on it. */
export const Route = createFileRoute('/console/instance')({
  beforeLoad: () => {
    throw redirect({ to: '/console/settings/general' })
  },
})
