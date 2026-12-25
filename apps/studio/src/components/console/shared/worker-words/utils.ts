import { upperFirst } from '@/shared/letter-case'

/** One that already stands in backticks is left alone. */
const VARIABLE_NAME = /(?<!`)\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g

/** What the worker says is wrong, as a sentence for `CodeText`: names of variables are evidence. */
export function workerSentence(text: string): string {
  const said = text.trim()
  const ended = /[.!?…]$/.test(said) ? said : `${said}.`
  return upperFirst(ended).replace(VARIABLE_NAME, '`$&`')
}
