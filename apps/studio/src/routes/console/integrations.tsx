import { createFileRoute } from '@tanstack/react-router'
import { IntegrationsPage } from '@/components/console'

export const Route = createFileRoute('/console/integrations')({
  component: IntegrationsPage,
})
