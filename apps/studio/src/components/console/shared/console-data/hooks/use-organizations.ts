import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { type Organization, organizationsQuery, syncGithub } from '@/integrations/studio-api'
import { useSyncOnVisible } from '@/shared/dom-events'
import { formatNames } from '@/shared/format-names'
import type { ConsoleOrg } from '../../console-model'
import { flash, flashFailure } from '../../flash'
import type { OrganizationsResult } from '../types'
import { isBeforeFirstAccount, refetchAfterSync, uncheckedNote } from '../utils'

const TINTS = ['#e4e4e7', '#a3e635', '#93c5fd', '#fca5a5', '#fcd34d']

function toConsoleOrg(org: Organization, index: number): ConsoleOrg {
  return {
    login: org.login,
    isOrganization: org.accountType === 'Organization',
    name: org.login,
    meta: org.accountType === 'Organization' ? 'Organization' : 'Personal',
    mono: org.login.slice(0, 2).toUpperCase(),
    tint: TINTS[index % TINTS.length] ?? '#e4e4e7',
  }
}

/** Installations once the GitHub sync has run; `none` until the App is installed somewhere. */
export function useOrganizations(): OrganizationsResult {
  const { data, isError } = useQuery({ ...organizationsQuery(), retry: false })
  if (!data) return { orgs: [], status: isError ? 'failed' : 'loading' }
  return { orgs: data.map(toConsoleOrg), status: data.length > 0 ? 'ready' : 'none' }
}

/**
 * Pulls installations from GitHub once per console session, and again when that is asked for.
 * Before the first account also when somebody comes back to the tab: from installing the App, maybe.
 */
export function useGithubSync(): () => void {
  const queryClient = useQueryClient()
  const { mutate } = useMutation({
    mutationFn: (isFresh: boolean) => syncGithub({ isFresh }),
    onSuccess: ({ waiting }) => {
      if (waiting.length > 0) {
        flash(`Waiting for approval in Settings → GitHub: ${formatNames(waiting)}`)
      }
      return refetchAfterSync(queryClient)
    },
    onError: (error) => {
      const note = uncheckedNote(error, !isBeforeFirstAccount(queryClient))
      if (note) flashFailure(note)
    },
  })

  const sync = useCallback(() => mutate(false), [mutate])
  const lookForAccount = useCallback(() => {
    if (isBeforeFirstAccount(queryClient)) mutate(true)
  }, [mutate, queryClient])

  useEffect(sync, [sync])
  useSyncOnVisible(lookForAccount)
  return sync
}
