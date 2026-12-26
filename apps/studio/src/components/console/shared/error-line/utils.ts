import {
  ERROR_GROUP,
  LAST_ERROR,
  LAST_RAISED,
  PRINTED_ERRORS,
  PYTHON_FRAME,
  PYTHON_TRACE,
} from './constants'

function printedError(text: string): RegExpExecArray | null | undefined {
  const python = text.lastIndexOf(PYTHON_TRACE)
  if (python >= 0) {
    const trace = text.slice(python)
    const lastFrame = trace.slice(trace.lastIndexOf(PYTHON_FRAME))
    return ERROR_GROUP.exec(text) ?? LAST_ERROR.exec(trace) ?? LAST_RAISED.exec(lastFrame)
  }
  const found = PRINTED_ERRORS.map((shape) => shape.exec(text)).filter((match) => match !== null)
  return found.sort((one, other) => one.index - other.index)[0]
}

/** What a pasted stack trace says broke, which is what its issue is called. Other words stay whole. */
export function errorLineOf(text: string): string {
  const { name, message } = printedError(text)?.groups ?? {}
  return [name, message].filter(Boolean).join(': ') || text.trim()
}
