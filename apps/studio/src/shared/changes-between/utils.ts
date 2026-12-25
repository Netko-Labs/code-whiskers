const settled = (value: unknown) => JSON.stringify(Array.isArray(value) ? [...value].sort() : value)

/**
 * The fields of `after` that are not as they were; the order of a list says nothing. A form sends
 * these alone: the rest may be someone else's by now, and would undo theirs.
 */
export function changesBetween<Fields extends object>(
  before: Partial<Fields>,
  after: Fields,
): Partial<Fields> {
  const changes: Partial<Fields> = {}
  for (const key in after) {
    if (settled(before[key]) !== settled(after[key])) changes[key] = after[key]
  }
  return changes
}
