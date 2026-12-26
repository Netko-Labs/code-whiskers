import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { EmptyState, ErrorState, LoadNote, NoMatches } from '@/components/shared/empty-state'
import { countOf } from '@/components/shared/stats'
import { ConnectGithub } from '../../shared/connect-github'
import { OutageSentence } from '../../shared/outage'
import { EmptyInScope } from '../../shared/scope-gate'
import { EMPTY_TAB, type RepositoriesBodyProps, shownRepositories } from './lib'
import { RepositoriesSkeleton } from './repositories-skeleton'
import { RepositoryList } from './repository-list'

/** Why there is no list, or the list with what is missing from it. */
export function RepositoriesBody({
  list,
  tab,
  query,
  installUrl,
  onTab,
  onClear,
}: RepositoriesBodyProps) {
  if (list.view === 'loading') return <RepositoriesSkeleton />
  if (list.view === 'failed') {
    return <ErrorState title="Repositories did not load" onRetry={list.retry} />
  }
  if (list.view === 'no-organization') return <ConnectGithub subject="Repositories" />
  if (list.view === 'none-given') {
    return (
      <EmptyState
        title="The App sees no repository"
        description="It is installed, but was given none. Choose on GitHub which repositories it may read."
        action={
          installUrl && (
            <a
              href={installUrl}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ size: 'sm' })}
            >
              Add repositories
            </a>
          )
        }
      />
    )
  }
  if (list.view === 'empty-scope') {
    return (
      <EmptyInScope
        scope={list.scope}
        subject="Repositories"
        title={`No repositories in ${list.scope.label}`}
        description="The App is installed there, but was given none. Choose on GitHub which ones it may read."
      />
    )
  }
  if (list.view === 'no-matches') {
    const elsewhere =
      tab === 'all' ? 0 : shownRepositories(list.entries, { tab: 'all', query }).length
    return (
      <NoMatches
        noun="repository"
        query={query}
        description={
          elsewhere > 0
            ? `Nothing here, but ${countOf(elsewhere, 'repository', 'repositories')} under All ${elsewhere === 1 ? 'matches' : 'match'}.`
            : undefined
        }
        onClear={onClear}
        action={
          elsewhere > 0 && (
            <Button size="sm" onClick={() => onTab('all')}>
              Look in all
            </Button>
          )
        }
      />
    )
  }
  if (list.view === 'empty-tab') {
    return (
      <EmptyState
        expression="sleeping"
        {...EMPTY_TAB[tab]}
        action={
          <Button size="sm" variant="outline" onClick={() => onTab('all')}>
            Show all repositories
          </Button>
        }
      />
    )
  }

  return (
    <>
      {list.isRefreshFailed ? (
        <LoadNote isStrip onRetry={list.retry}>
          These settings may be out of date: the last refresh did not go through.
        </LoadNote>
      ) : (
        list.reviews === 'failed' && (
          <LoadNote isStrip onRetry={list.retry}>
            <OutageSentence so="nobody can say when each was last reviewed." />
          </LoadNote>
        )
      )}
      <RepositoryList list={list} />
    </>
  )
}
