import type { OutcomeCopy } from './types'

export const OUTCOME: OutcomeCopy = {
  delivered: { text: 'Delivered', tone: 'neutral' },
  partial: { text: 'Partly delivered', tone: 'warning' },
  failed: { text: 'Not delivered', tone: 'error' },
  undelivered: { text: 'Had nowhere to go', tone: 'warning' },
}
