import { useEffect, useMemo } from 'react'
import { useSyncOnVisible } from '@/shared/dom-events'
import {
  countSources,
  cutNote,
  unansweredOf,
  useConsoleItems,
  useTriageRecords,
  useViewer,
} from '../../../shared/console-data'
import { useOrganizationScope } from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import { useConsoleStore } from '../../../use-console-store'
import type { NotificationsResult } from '../types'
import { bellFrom, gapText } from '../utils'

const restoreRead = () => useConsoleStore.getState().restoreRead()

/**
 * The bell and the inbox go by the same rule; this adds what is yours and what you have seen. It
 * rings for the whole organization, whatever repository the page underneath has picked.
 */
export function useNotifications(): NotificationsResult {
  const scope = useOrganizationScope()
  const { items, now, sources, beyond } = useConsoleItems(scope)
  const records = useTriageRecords()
  const viewer = useViewer()
  const readNews = useConsoleStore((s) => s.readNews)
  const retry = useRetryFailed()

  // After mount: the server renders the bell without knowing what this browser has seen.
  useEffect(restoreRead, [])
  // Read in another tab of theirs, it is read here as well.
  useSyncOnVisible(restoreRead)

  return useMemo(() => {
    const isScoped = scope.value !== null
    const reads = [
      ...new Set([
        ...countSources({ isScoped }),
        ...countSources({ bucket: 'assigned', isScoped }),
      ]),
    ]
    const { missing, waiting } = unansweredOf(sources, reads)
    // Before the decisions are here, what someone snoozed would ring for a moment.
    const known = waiting.includes('decisions') ? [] : items
    const reader = { viewerId: viewer?.id, scope, unread: beyond.count ?? 0 }
    const bell = bellFrom(known, records, reader, now)
    const unread = bell.notes.filter((note) => note.news.some((news) => !readNews.has(news)))
    return {
      ...bell,
      cut: cutNote(sources, reads),
      unreadIds: new Set(unread.map((note) => note.id)),
      isLoading: waiting.length > 0,
      gap: gapText(missing),
      retry,
    }
  }, [items, now, sources, beyond, records, viewer, scope, readNews, retry])
}
