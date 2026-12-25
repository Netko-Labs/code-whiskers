/** How many entries to show at first. A button that hides only one takes the room it would. */
export function firstShown(total: number, limit: number): number {
  return total <= limit + 1 ? total : limit
}
