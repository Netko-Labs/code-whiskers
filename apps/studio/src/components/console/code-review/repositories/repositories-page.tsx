import { useQuery } from '@tanstack/react-query'
import { Page, PageTabs } from '@/components/shared/page'
import { Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import { instanceQuery } from '@/integrations/studio-api'
import { TopbarActions } from '../../console-topbar'
import { GithubActions } from '../../shared/github-sync'
import {
  REPOSITORY_TABS,
  type RepositoriesPageProps,
  useRepositoryFilter,
  useRepositoryList,
} from './lib'
import { RepositoriesBody } from './repositories-body'

/** Where Whiskers works, and what it may do there. */
export function RepositoriesPage({ search }: RepositoriesPageProps) {
  const { tab, query, openTab, setQuery } = useRepositoryFilter(search)
  const instance = useQuery({ ...instanceQuery(), retry: false })
  const list = useRepositoryList({ tab, query })
  const installUrl = instance.data?.githubApp.installUrl
  const isUnused = list.view === 'no-organization' || list.view === 'none-given'

  return (
    <Page>
      {!isUnused && (
        <>
          <TopbarActions>
            <GithubActions
              syncTitle="Ask GitHub which repositories the App can see now"
              addLabel="Add repositories"
              addTitle="Choose on GitHub which repositories the App can see"
              installUrl={installUrl}
              isLoading={list.view === 'loading' || instance.isPending}
            />
          </TopbarActions>
          <Toolbar>
            <PageTabs
              label="Reviews"
              placement="toolbar"
              items={REPOSITORY_TABS.map(({ key, label }) => ({
                key,
                label,
                count: list.counts?.[key],
                isActive: key === tab,
                onSelect: () => openTab(key),
              }))}
            />
            <ToolbarSpacer />
            <ToolbarSearch
              value={query}
              onValueChange={setQuery}
              placeholder="Repository or language…"
            />
          </Toolbar>
        </>
      )}
      <RepositoriesBody
        list={list}
        tab={tab}
        query={query}
        installUrl={installUrl}
        onTab={openTab}
        onClear={() => setQuery('')}
      />
    </Page>
  )
}
