import type { TriageItemRef, TriageRecord } from '@/integrations/studio-api'

/** An item somebody here just decided about, as its undo has to know it. */
export type DecidedItem = {
  ref: TriageItemRef
  /** What was kept about it until then. */
  before: TriageRecord | undefined
}
