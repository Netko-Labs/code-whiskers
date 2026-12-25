/** Read after mount: the server has no storage, and the first paint must match what it sent. */
export function readStoredList(key: string): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]')
    return Array.isArray(stored) ? stored.filter((entry) => typeof entry === 'string') : []
  } catch {
    return []
  }
}

export function keepStoredList(key: string, entries: Iterable<string>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify([...entries]))
  } catch {
    // Private windows can refuse storage; what was chosen still holds for this visit.
  }
}
