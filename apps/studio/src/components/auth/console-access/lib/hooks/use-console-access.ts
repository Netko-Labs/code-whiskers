import { useQuery } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import type { ViewerSeed } from '@/integrations/auth'
import { viewerQuery } from '@/integrations/studio-api'
import { SIGN_IN_PATH } from '../../../shared/return-path'
import type { ConsoleAccessResult } from '../types'
import { accessOf, leaving } from '../utils'

/** Decides who sees the console, before anything in it asks for data. */
export function useConsoleAccess(seed: ViewerSeed | undefined): ConsoleAccessResult {
  const {
    data: viewer,
    error,
    isFetching,
    refetch,
  } = useQuery({
    ...viewerQuery(),
    initialData: seed?.status === 'signed-in' ? seed.viewer : undefined,
  })
  const router = useRouter()
  const navigate = useNavigate()
  const access = accessOf({ viewer, error })
  const wasSignedIn = viewer !== undefined

  useEffect(() => {
    if (access !== 'signed-out') return
    const search = leaving(router.state.location.href, wasSignedIn)
    void navigate({ to: SIGN_IN_PATH, search, replace: true })
  }, [access, wasSignedIn, navigate, router])

  return { access, viewer, isRetrying: isFetching, retry: () => void refetch() }
}
