import { Fragment } from 'react'
import type { ServiceIdentityProps } from './lib'
import { ServiceRuns } from './service-runs'

const REPOSITORY =
  'focus-ring inline-block max-w-full truncate rounded-sm align-bottom underline-offset-4 hover:text-foreground hover:underline'

/** What it calls itself, who answers for it, and what runs where. */
export function ServiceIdentity({ service }: ServiceIdentityProps) {
  const { owner, repositories } = service

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span title={service.service} className="truncate font-medium text-foreground text-ui">
        {service.service}
      </span>
      {(owner || repositories.length > 0) && (
        <span className="min-w-0 text-2xs text-muted-foreground">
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
