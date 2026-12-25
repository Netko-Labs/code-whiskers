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

export const runAgainHint = (): string =>
  `Comment \`${callBot('review')}\`, or press Re-run on the check, to review this push again.`
