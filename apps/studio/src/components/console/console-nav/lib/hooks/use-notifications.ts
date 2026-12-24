import { useEffect, useMemo } from 'react'
import {
  countSources,
  isCutShort,
  unansweredOf,
  useConsoleItems,
  useTriageRecords,
  useViewer,
} from '../../../shared/console-data'
import { useRetryFailed } from '../../../shared/failed-reads'
import { useConsoleStore } from '../../../use-console-store'
import type { NotificationsResult } from '../types'
import { bellFrom, gapText } from '../utils'

/** The bell and the inbox go by the same rule; this adds what is yours and what you have seen. */
export function useNotifications(): NotificationsResult {
  const { items, sources } = useConsoleItems()
  const records = useTriageRecords()
  const viewer = useViewer()
  const orgLogin = useConsoleStore((s) => s.orgLogin)
  const readNews = useConsoleStore((s) => s.readNews)
  const retry = useRetryFailed()

  // After mount: the server renders the bell without knowing what this browser has seen.
  useEffect(() => useConsoleStore.getState().restoreRead(), [])

  return useMemo(() => {
    const { missing, waiting } = unansweredOf(sources, countSources({ isMine: true }))
    // Before the decisions are here, what someone snoozed would ring for a moment.
    const known = waiting.includes('decisions') ? [] : items
    const bell = bellFrom(known, records, { viewerId: viewer?.id, orgLogin })
    const unread = bell.notes.filter((note) => note.news.some((news) => !readNews.has(news)))
    return {
      ...bell,
      isCut: isCutShort(sources),
      unreadIds: new Set(unread.map((note) => note.id)),
      isLoading: waiting.length > 0,
      gap: gapText(missing),
      retry,
    }
  }, [items, sources, records, viewer, orgLogin, readNews, retry])
}
