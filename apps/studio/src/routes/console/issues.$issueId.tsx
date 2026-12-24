import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { IssuePage, parseIssueEventSearch } from '@/components/console'

function IssueRoute() {
  const { issueId } = Route.useParams()
  const { event = null } = Route.useSearch()
  const navigate = useNavigate()

  return (
    <IssuePage
      issueId={issueId}
      eventId={event}
      onEvent={(next) =>
        void navigate({
          to: '/console/issues/$issueId',
          params: { issueId },
          search: { event: next ?? undefined },
          replace: true,
          resetScroll: false,
        })
      }
    />
  )
}

export const Route = createFileRoute('/console/issues/$issueId')({
  head: () => ({ meta: [{ title: 'Issue · CodeWhiskers' }] }),
  validateSearch: parseIssueEventSearch,
  component: IssueRoute,
})
