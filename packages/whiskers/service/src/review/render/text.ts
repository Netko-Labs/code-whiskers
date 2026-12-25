import { callBot } from '../../shared/bot'
import { inert } from './inert'

export function collapsed(summary: string, content: string): string {
  return `<details>\n<summary>${summary}</summary>\n\n${content}\n\n</details>`
}

export function quote(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}

/** Any text as one item of a list. */
export function bullet(text: string): string {
  return `- ${inert(text.replace(/\s+/g, ' ').trim())}`
}

/** On a push of a paused repository, where the branch requires the check. */
export const pausedNote = (): string =>
  `Nobody read this commit: reviews are paused for this repository. The branch requires this check, so it passes and holds no merge.\n\nOnce reviews are resumed, press Re-run, comment \`${callBot('review')}\` or push to have it read. Until somebody does, the check stays as it is.`

/** On a commit whose second review a pause ended. */
export const heldNote = (): string =>
  'An earlier review of this commit did not clear it for a merge, so its check does not pass.'

export const runAgainHint = (): string =>
  `Comment \`${callBot('review')}\`, or press Re-run on the check, to review this push again.`
