import { createFileRoute } from '@tanstack/react-router'
import { IssueListPage, parseIssueSearch } from '@/components/console'

function RegressionsRoute() {
  return <IssueListPage kind="regressions" search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/regressions')({
  validateSearch: parseIssueSearch,
  component: RegressionsRoute,
})
