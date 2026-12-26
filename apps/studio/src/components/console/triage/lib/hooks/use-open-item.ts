import { useNavigate, useRouter } from '@tanstack/react-router'
import { useCallback } from 'react'

/** Shows another item, or none, where one is open: Back still leads where it led from that one. */
export function useOpenItem(reason?: 'correction'): (id: string | undefined) => void {
  const navigate = useNavigate()
  const { history } = useRouter()

  return useCallback(
    (id) => {
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, sel: id }),
        replace: true,
        state: {
          ...history.location.state,
          correctedFrom: reason === 'correction' ? history.location.state.__TSR_key : undefined,
        },
        viewTransition: false,
      })
    },
    [navigate, history, reason],
  )
}
