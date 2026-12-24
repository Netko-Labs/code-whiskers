import { createFileRoute, redirect } from '@tanstack/react-router'

/** Alert rules became Alerts; old links land on the new page. */
export const Route = createFileRoute('/console/alert-rules')({
  beforeLoad: () => {
    throw redirect({ to: '/console/alerts' })
  },
})
