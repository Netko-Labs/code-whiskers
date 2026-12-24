import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { DataListSkeleton } from '@/components/shared/data-list'
import { ErrorState, NoMatches } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import { NewLabel, TopbarActions, TopbarMeta } from '../../console-topbar'
import { ScopePicker } from '../../scope-picker'
import { useListSearch } from '../../shared/list-search'
import { NoProjectInScope } from '../../shared/scope-empty'
import { filterProjects, useProjectList } from './lib'
import { ProjectListEmpty } from './project-list-empty'
import { ProjectListHeader } from './project-list-header'
import { ProjectListRows } from './project-list-rows'

/** Every app that sends here, and whether it still does. */
export function ProjectList() {
  const { projects, scope, hasProjects, isLoading, isError, retry } = useProjectList()
  const [query, setQuery] = useListSearch()
  const shown = filterProjects(projects, query)

  return (
    <Page>
      {projects.length > 0 && <TopbarMeta>{formatInteger(projects.length)}</TopbarMeta>}
      {(projects.length > 0 || isLoading) && (
        <TopbarActions>
          <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
            <NewLabel thing="project" />
          </Link>
        </TopbarActions>
      )}
      {(hasProjects || isLoading || isError) && (
        <Toolbar>
          <ScopePicker />
          <ToolbarSpacer />
          <ToolbarSearch value={query} onValueChange={setQuery} placeholder="Name or repo…" />
        </Toolbar>
      )}
      {isLoading ? (
        <>
          <ProjectListHeader />
          <DataListSkeleton rows={6} density="columns" />
        </>
      ) : isError ? (
        <ErrorState title="Projects did not load" onRetry={retry} />
      ) : !hasProjects ? (
        <ProjectListEmpty />
      ) : projects.length === 0 ? (
        <NoProjectInScope scope={scope} />
      ) : shown.length === 0 ? (
        <NoMatches noun="project" query={query} onClear={() => setQuery('')} />
      ) : (
        <ProjectListRows projects={shown} />
      )}
    </Page>
  )
}
