import { DAY_MS, formatDay } from '@/shared/format-date'
import type { RangeDraft, RangeOutcome } from './types'

const pad = (value: number) => String(value).padStart(2, '0')

/** Epoch ms → `2026-12-23T21:40`, the shape a `datetime-local` field reads and writes. */
export function toFieldValue(ms: number): string {
  const at = new Date(ms)
  const day = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
  return `${day}T${pad(at.getHours())}:${pad(at.getMinutes())}`
}

/** What the two fields ask for, or the one thing that has to change before they can. */
export function readDraft(
  draft: RangeDraft,
  retentionDays: number,
  now = Date.now(),
): RangeOutcome {
  const from = new Date(draft.from).getTime()
  const to = new Date(draft.to).getTime()
  if (Number.isNaN(from) || Number.isNaN(to)) return { error: 'Pick a start and an end' }
  if (from >= to) return { error: 'The start has to come before the end' }
  if (from > now) return { error: 'That has not happened yet' }
  const oldest = now - retentionDays * DAY_MS
  if (to < oldest) return { error: `Nothing from before ${formatDay(new Date(oldest))} is kept` }
  return { from, to }
}
