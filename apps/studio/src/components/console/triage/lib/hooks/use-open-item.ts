import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'

/** Shows another item, or none, where one is open: Back still leads where it led from that one. */
export function useOpenItem(): (id: string | undefined) => void {
  const navigate = useNavigate()

  return useCallback(
    (id) => {
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, sel: id }),
        replace: true,
        state: true,
        viewTransition: false,
      })
    },
    [navigate],
  )
}
