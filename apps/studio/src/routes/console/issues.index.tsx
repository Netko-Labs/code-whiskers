import { createFileRoute } from '@tanstack/react-router'
import { IssueListPage, parseIssueSearch } from '@/components/console'

function IssuesRoute() {
  return <IssueListPage kind="issues" search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/issues/')({
  validateSearch: parseIssueSearch,
  component: IssuesRoute,
})
