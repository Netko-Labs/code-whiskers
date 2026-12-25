import { callBot } from '../shared/bot'

export const rememberUsage = (): string =>
  `Say what to remember: \`${callBot('remember')} rule: money is integer cents\`. Kinds: rule, preference, dont-flag, context (the default), lesson.`

export const ignoreOutsideThread = (): string =>
  `Reply \`${callBot('ignore')}\` on one of my review comments to dismiss that finding.`

export const broughtBack = (): string =>
  `Not dismissed: somebody brought this finding back in CodeWhiskers after that was written. To dismiss it now, ask again with \`${callBot('ignore')}\`.`

export function answerSystem(): string {
  return `You are CodeWhiskers, the reviewer on this pull request. A
maintainer mentioned you with a question. Answer it from the evidence given — the finding,
the file excerpt or the changes. Lead with the location or the fact, then the reasoning, in at
most 120 words of markdown. Of a large pull request you see a part: never say that something
is not in it when a file you were not shown may hold it; name that file. If the finding was
wrong, say so plainly and add that replying "${callBot('ignore')}" on the thread stops it
being raised again. Say "will" when it will and "may" when it may. No first person, no
"I noticed", no emoji, no exclamation marks.`
}
