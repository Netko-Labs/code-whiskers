import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { ReleaseListUpdate } from '../types'

/** Every filter lives in the URL, so a filtered list can be shared and survives a reload. */
export function useReleaseUpdate(): ReleaseListUpdate {
  const navigate = useNavigate({ from: '/console/releases/' })
  return useCallback(
    (patch) => void navigate({ search: (previous) => ({ ...previous, ...patch }), replace: true }),
    [navigate],
  )
}
