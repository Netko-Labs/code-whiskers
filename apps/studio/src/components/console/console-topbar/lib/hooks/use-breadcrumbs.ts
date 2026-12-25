import { useQuery } from '@tanstack/react-query'
import { useLocation, useMatches } from '@tanstack/react-router'
import { useMemo } from 'react'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import type { Crumb } from '../types'
import { crumbsFor } from '../utils'
import { usePullRequestNumber } from './use-pull-request-number'
import { useRuleName } from './use-rule-name'

/** Of the page the router found; where it found none, the address as it was asked for. */
export function useBreadcrumbs(): Crumb[] {
  const pathname = useMatches({ select: (matches) => matches.at(-1)?.pathname ?? '' })
  const address = useLocation({ select: (location) => location.pathname })
  const { data: projects } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const number = usePullRequestNumber(pathname)
  const rule = useRuleName(pathname)

  return useMemo(() => {
    const names = new Map((projects ?? []).map((project) => [project.id, project.name]))
    const crumbs = crumbsFor(pathname, (id) => names.get(id) ?? number ?? rule)
    return crumbs.length > 0 ? crumbs : [{ label: address, isMono: true }]
  }, [pathname, address, projects, number, rule])
}
