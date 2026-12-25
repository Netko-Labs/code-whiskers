import { upperFirst } from '@/shared/letter-case'
import type { WorkerNeed } from './types'

/** One that already stands in backticks is left alone. */
const VARIABLE_NAME = /(?<!`)\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g

/** What the worker says is wrong, as a sentence for `CodeText`: names of variables are evidence. */
export function workerSentence(text: string): string {
  const said = text.trim()
  const ended = /[.!?…]$/.test(said) ? said : `${said}.`
  return upperFirst(ended).replace(VARIABLE_NAME, '`$&`')
}

/** "What is missing — what fails without it"; with no second half it is the reviews that fail. */
export function needOf(text: string): WorkerNeed {
  const [missing = text, consequence = 'reviews fail without it'] = text.split(' — ')
  return { missing, consequence, isForReviews: consequence.startsWith('reviews') }
}
