import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import { ROW_CONTROL, ROW_LINK } from '@/components/shared/data-list'
import { QUIET_LINK } from '@/components/shared/text-link'
import { opensLines, type ServiceIdentityProps } from './lib'
import { ServiceRuns } from './service-runs'

/** Its room for a finger is all below it, where the versions stand: above it stands the name. */
const REPOSITORY = cn(
  QUIET_LINK,
  ROW_CONTROL,
  'z-[2] inline-block max-w-full truncate align-top pointer-coarse:pb-6',
)

/** What it calls itself, which opens what it did, who answers for it, and what runs where. */
export function ServiceIdentity({ service, link }: ServiceIdentityProps) {
  const { owner, repositories } = service

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Link
        to={opensLines(service) ? '/console/live-logs' : '/console/traces'}
        search={link}
        title={service.service}
        className={cn(ROW_LINK, 'line-clamp-2 break-words font-medium text-foreground text-ui')}
      >
        {service.service}
      </Link>
      {(owner || repositories.length > 0) && (
        <span
          className={cn(
            'min-w-0 text-2xs text-muted-foreground',
            repositories.length > 0 && 'pointer-coarse:not-last:-mb-5',
          )}
        >
          {owner}
          {repositories.map((repository, index) => (
            <Fragment key={repository}>
              {(owner || index > 0) && ', '}
              <a
                href={`https://github.com/${repository}`}
                target="_blank"
                rel="noreferrer"
                title={repository}
                className={REPOSITORY}
              >
                {repository}
              </a>
            </Fragment>
          ))}
        </span>
      )}
      <ServiceRuns runs={service.runs} />
    </div>
  )
}
