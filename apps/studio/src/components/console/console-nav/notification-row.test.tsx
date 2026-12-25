import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import type { Note } from './lib'
import { NotificationRow } from './notification-row'

const NOTE: Note = {
  id: 'issue-1',
  news: ['issue-1'],
  target: { kind: 'issue', issueId: '1' },
  ring: { state: 'open', tone: 'error', label: 'Unresolved' },
  title: 'שגיאה בתשלום',
  reason: 'New in checkout@4.12.1',
  at: new Date(0),
}

test('a title reads in its own direction, whether or not it was read', async () => {
  for (const isUnread of [true, false]) {
    const html = await renderPage(
      <NotificationRow note={NOTE} isUnread={isUnread} onOpen={() => undefined} />,
    )
    expect(html).toMatch(/<span dir="auto"[^>]*>שגיאה/)
    expect(html.includes('Unread: ')).toBe(isUnread)
  }
})
