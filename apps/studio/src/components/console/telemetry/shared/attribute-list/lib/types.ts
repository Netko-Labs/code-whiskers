export type AttributeEntry = {
  key: string
  value: string
  /** A statement or a stack: it gets a block of its own instead of a line. */
  isLong: boolean
  /** Short and plain, so another line can carry exactly the same. */
  isPickable: boolean
}

export type AttributeListProps = {
  attributes: Record<string, unknown>
  /** Makes a pickable value a button. */
  onPick?: (key: string, value: string) => void
  /** What picking does, e.g. "Show only lines with". */
  pickLabel?: string
  className?: string
}
