import { createFileRoute } from '@tanstack/react-router'
import { RulesPage } from '@/components/console'

export const Route = createFileRoute('/console/alerts/')({
  component: RulesPage,
})
