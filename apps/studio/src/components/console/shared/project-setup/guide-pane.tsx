import { buttonVariants } from '@code-whiskers/ui/components/button'
import { IconArrowUpRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { ArrivalRow } from './arrival-row'
import { CodeStep } from './code-step'
import {
  CODE_PANE,
  consoleOrigin,
  type GuidePaneProps,
  guideFor,
  KEYS_ANCHOR,
  platformOf,
  projectDsn,
  serviceNameOf,
} from './lib'

/** Every step to paste, with the project's own key in it, then the wait for what they send. */
export function GuidePane({ project, platform }: GuidePaneProps) {
  const { title, docsLabel, docsUrl, isChoice } = platformOf(platform)
  const dsn = projectDsn(consoleOrigin(), project)
  const List = isChoice ? 'ul' : 'ol'
  const isTelemetry = platform === 'otlp'

  return (
    <section aria-label={title} className={CODE_PANE}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-border border-b px-4 py-2.5">
        <h2 className="m-0 font-semibold text-foreground text-ui">{title}</h2>
        <a
          href={docsUrl}
          target="_blank"
          rel="noreferrer"
          className="focus-ring inline-flex items-center gap-1 rounded-sm text-2xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          {docsLabel}
          <IconArrowUpRight className="size-3" stroke={1.75} />
        </a>
      </div>
      {dsn ? (
        <>
          <List className="m-0 flex list-none flex-col divide-y divide-rule-soft p-0">
            {guideFor(platform, { dsn, service: serviceNameOf(project.name) }).map(
              (step, index) => (
                <li key={step.title}>
                  <CodeStep step={step} number={isChoice ? undefined : index + 1} />
                </li>
              ),
            )}
          </List>
          <ArrivalRow
            key={isTelemetry ? 'telemetry' : 'errors'}
            projectId={project.id}
            isTelemetry={isTelemetry}
          />
        </>
      ) : (
        <div className="flex flex-col items-start gap-4 px-4 py-6">
          <p className="m-0 text-muted-foreground text-ui">
            Every client key of {project.name} is disabled, so nothing can send to it. Enable one
            and the steps show here.
          </p>
          <Link
            to="/console/projects/$projectId"
            params={{ projectId: project.id }}
            hash={KEYS_ANCHOR}
            activeOptions={{ exact: true }}
            className={buttonVariants({ size: 'sm' })}
          >
            Open its client keys
          </Link>
        </div>
      )}
    </section>
  )
}
