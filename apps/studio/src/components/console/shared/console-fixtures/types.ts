import type { TriageRecord } from '@/integrations/studio-api'
import type { ItemRows } from '../console-data'
import type { ConsoleScope } from '../console-scope'

/** What every list of the console answered; one that is not named has nothing in it. */
export type ConsoleSeed = Partial<ItemRows> & {
  records?: TriageRecord[]
  scope?: ConsoleScope
  /** Issues that wait beyond the first page of them. */
  beyond?: number
}
