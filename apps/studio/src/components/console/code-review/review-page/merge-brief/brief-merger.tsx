import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { INLINE_LINK } from '@/components/shared/text-link'
import { repositoriesQuery } from '@/integrations/studio-api'
import { slugOf } from '@/shared/github-url'
import { type ReviewThreadProps, WHO_MERGES } from '../lib'
import { BriefLine, BriefLineSkeleton } from './brief-line'

/** Who may press the button here, which is not guessed at before the repositories are read. */
export function BriefMerger({ thread: { slug, target } }: ReviewThreadProps) {
  const { data, isPending } = useQuery({ ...repositoriesQuery(), retry: false })
  const repository = data?.find((one) => slugOf(one).toLowerCase() === slug.toLowerCase())
  if (isPending) return <BriefLineSkeleton />
  if (!repository) return null

  return (
    <BriefLine label="Who merges">
      <span className="text-body">
        {repository.isAgentMergeAllowed ? WHO_MERGES.agents : WHO_MERGES.people}{' '}
        <Link to="/console/repositories" search={{ q: target.repo }} className={INLINE_LINK}>
          Change it in Repositories
        </Link>
      </span>
    </BriefLine>
  )
}
