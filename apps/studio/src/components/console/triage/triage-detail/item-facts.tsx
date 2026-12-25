import { Link } from '@tanstack/react-router'
import { ExternalLink, QUIET_LINK } from '@/components/shared/text-link'
import type { ItemFactsProps } from '../lib'

/** Where it is from: the pull request on GitHub, or the service and the project that logged it. */
export function ItemFacts({ item }: ItemFactsProps) {
  const { log, projectId } = item

  if (log) {
    return (
      <>
        {log.service !== item.scopeLabel && <span className="font-mono">{log.service}</span>}
        {projectId && (
          <Link to="/console/projects/$projectId" params={{ projectId }} className={QUIET_LINK}>
            {item.scopeLabel}
          </Link>
        )}
      </>
    )
  }
  return (
    <>
      {item.url && (
        <ExternalLink href={item.url} className="text-muted-foreground hover:text-foreground">
          {item.repository}
          {item.handle}
        </ExternalLink>
      )}
      {item.author && <span>by {item.author}</span>}
      {item.diff && <span className="font-mono">{item.diff}</span>}
    </>
  )
}
