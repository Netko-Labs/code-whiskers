import { createFileRoute } from '@tanstack/react-router'
import { DestinationsPage } from '@/components/console'

export const Route = createFileRoute('/console/alerts/destinations')({
  component: DestinationsPage,
})
