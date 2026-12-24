import type { SegmentOption } from '@/components/shared/toolbar'
import type { IssuePeriod } from '@/integrations/whiskers'
import type { FoldReason, SpreadShade } from './types'

export const PERIODS: SegmentOption<IssuePeriod>[] = [
  { value: '24h', label: '24h', title: 'Show the last 24 hours' },
  { value: '14d', label: '14d', title: 'Show the last 14 days' },
]

export const PERIOD_NAMES: Record<IssuePeriod, string> = {
  '24h': 'the last 24 hours',
  '14d': 'the last 14 days',
}

/** Bucket width, and every how many buckets the axis names one. */
export const PERIOD_STEPS: Record<IssuePeriod, { stepMs: number; tickEvery: number }> = {
  '24h': { stepMs: 60 * 60 * 1_000, tickEvery: 6 },
  '14d': { stepMs: 24 * 60 * 60 * 1_000, tickEvery: 3 },
}

/** The overview's grey for what is known; where it began or came back has the color of its level. */
export const KNOWN_FILL = 'bg-foreground/25'

/** Contexts an SDK fills in by itself; anything else was put there by the app. */
export const MACHINE_CONTEXTS = new Set([
  'app',
  'browser',
  'cloud_resource',
  'culture',
  'device',
  'gpu',
  'os',
  'otel',
  'profile',
  'react',
  'runtime',
  'runtimes',
])

/** Shown as the trace link instead. */
export const TRACE_CONTEXT = 'trace'

export const SUMMARY_KEYS = [
  'name',
  'version',
  'family',
  'model',
  'arch',
  'app_name',
  'app_version',
  'locale',
  'timezone',
  'cloud.provider',
  'cloud.region',
]

export const CAUSED_BY = 'Caused by'

/** A frame's lines before they are read; each width once, they are keys too. */
export const SKELETON_CODE_WIDTHS = ['w-1/2', 'w-3/5', 'w-2/5', 'w-1/3', 'w-1/4'] as const

export const FOLD_LABEL: Record<FoldReason, (count: string) => string> = {
  library: (count) => `${count} from libraries`,
  shared: (count) => `${count} as above`,
}

/** Shares of a bar, largest first; the last one also stands for everything after it. */
export const SPREAD_SHADES: SpreadShade[] = [
  'bg-foreground/55',
  'bg-foreground/30',
  'bg-foreground/15',
]

export const QUIET_LINK =
  'focus-ring flex items-center gap-1 rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground'

export const SYSTEM_ACTOR = 'Whiskers'
export const FORMER_MEMBER = 'Former member'

/** What a browser says of a script from another origin; it keeps the rest from the page. */
export const SCRIPT_ERROR = 'Script error.'
export const SCRIPT_ERROR_NOTE =
  'The browser hid the details because the script came from another origin. Add crossorigin="anonymous" to its script tag and serve it with an Access-Control-Allow-Origin header.'
export const NO_STACK_NOTE = 'No stack trace came with it.'
export const MINIFIED_NOTE =
  'These frames point into a minified build. CodeWhiskers reads no source maps yet, so look the line and column up in the build itself.'
