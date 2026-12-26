import { callBot } from '../shared/bot'

/** Starts with a sentence: in the conversation the name of whoever asked comes before it. */
export const commandList = (): string => `Write one of these, on a finding or in the conversation:

- \`${callBot('review')}\` reads the current commit again
- \`${callBot('fix')} [what]\` suggests a change for the finding; in the conversation proposes one for each open blocker, or for what you name
- \`${callBot('ignore')} [why]\`, on a finding, dismisses it for the whole repository
- \`${callBot('remember')} [kind]: <note>\` keeps a note for later reviews, about the file or, in the conversation, the repository
- anything else is a question, and is answered

Or react to the comment that raised a finding: 👎 is \`ignore\`, 🚀 is \`fix\`, 😕 asks why.

A reply without a command settles a suggestion. A finding that blocks stays open until a push fixes it, somebody ignores it, or its conversation is resolved.`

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
