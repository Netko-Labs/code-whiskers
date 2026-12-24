import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { DataListSkeleton } from '@/components/shared/data-list'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import { TopbarActions, TopbarMeta } from '../../console-topbar'
import { ScopePicker } from '../../scope-picker'
import { NoProjectInScope } from '../../shared/scope-empty'
import { filterProjects, useProjectList } from './lib'
import { ProjectListEmpty } from './project-list-empty'
import { ProjectListRows } from './project-list-rows'

/** Every app that sends here, and whether it still does. */
export function ProjectList() {
  const { projects, scope, hasProjects, isLoading, isError, retry } = useProjectList()
  const [query, setQuery] = useState('')
  const shown = filterProjects(projects, query)

  return (
    <Page>
      {projects.length > 0 && <TopbarMeta>{projects.length.toLocaleString()}</TopbarMeta>}
      {(projects.length > 0 || isLoading) && (
        <TopbarActions>
          <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
            New project
          </Link>
        </TopbarActions>
      )}
      {(hasProjects || isLoading) && (
        <Toolbar>
          <ScopePicker />
          <ToolbarSpacer />
          <ToolbarSearch value={query} onValueChange={setQuery} placeholder="Name or repository…" />
        </Toolbar>
      )}
      {isLoading ? (
        <DataListSkeleton rows={6} />
      ) : isError ? (
        <ErrorState
          title="Projects did not load"
          description="Whiskers did not answer. Nothing is lost; try again in a moment."
          onRetry={retry}
        />
      ) : !hasProjects ? (
        <ProjectListEmpty />
      ) : projects.length === 0 ? (
        <NoProjectInScope scope={scope} />
      ) : shown.length === 0 ? (
        <EmptyState
          size="inline"
          expression="sleeping"
          title="No matches"
          description={`No project's name or repository contains "${query.trim()}".`}
          action={
            <Button size="sm" variant="outline" onClick={() => setQuery('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ProjectListRows projects={shown} />
      )}
    </Page>
  )
}
