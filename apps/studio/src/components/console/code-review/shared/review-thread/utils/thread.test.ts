import { describe, expect, test } from 'bun:test'
import { type TriageRecord, triageKey } from '@/integrations/studio-api'
import { findingRef } from '../../../../shared/console-data'
import { answered, finding, pull, review } from '../../review-fixtures'
import { DISMISS_NOTE } from '../constants'
import { readThread } from './thread'

const first = review('aaaaaaa', 1, { round: 1 })
const second = review('bbbbbbb', 2, { round: 2 })
const race = { fingerprint: 'f-race' }
const data = {
  pull: pull({ title: 'Charge once', headSha: second.headSha }),
  pushes: [second, first],
  findings: [finding('aaaaaaa', 'Races', race), finding('bbbbbbb', 'Races', race)],
  total: 140,
}

const decided = (
  note: string | null,
  title = 'Races',
  status: TriageRecord['status'] = 'dismissed',
): ReadonlyMap<string, TriageRecord> => {
  const ref = findingRef('acme/WEB', { file: 'src/pay.ts', title })
  const record: TriageRecord = {
    ...ref,
    status,
    assigneeUserId: null,
    snoozedUntil: null,
    note,
    updatedAt: new Date(0),
  }
  return new Map([[triageKey(ref), record]])
}

const read = (reviewId: string | null, records: ReadonlyMap<string, TriageRecord> = new Map()) => {
  const thread = readThread(data, reviewId, records)
  if (!thread) throw new Error('No thread')
  return thread
}

describe('one pull request', () => {
  test('stands where its newest review left it, whichever of them is open', () => {
    const older = read('aaaaaaa')
    expect(older.selected.id).toBe('aaaaaaa')
    expect(older.basis?.id).toBe('aaaaaaa')
    expect(older.latest.id).toBe('bbbbbbb')
    expect(older.facts.round).toBe(2)
    expect(older.entries).toHaveLength(1)
  })

  test('opens on the newest review when the one asked for is too old to come along', () => {
    expect(read('long-gone').selected.id).toBe('bbbbbbb')
    expect(read(null).selected.id).toBe('bbbbbbb')
    expect(read('long-gone').olderCount).toBe(138)
  })

  test('has the title GitHub gave it last, else that of the review, else its number', () => {
    expect(read('bbbbbbb').title).toBe('Charge once')
    expect(readThread({ ...data, pull: null }, 'bbbbbbb', new Map())?.title).toBe('Add checkout')
    const untitled = { ...data, pull: null, pushes: [review('ccccccc', 3, { title: null })] }
    expect(readThread(untitled, 'ccccccc', new Map())?.title).toBe('Pull request #7')
  })

  test('has among its findings, and in the count of its round, what was answered since', () => {
    const late = answered(finding('bbbbbbb', 'Leaks a handle', { fingerprint: 'f-leak' }))
    const thread = readThread({ ...data, findings: [...data.findings, late] }, 'bbbbbbb', new Map())
    expect(thread?.entries.map(({ finding: { title }, status }) => [title, status])).toEqual([
      ['Races', 'open'],
      ['Leaks a handle', 'answered'],
    ])
    expect(thread?.rounds.map(({ raised }) => raised)).toEqual([1, 1])
    expect(thread?.facts).toMatchObject({ toFix: 1, raised: 2 })
  })

  test('is nothing without a review', () => {
    expect(readThread({ ...data, pushes: [] }, 'x', new Map())).toBeNull()
  })
})

describe('a finding that was dismissed', () => {
  test('no longer holds the merge, in any case the repository is written', () => {
    const { facts, entries } = read('bbbbbbb', decided(null))
    expect(facts.toFix).toBe(0)
    expect(entries[0]).toMatchObject({ status: 'answered', isDismissed: true, dismissal: null })
  })

  test('says why, unless that is only the note this console leaves by itself', () => {
    const said = 'ignored on GitHub by @ada: intended here'
    expect(read('bbbbbbb', decided(said)).entries[0]?.dismissal).toBe(said)
    expect(read('bbbbbbb', decided(DISMISS_NOTE)).entries[0]?.dismissal).toBeNull()
  })

  test('under the title of another round is so here too, until it is brought back here', () => {
    const before = 'Two charges at once'
    const dismissedAs = [`src/pay.ts:${before}`]
    const known = { ...data, findings: data.findings.map((one) => ({ ...one, dismissedAs })) }
    const seen = (records: ReadonlyMap<string, TriageRecord>) => {
      const thread = readThread(known, 'bbbbbbb', records)
      return [thread?.facts.toFix, thread?.entries[0]?.status, thread?.entries[0]?.dismissal]
    }
    expect(seen(decided('ignored on GitHub by @ada', before))).toEqual([
      0,
      'answered',
      'ignored on GitHub by @ada',
    ])
    expect(seen(new Map())).toEqual([0, 'answered', null])
    expect(seen(decided(null, before, 'open'))).toEqual([1, 'open', undefined])
  })
})
