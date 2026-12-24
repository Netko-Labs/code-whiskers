import type { SplitComment } from './types'

/**
 * What a comment says, and the marks hidden at its very end. Further up the same characters are code
 * or somebody's words, so what the bot passes on is cut to `said` before it adds a mark of its own.
 */
export function splitHidden(body: string): SplitComment {
  let said = body.trimEnd()
  let hidden = ''
  while (said.endsWith('-->')) {
    const start = said.lastIndexOf('<!--')
    if (start === -1 || said.indexOf('-->', start) !== said.length - 3) break
    hidden = `${said.slice(start)}${hidden}`
    said = said.slice(0, start).trimEnd()
  }
  return { said, hidden }
}
