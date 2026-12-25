import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useRealtimeState } from '@/integrations/realtime'
import type { OutageWatch } from '../types'
import { askStudio, watchOutages } from '../utils'
import { useOutageStore } from './use-outage-store'

/** Once per console: every page recovers by itself, whichever one is open when the servers are back. */
export function useOutageWatch(): void {
  const queryClient = useQueryClient()
  const connection = useRealtimeState()
  const watchRef = useRef<OutageWatch>(null)

  useEffect(() => {
    const { setOutage } = useOutageStore.getState()
    const watch = watchOutages({ queryClient, ask: askStudio, onChange: setOutage })
    watchRef.current = watch
    return () => {
      watch.stop()
      setOutage(null)
    }
  }, [queryClient])

  useEffect(() => {
    if (connection === 'connected') watchRef.current?.askNow()
  }, [connection])
}
