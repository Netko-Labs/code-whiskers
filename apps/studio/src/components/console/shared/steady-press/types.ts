/** What a button decides about. How it stands is what the button offers the way out of. */
export type Decidable = {
  id: string
  /** As a message calls it. */
  name: string
  /** What was done with it last, as in "it was resolved". */
  standing: string
}

export type SeenStanding = Pick<Decidable, 'id' | 'standing'> & {
  /** When somebody else changed it before the reader's eyes. */
  changedAt: number
  /** The reader's last decision: when, and how it stood until then. */
  decided: { at: number; from: string } | null
}

/** Decides, or says why this press does not count. */
export type SteadyPress = (decide: () => void) => void
