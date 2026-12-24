import type { ConsoleSeverity, LogLevel, PillTone } from '../../console-model'

export const SEVERITY_BG: Record<ConsoleSeverity, string> = {
  critical: 'bg-severity-error',
  warning: 'bg-severity-warning',
  info: 'bg-severity-info',
  ok: 'bg-severity-resolved',
  idle: 'bg-faint',
}

/** Brand rule: the color sits in the dot, the text stays ink. */
export const PILL_DOT: Record<PillTone, string> = {
  ok: 'bg-severity-resolved',
  warn: 'bg-severity-warning',
  bad: 'bg-severity-error',
  info: 'bg-severity-info',
  neutral: 'bg-rule-strong',
}

/** Log panes carry `dark`, so these resolve to the dark-ground severity column in both themes. */
export const LOG_LEVEL_TEXT: Record<LogLevel, string> = {
  ERROR: 'text-severity-error',
  WARN: 'text-severity-warning',
  INFO: 'text-muted-foreground',
  OK: 'text-severity-resolved',
}
