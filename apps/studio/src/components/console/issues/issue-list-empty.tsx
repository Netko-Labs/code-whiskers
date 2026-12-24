import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { PageBody } from '@/components/shared/page'
import { ProjectInstallPanel } from '../shared/project-setup'
import { NoProjectInScope, ShowAllRepositories } from '../shared/scope-empty'
import { IssueNoMatches } from './issue-no-matches'
import { EMPTY_COPY, type IssueListEmptyProps, REGRESSIONS_EMPTY } from './lib'

/** Why there is no list: nothing sends, no project is in scope, a filter hides it, or all is well. */
export function IssueListEmpty({ kind, search, update, list }: IssueListEmptyProps) {
  if (list.view === 'no-projects') {
    return (
      <EmptyState
        title={kind === 'regressions' ? 'No regressions yet' : 'No issues yet'}
        description={
          kind === 'regressions'
            ? 'A resolved issue that comes back lands here. Create a project and its errors are tracked.'
            : 'Create a project and put its DSN into any Sentry SDK: its errors group into issues here.'
        }
        action={
          <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
            Set up a project
          </Link>
        }
      />
    )
  }
  if (list.view === 'out-of-reach') {
    return <NoProjectInScope scope={list.scope} reason="Errors arrive with a project’s key." />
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
  const isScoped = !!list.scope.value
  return (
    <EmptyState
      expression="sleeping"
      title={isScoped ? `${title} in ${list.scope.label}` : title}
      description={description}
      action={isScoped && <ShowAllRepositories />}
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
