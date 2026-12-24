import { Page } from '@/components/shared/page'
import { TopbarNote } from '../../console-topbar'
import { useListSearch } from '../../shared/list-search'
import { ScopeGate, ScopeOnlyToolbar } from '../../shared/scope-gate'
import { useIsUnused } from '../shared/quiet-window'
import { VERBATIM } from '../shared/telemetry-words'
import { WindowStatus } from '../shared/window-status'
import { type ServicesPageProps, useServices } from './lib'
import { ServicesList } from './services-list'
import { ServicesSkeleton } from './services-skeleton'
import { ServicesToolbar } from './services-toolbar'

/** The page to see which service is in trouble, next to the ones that are not. */
export function ServicesPage({ search }: ServicesPageProps) {
  const state = useServices(search)
  const [needle, setNeedle] = useListSearch()
  const isUnused = useIsUnused('services')

  return (
    <Page className={VERBATIM}>
      <TopbarNote>
        <WindowStatus search={search} />
      </TopbarNote>
      {isUnused ? (
        <ScopeOnlyToolbar />
      ) : (
        <ServicesToolbar state={state} needle={needle} onNeedle={setNeedle} />
      )}
      <ScopeGate
        reason="Services are read from the logs and traces of a project."
        skeleton={<ServicesSkeleton search={search} />}
      >
        <ServicesList state={state} needle={needle} onNeedle={setNeedle} />
      </ScopeGate>
    </Page>
  )
}
