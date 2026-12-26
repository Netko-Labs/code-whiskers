import {
  ERROR_GROUP,
  GROUP_TRACE,
  IN_A_GROUP,
  LAST_ERROR,
  LAST_RAISED,
  PRINTED_ERRORS,
  PYTHON_FRAME,
  PYTHON_TRACE,
} from './constants'

/** The error raised last ends the text, unless it is a group: the errors in it come after it. */
function pythonError(text: string, start: number): RegExpExecArray | null {
  const before = text.slice(0, start)
  const isGroup = IN_A_GROUP.some((sign) => before.endsWith(sign))
  const group = isGroup && ERROR_GROUP.exec(text.slice(Math.max(text.lastIndexOf(GROUP_TRACE), 0)))
  const trace = text.slice(start)
  const lastFrame = trace.slice(trace.lastIndexOf(PYTHON_FRAME))
  return group || LAST_ERROR.exec(trace) || LAST_RAISED.exec(lastFrame)
}

function printedError(text: string): RegExpExecArray | null | undefined {
  const python = text.lastIndexOf(PYTHON_TRACE)
  if (python >= 0) return pythonError(text, python)
  const found = PRINTED_ERRORS.map((shape) => shape.exec(text)).filter((match) => match !== null)
  return found.sort((one, other) => one.index - other.index)[0]
}

/** What a pasted stack trace says broke, which is what its issue is called. Other words stay whole. */
export function errorLineOf(text: string): string {
  const { name, message } = printedError(text)?.groups ?? {}
  return [name, message].filter(Boolean).join(': ') || text.trim()
}
