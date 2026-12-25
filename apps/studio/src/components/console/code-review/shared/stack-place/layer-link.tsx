import { Link } from '@tanstack/react-router'
import { ExternalLink, QUIET_LINK } from '@/components/shared/text-link'
import { pullRequestUrl } from '@/shared/github-url'
import type { LayerLinkProps } from './lib'

/** The layer below or above. One nobody ever reviewed has no page here: it leads to GitHub. */
export function LayerLink({ layer, side, slug }: LayerLinkProps) {
  const { number, title, reviewId } = layer
  const words = `#${number} ${side}`
  if (!reviewId) return <ExternalLink href={pullRequestUrl(slug, number)}>{words}</ExternalLink>
  return (
    <Link
      to="/console/reviews/$reviewId"
      params={{ reviewId }}
      title={title ?? undefined}
      className={QUIET_LINK}
    >
      {words}
    </Link>
  )
}
