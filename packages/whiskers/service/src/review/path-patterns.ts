/**
 * A glob that begins with `!` is every other file, so here one is only a letter of the name. What is
 * in brackets or braces is also what it says: a path like `app/[slug]/page.tsx` is listed as it is.
 */
function matches(file: string, pattern: string): boolean {
  const path = pattern.replace(/^\//, '').replace(/\/$/, '/**').replace(/^!/, '\\!')
  const name = pattern.includes('/') ? file : file.slice(file.lastIndexOf('/') + 1)
  const asWritten = path.replace(/[[\]{}]/g, '\\$&')
  return new Bun.Glob(path).match(name) || new Bun.Glob(asWritten).match(name)
}

const decisiveFor = (file: string, patterns: readonly string[]): string | undefined =>
  patterns.findLast((pattern) => matches(file, pattern.replace(/^!/, '')))

/**
 * What a repository's list says of a file, as in .gitignore: without a slash a pattern is a file's
 * name in any folder (`*.md`), with one it counts from the root, `/docs/**` like `docs/**`, and
 * `docs/` is everything in that folder. The last one that matches decides, and `!` in front takes the
 * file out again. Undefined when none matches: the list says nothing of it.
 */
export function isListed(file: string, patterns: readonly string[]): boolean | undefined {
  const decisive = decisiveFor(file, patterns)
  return decisive === undefined ? undefined : !decisive.startsWith('!')
}

/** The part of a list that takes in some of these files, and none but those the whole takes in. */
export function decidingOn(files: string[], patterns: readonly string[]): string[] {
  const takingIn = patterns.filter((pattern) => !pattern.startsWith('!'))
  const deciding = new Set(
    files.filter((file) => isListed(file, takingIn)).map((file) => decisiveFor(file, patterns)),
  )
  return patterns.filter((pattern) => deciding.has(pattern))
}
