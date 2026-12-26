import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import { isUnknownScope, resolveScope } from '../../console-scope'
import type { KnownNames } from '../types'
import { followNames, isRemembered, rememberNames } from '../utils'

/**
 * What is picked stays picked while GitHub gives it another name: an open tab goes along. When it is
 * gone, `lookAgain` asks GitHub once: it can be with an account this person was not looked up in yet.
 *
 * The lists are the ones the pages read. The shell stands on this, so it takes no more of them than
 * their names, or everything would be drawn again whenever an event arrives.
 */
export function useFollowedNames(lookAgain: () => void): void {
  const navigate = useNavigate()
  const scope = useSearch({ strict: false, select: (search) => search.scope })
  const org = useSearch({ strict: false, select: (search) => search.org })
  const { data: repositories } = useQuery({
    ...repositoriesQuery(),
    enabled: false,
    select: (all) => all.map(({ id, owner, name }) => ({ id, owner, name })),
  })
  const { data: organizations } = useQuery({
    ...organizationsQuery(),
    enabled: false,
    select: (all) => all.map(({ installationId, login }) => ({ id: installationId, login })),
  })
  const { data: isUnknown = false } = useQuery({
    ...whiskersProjectsQuery(),
    enabled: false,
    select: (projects) =>
      isUnknownScope(resolveScope(scope ?? null, projects, org ?? null), {
        repositories,
        organizations,
      }),
  })
  const known = useRef<KnownNames>({ repositories: new Map(), organizations: new Map() })
  const wasLost = useRef(false)

  useEffect(() => {
    const now = {
      repositories: (repositories ?? []).map((one) => ({ id: one.id, name: slugOf(one) })),
      organizations: (organizations ?? []).map(({ id, login }) => ({ id, name: login })),
    }
    const next = followNames({ scope, org }, known.current, now)
    const isLost = !next && isUnknown && isRemembered({ scope, org }, known.current)
    rememberNames(known.current, now)
    if (next)
      void navigate({
        to: '.',
        search: (all) => ({ ...all, ...next }),
        replace: true,
        viewTransition: false,
      })
    if (isLost && !wasLost.current) lookAgain()
    wasLost.current = isLost
  }, [scope, org, repositories, organizations, isUnknown, navigate, lookAgain])
}
