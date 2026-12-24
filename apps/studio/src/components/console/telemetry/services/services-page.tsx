import { useState } from 'react'
import { Page } from '@/components/shared/page'
import { TopbarMeta } from '../../console-topbar'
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
  const [needle, setNeedle] = useState('')
  const isUnused = useIsUnused('services')

  return (
    <Page className={VERBATIM}>
      <TopbarMeta>
        <WindowStatus search={search} />
      </TopbarMeta>
      {isUnused ? (
        <ScopeOnlyToolbar />
      ) : (
        <ServicesToolbar state={state} needle={needle} onNeedle={setNeedle} />
      )}
      <ScopeGate
        reason="Services are read from the logs and traces of a project."
        skeleton={<ServicesSkeleton />}
      >
        <ServicesList state={state} needle={needle} onNeedle={setNeedle} />
      </ScopeGate>
    </Page>
  )
}
