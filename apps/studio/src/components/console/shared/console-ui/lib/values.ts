import type { LogLevel } from '../../console-model'

/** Log panes carry `dark`, so these resolve to the dark-ground severity column in both themes. */
export const LOG_LEVEL_TEXT: Record<LogLevel, string> = {
  ERROR: 'text-severity-error',
  WARN: 'text-severity-warning',
  INFO: 'text-muted-foreground',
  OK: 'text-severity-resolved',
}
