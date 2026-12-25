import { rollUpUsage } from '../mutations/usage'
import { repeat } from '../shared/repeat'
import { USAGE_INTERVAL_MS } from './constants'

export function startUsageLoop(): void {
  repeat('usage', rollUpUsage, { firstAfterMs: 0, everyMs: USAGE_INTERVAL_MS })
}
