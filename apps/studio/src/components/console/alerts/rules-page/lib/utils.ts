import type { AlertRule } from '@/integrations/alerts-api'

/** Firing, then armed but broken, then whatever spoke last; muted rules wait at the end. */
function urgencyOf(rule: AlertRule): number {
  if (rule.state === 'firing') return 0
  if (rule.state === 'muted') return 3
  return rule.destinationCount === 0 ? 1 : 2
}

/** An alert that went out. Muting is not news: whoever does it is looking at the row. */
export const newsOf = ({ lastFiredAt }: AlertRule): number => lastFiredAt?.getTime() ?? 0

export function byUrgency(a: AlertRule, b: AlertRule): number {
  return (
    urgencyOf(a) - urgencyOf(b) || (b.lastFiredAt?.getTime() ?? 0) - (a.lastFiredAt?.getTime() ?? 0)
  )
}
