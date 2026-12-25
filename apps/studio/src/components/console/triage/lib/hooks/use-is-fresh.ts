import { useQuery } from '@tanstack/react-query'
import { whiskersInstanceQuery, whiskersProjectsQuery } from '@/integrations/whiskers'
import { isFreshInstance } from '../../../overview'
import { isUnanswered } from '../../../shared/failed-reads'

/**
 * Nothing was ever reviewed or sent here: an empty inbox is then no achievement, setup comes first.
 * Undefined until the worker has answered once; one that failed to makes no instance fresh.
 */
export function useIsFresh(isAsked: boolean): boolean | undefined {
  const asked = { enabled: isAsked, retry: false }
  const worker = useQuery({ ...whiskersInstanceQuery(), ...asked })
  const projects = useQuery({ ...whiskersProjectsQuery(), ...asked })
  const isAnswered = !isUnanswered(worker) && !isUnanswered(projects)
  return isAsked && isAnswered ? isFreshInstance(worker.data, projects.data) : undefined
}
