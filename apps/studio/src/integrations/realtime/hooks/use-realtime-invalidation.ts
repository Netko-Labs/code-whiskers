import { onlineManager, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { recheckAccess } from '@/integrations/auth'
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

  useEffect(() => {
    if (!userId) return
    const { setState } = useRealtimeStore.getState()
    const refresher = createRefresher(queryClient)
    const close = openRealtimeConnection({
      createSocket: () => new WebSocket(realtimeUrl()),
      isSessionAlive: () => recheckAccess(queryClient),
      onState: setState,
      onTopics: (topics) => topicKeys(topics).forEach(refresher.refresh),
      onReconnect: () => invalidateMissed(queryClient),
      subscribeToOnline: (onOnline) =>
        onlineManager.subscribe((isOnline) => isOnline && onOnline()),
    })
    return () => {
      close()
      refresher.stop()
      setState('connecting')
    }
  }, [userId, queryClient])
}
