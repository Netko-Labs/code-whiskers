/** Agents send short shas, GitHub sends whole ones. */
export function isSameCommit(a: string, b: string): boolean {
  const [short = '', long = ''] = [a.toLowerCase(), b.toLowerCase()].sort(
    (x, y) => x.length - y.length,
  )
  return short.length > 0 && long.startsWith(short)
}
