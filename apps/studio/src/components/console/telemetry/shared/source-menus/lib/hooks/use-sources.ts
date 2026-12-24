import { useQuery } from '@tanstack/react-query'
import { useConsoleScope } from '@/components/console/shared/console-scope'
import { whiskersServicesQuery } from '@/integrations/whiskers'
import type { SourceMenusProps, SourcesState } from '../types'
import { sourcesNote, sourcesOf } from '../utils'

/** Who reported in the page's own window, so nothing in the menus leads to an empty page. */
export function useSources({
  signal,
  window,
  service,
}: Pick<SourceMenusProps, 'signal' | 'window' | 'service'>): SourcesState {
  const { projectIds } = useConsoleScope()
  const query = useQuery({ ...whiskersServicesQuery(projectIds, window), retry: false })

  return { ...sourcesOf(query.data ?? [], signal, service), note: sourcesNote(query, signal) }
}
