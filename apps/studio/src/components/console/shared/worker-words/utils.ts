const VARIABLE_NAME = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g

/** What the worker says is wrong, as a sentence for `CodeText`: names of variables are evidence. */
export function workerSentence(text: string): string {
  const trimmed = text.trim().replace(/\.$/, '')
  const said = `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}.`
  return said.replace(VARIABLE_NAME, '`$&`')
}
