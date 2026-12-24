import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { authClient, useSession } from '@/integrations/auth'
import {
  createRefresher,
  invalidateMissed,
  openRealtimeConnection,
  realtimeUrl,
  topicKeys,
} from '../lib'
import { useRealtimeStore } from './use-realtime-store'

/**
 * One socket per signed-in user: whiskers' changes mark the matching queries stale, so open views
 * refetch instead of polling. A new user gets a new socket; the old one never outlives them.
 */
export function useRealtimeInvalidation(userId: string | undefined): void {
  const queryClient = useQueryClient()
  const { refetch: refetchSession } = useSession()

  useEffect(() => {
    if (!userId) return
    const { setState } = useRealtimeStore.getState()
    const refresher = createRefresher(queryClient)
    const close = openRealtimeConnection({
      createSocket: () => new WebSocket(realtimeUrl()),
      isSessionAlive: async () => {
        const { data, error } = await authClient.getSession()
        if (error) throw new Error(error.message ?? 'The session could not be checked')
        // The console's guard reads the hook's copy; a dead session has to reach it.
        if (!data) await refetchSession()
        return data !== null
      },
      onState: setState,
      onTopics: (topics) => topicKeys(topics).forEach(refresher.refresh),
      onReconnect: () => invalidateMissed(queryClient),
    })
    return () => {
      close()
      refresher.stop()
      setState('connecting')
    }
  }, [userId, queryClient, refetchSession])
}
