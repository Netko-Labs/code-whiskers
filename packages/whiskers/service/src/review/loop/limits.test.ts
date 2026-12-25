import { describe, expect, test } from 'bun:test'
import { limitLoop } from './limits'
import { loopVerdict } from './verdict'

describe('loopVerdict', () => {
  test('a critical blocks, a high asks for changes, the rest merges', () => {
    expect(loopVerdict([{ severity: 'critical' }, { severity: 'high' }], true)).toBe('blocked')
    expect(loopVerdict([{ severity: 'high' }, { severity: 'low' }], true)).toBe('needs_changes')
    expect(loopVerdict([{ severity: 'medium' }], true)).toBe('mergeable')
    expect(loopVerdict([], true)).toBe('mergeable')
  })

  test('a review that skipped sections never says mergeable', () => {
    expect(loopVerdict([], false)).toBe('needs_changes')
  })
})

describe('limitLoop', () => {
  const blocker = (fingerprint: string, sinceRound: number) =>
    ({
      file: 'src/otp.ts',
      line: 4,
      severity: 'high',
      category: 'bug',
      title: fingerprint,
      body: '',
      suggestion: null,
      evidence: '',
      fingerprint,
      sinceRound,
      threadUrl: null,
    }) as const
  const stored = (fingerprint: string) => ({
    severity: 'high' as const,
    fingerprint,
    recheck: null,
  })

  test('a mergeable round is never handed over', () => {
    expect(limitLoop('mergeable', 7, [], []).verdict).toBe('mergeable')
  })

  test('round 5 without clearing the blockers goes to a human', () => {
    expect(limitLoop('needs_changes', 5, [blocker('wf_a', 5)], [])).toEqual({
      verdict: 'needs_human',
      humanReason: 'round_limit',
    })
  })

  test('a review that never got an answer for a section is handed over once the rounds are up', () => {
    expect(limitLoop('needs_changes', 4, [], []).verdict).toBe('needs_changes')
    expect(limitLoop('needs_changes', 5, [], [])).toEqual({
      verdict: 'needs_human',
      humanReason: 'unread',
    })
  })

  test('an unread file changes nothing while a blocker is the agent’s to fix', () => {
    expect(limitLoop('needs_changes', 2, [blocker('wf_a', 2)], [], true).verdict).toBe(
      'needs_changes',
    )
  })

  test('one push that leaves a blocker is still the agent’s to fix', () => {
    const result = limitLoop('needs_changes', 2, [blocker('wf_a', 1)], [stored('wf_a')])
    expect(result.verdict).toBe('needs_changes')
  })

  test('two pushes in a row with the same blockers is a stall', () => {
    expect(limitLoop('needs_changes', 3, [blocker('wf_a', 1)], [stored('wf_a')])).toEqual({
      verdict: 'needs_human',
      humanReason: 'stalled',
    })
  })

  test('a blocker nobody could check again is no stall, whatever the others are', () => {
    const unchecked = { ...blocker('wf_a', 1), recheck: 'unchecked' as const }
    const known = [stored('wf_a'), stored('wf_b')]
    const open = blocker('wf_b', 1)
    expect(limitLoop('needs_changes', 3, [unchecked, open], known).verdict).toBe('needs_changes')
    const both = [{ ...unchecked, recheck: 'open' as const }, open]
    expect(limitLoop('needs_changes', 3, both, known).humanReason).toBe('stalled')
  })

  test('nor is one that the round before could not check: this is the first answer on it', () => {
    const before = [{ ...stored('wf_a'), recheck: 'unchecked' as const }, stored('wf_b')]
    const still = [blocker('wf_a', 1), blocker('wf_b', 1)]
    expect(limitLoop('needs_changes', 3, still, before).verdict).toBe('needs_changes')
    expect(limitLoop('needs_changes', 3, still.slice(1), before).verdict).toBe('needs_changes')
  })

  test('progress on any blocker is not a stall', () => {
    const result = limitLoop(
      'needs_changes',
      3,
      [blocker('wf_a', 1)],
      [stored('wf_a'), stored('wf_b')],
    )
    expect(result.verdict).toBe('needs_changes')
  })
})
