import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { withWindow } from '@/shared/open-window'
import { walkHook } from '@/shared/walk-hook'
import { useConsoleStore } from '../../../../use-console-store'
import type { NoteChange } from '../types'
import { noteWith } from '../utils/fixtures'
import { useNoteActions } from './use-note-actions'

const { run } = walkHook(useNoteActions)

withWindow()
afterEach(() => {
  mock.restore()
  useConsoleStore.setState({ toast: null })
})

test.each(['delete', 'retire'] as const)(
  'after a %s, Undo takes that very change back',
  async (kind) => {
    const sent: string[] = []
    spyOn(globalThis, 'fetch').mockImplementation((async (path: string, init: RequestInit) => {
      sent.push(`${init.method} ${path}`)
      return Response.json({ ok: true, activityId: 'a7', findings: null })
    }) as unknown as typeof fetch)
    const change: NoteChange = { kind, note: noteWith({ id: 'n1' }) }

    run(change)
    await Bun.sleep(5)
    useConsoleStore.getState().toast?.onUndo?.()
    await Bun.sleep(5)
    const method = kind === 'delete' ? 'DELETE' : 'PATCH'
    expect(sent).toEqual([`${method} /api/memory/n1`, 'POST /api/memory/activity/a7/undo'])
  },
)
