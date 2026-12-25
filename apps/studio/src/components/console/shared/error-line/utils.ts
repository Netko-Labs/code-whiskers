import { LAST_ERROR, PRINTED_ERRORS, PYTHON_TRACE } from './constants'

function printedError(text: string): RegExpExecArray | null | undefined {
  const python = text.lastIndexOf(PYTHON_TRACE)
  if (python >= 0) return LAST_ERROR.exec(text.slice(python))
  const found = PRINTED_ERRORS.map((shape) => shape.exec(text)).filter((match) => match !== null)
  return found.sort((one, other) => one.index - other.index)[0]
}

/** What a pasted stack trace says broke, which is what its issue is called. Other words stay whole. */
export function errorLineOf(text: string): string {
  const { name, message } = printedError(text)?.groups ?? {}
  return [name, message].filter(Boolean).join(': ') || text.trim()
}
