import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { PageBody } from '@/components/shared/page'
import { ProjectInstallPanel } from '../shared/project-setup'
import { IssueNoMatches } from './issue-no-matches'
import { EMPTY_COPY, type IssueListEmptyProps, REGRESSIONS_EMPTY } from './lib'

/** Why there is no list: nothing sends, nothing is linked, a filter hides it, or all is well. */
export function IssueListEmpty({ kind, search, update, list }: IssueListEmptyProps) {
  if (list.view === 'no-projects') {
    return (
      <EmptyState
        title="Set up error tracking"
        description="Create a project, put its DSN into any Sentry SDK, and errors group into issues here. It takes about two minutes."
        action={
          <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
            Set up a project
          </Link>
        }
      />
    )
  }
  if (list.view === 'unlinked') {
    return (
      <EmptyState
        title={`Nothing sends errors for ${list.scopeLabel}`}
        description="Open a project and link it to this repository in its settings: its errors then show up here, next to the reviews."
        action={
          <Link to="/console/projects" className={buttonVariants({ size: 'sm' })}>
            Open projects
          </Link>
        }
      />
    )
  }
  if (list.view === 'no-matches') {
    return <IssueNoMatches kind={kind} search={search} update={update} list={list} />
  }
  if (list.view === 'silent') {
    const [project, ...others] = list.silentProjects
    return project && others.length === 0 ? (
      <PageBody>
        <ProjectInstallPanel project={project} />
      </PageBody>
    ) : (
      <EmptyState
        title="Nothing has arrived yet"
        description="None of these projects has sent an event. Open one for its DSN and a test event."
        action={
          <Link to="/console/projects" className={buttonVariants({ size: 'sm' })}>
            Open projects
          </Link>
        }
      />
    )
  }

  const { title, description } =
    kind === 'regressions' ? REGRESSIONS_EMPTY : EMPTY_COPY[list.params.status]
  return (
    <EmptyState
      expression="sleeping"
      title={list.scopeLabel ? `${title} in ${list.scopeLabel}` : title}
      description={description}
      secondary={
        search.status && (
          <Button size="sm" variant="outline" onClick={() => update({ status: undefined })}>
            Show unresolved
          </Button>
        )
      }
    />
  )
}
