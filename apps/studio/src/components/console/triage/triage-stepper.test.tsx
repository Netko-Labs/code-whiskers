import { describe, expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { issueRow, itemOf } from '../shared/console-fixtures'
import type { TriageEntry } from './lib'
import { TriageStepper } from './triage-stepper'

const entries = ['first', 'second', 'third'].map(
  (id): TriageEntry => ({
    item: { ...itemOf({ waiting: [issueRow()] }), id },
    status: {
      done: false,
      snoozedUntil: null,
      assigneeUserId: null,
      decidedAt: null,
      decidedBy: null,
    },
  }),
)

const stepperAt = (id: string, place = 0) =>
  renderPage(<TriageStepper entries={entries} open={{ id, place }} />)
const isOff = (html: string, name: string) =>
  new RegExp(`<button[^>]*aria-label="${name}"[^>]*aria-disabled="true"`).test(html) ||
  new RegExp(`<button[^>]*aria-disabled="true"[^>]*aria-label="${name}"`).test(html)

describe('the way along the inbox on a phone', () => {
  test('says which one is open, and stops at both ends', async () => {
    const first = await stepperAt('first')
    expect(first.replace(/<[^>]*>/g, '')).toContain('1 of 3')
    expect([isOff(first, 'Previous item'), isOff(first, 'Next item')]).toEqual([true, false])

    const last = await stepperAt('third')
    expect(last.replace(/<[^>]*>/g, '')).toContain('3 of 3')
    expect([isOff(last, 'Previous item'), isOff(last, 'Next item')]).toEqual([false, true])
  })

  test('goes on from an item that has left the list, which has no number any more', async () => {
    const gone = await stepperAt('gone', 1)
    expect(gone.replace(/<[^>]*>/g, '')).toBe('')
    expect([isOff(gone, 'Previous item'), isOff(gone, 'Next item')]).toEqual([false, false])
  })
})
