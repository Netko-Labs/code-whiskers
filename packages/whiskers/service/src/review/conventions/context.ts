import { fitText, shareByNeed } from '../long-text'
import { BUDGET_CHARS } from './constants'
import type { ConventionFile, ConventionsContext, LeftOut } from './types'

/**
 * Every file gets what it needs while there is room, a short one handing the rest on. Of one that
 * is too long, the sections about the changed files come first; `left` says what is missing.
 */
export function buildConventionsContext(
  files: ConventionFile[],
  changedFiles: string[],
): ConventionsContext {
  const read = files.flatMap(({ path, content }) =>
    content ? [{ path, body: content.trim() }] : [],
  )
  const left: LeftOut[] = files
    .filter(({ content }) => content === null)
    .map(({ path }) => ({ path, sections: [] }))
  if (read.length === 0) return { text: '', left }

  const shares = shareByNeed(
    read.map(({ body }) => body.length),
    BUDGET_CHARS,
  )
  const blocks = read.map(({ path, body }, at) => {
    const fitted = fitText(body, shares[at] ?? 0, changedFiles)
    if (fitted.left.length > 0) left.push({ path, sections: fitted.left })
    return `### ${path}\n${fitted.text}`
  })
  return {
    text: `## Project conventions — this repository's CLAUDE.md / AGENTS.md

Review the diff against these. A clear violation in a changed line is a finding with category
"convention"; cite the rule in one clause. Code that follows them is correct — never flag it.

${blocks.join('\n\n')}`,
    left,
  }
}
