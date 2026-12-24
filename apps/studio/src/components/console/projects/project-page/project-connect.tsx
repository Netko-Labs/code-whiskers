import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { Section } from '@/components/shared/page'
import { CodeBlock, consoleOrigin, projectDsn, useSendTestEvent } from '../../shared/project-setup'
import { lastSignalAt } from '../../shared/ring-state'
import { useConsoleStore } from '../../use-console-store'
import { dsnLabelOf, type ProjectSectionProps, TEST_LANDED } from './lib'

/** Where its app sends to, and the way back to the steps. */
export function ProjectConnect({ project }: ProjectSectionProps) {
  const dsn = projectDsn(consoleOrigin(), project)
  const test = useSendTestEvent(project.id, () => useConsoleStore.getState().flash(TEST_LANDED))

  return (
    <Section
      title="Connect the app"
      description="A Sentry SDK takes the DSN. OpenTelemetry takes the key in it; the setup guide has both."
    >
      {dsn ? (
        <>
          <CodeBlock snippet={{ label: dsnLabelOf(project), code: dsn }} />
          <div className="flex flex-wrap gap-2">
            <Link
              to="/console/projects/$projectId/setup"
              params={{ projectId: project.id }}
              className={buttonVariants({
                size: 'sm',
                variant: lastSignalAt(project) ? 'outline' : 'default',
              })}
            >
              Open the setup guide
            </Link>
            <Button size="sm" variant="outline" disabled={test.isPending} onClick={test.send}>
              {test.isPending ? 'Sending…' : 'Send a test event'}
            </Button>
          </div>
        </>
      ) : (
        <p className="m-0 text-muted-foreground text-ui">
          There is no DSN to show: every client key is disabled. Enable one below, or add one.
        </p>
      )}
    </Section>
  )
}
