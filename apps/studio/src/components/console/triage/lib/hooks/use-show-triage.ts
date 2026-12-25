import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { ShowTriage } from '../types'

export function useShowTriage(): ShowTriage {
  const navigate = useNavigate()
  return useCallback(
    (patch) =>
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, sel: undefined, ...patch }),
        replace: true,
      }),
    [navigate],
  )
}
