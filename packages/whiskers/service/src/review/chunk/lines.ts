import parseDiff from 'parse-diff'

/**
 * Map of file -> line numbers that actually exist on the new side of the diff.
 * GitHub rejects review comments anchored to lines outside the hunks, so
 * findings pointing elsewhere get demoted to the summary.
 */
export function commentableLines(diff: string): Map<string, Set<number>> {
  const map = new Map<string, Set<number>>()
  for (const file of parseDiff(diff)) {
    const name = file.to ?? file.from
    if (!name || name === '/dev/null') continue
    const lines = map.get(name) ?? new Set<number>()
    for (const chunk of file.chunks) {
      for (const change of chunk.changes) {
        if (change.type === 'add') lines.add(change.ln)
        if (change.type === 'normal') lines.add(change.ln2)
      }
    }
    map.set(name, lines)
  }
  return map
}
