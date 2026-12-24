import type { MemoryKind } from '@/integrations/studio-api'
import type { KindMeta } from './types'

export const KIND_META: Record<MemoryKind, KindMeta> = {
  rule: {
    label: 'Rule',
    plural: 'Rules',
    noun: 'rule',
    hint: 'Must hold. Breaking one blocks the merge.',
  },
  dont_flag: {
    label: "Don't flag",
    plural: "Don't flag",
    noun: "don't-flag note",
    hint: 'Never raised again.',
  },
  lesson: {
    label: 'Lesson',
    plural: 'Lessons',
    noun: 'lesson',
    hint: 'A bug that happened here. Reviews look harder.',
  },
  context: {
    label: 'Context',
    plural: 'Context',
    noun: 'context note',
    hint: 'How the code works, so reviews make sense of it.',
  },
  preference: {
    label: 'Preference',
    plural: 'Preferences',
    noun: 'preference',
    hint: 'How the team likes it. A suggestion, never a blocker.',
  },
}

export const KIND_ORDER: MemoryKind[] = ['rule', 'dont_flag', 'lesson', 'context', 'preference']

export const EXAMPLE_NOTE = {
  kind: 'rule',
  body: 'Money is integer cents. Flag any float arithmetic on amounts, prices or totals.',
  paths: 'src/billing/**',
} as const

export const ACTION_VERB = {
  created: 'added',
  edited: 'edited',
  retired: 'retired',
  restored: 'brought back',
  deleted: 'deleted',
  undone: 'undid a change to',
} as const

export const LIST_FOOTER = {
  active:
    'A review reads the rules that apply to it first, then the notes closest to its files, while there is room. A change reaches the next review within a minute.',
  retired: 'Reviews do not read these. Use again puts a note back to work.',
} as const

/** One template for the header and every row, so who and how often line up down the list. */
export const NOTE_GRID = {
  active: '@min-2xl/list:grid-cols-[minmax(0,1fr)_11rem_7rem_1.75rem]',
  retired: '@min-2xl/list:grid-cols-[minmax(0,1fr)_11rem_7rem_7rem]',
} as const

/** Stretched over the row, so the whole of it opens the note; links and menus sit above it. */
export const ROW_BUTTON =
  'cursor-pointer whitespace-pre-line text-pretty text-left text-ui leading-5 outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset'

export const ABOVE_ROW = 'relative z-[1]'
