import { createFileRoute, redirect } from '@tanstack/react-router'
import { TriageView } from '@/components/console'
import { parseTriageBucket, parseTriageSearch } from '@/components/console/shared/console-routing'

function TriagePage() {
  const { bucket } = Route.useParams()
  return <TriageView bucket={parseTriageBucket(bucket) ?? 'inbox'} search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/triage/$bucket')({
  validateSearch: parseTriageSearch,
  beforeLoad: ({ params }) => {
    if (!parseTriageBucket(params.bucket)) {
      throw redirect({ to: '/console/triage/$bucket', params: { bucket: 'inbox' }, replace: true })
    }
  },
  component: TriagePage,
})
