import { createFileRoute } from '@tanstack/react-router'
import { parseRuleEditorSearch, RuleEditorPage } from '@/components/console'

function NewRuleRoute() {
  return <RuleEditorPage start={Route.useSearch()} />
}

export const Route = createFileRoute('/console/alerts/new')({
  validateSearch: parseRuleEditorSearch,
  component: NewRuleRoute,
})
