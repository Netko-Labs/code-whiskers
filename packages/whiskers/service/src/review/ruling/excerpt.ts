import { numberedExcerpt } from '../../shared/source'
import { CONTEXT_STEPS, MAX_FILE_CHARS, NEARBY_LINES } from './constants'

function windowOn(source: string, line: number, room: number): string {
  const views = CONTEXT_STEPS.map((context) => numberedExcerpt(source, line, line, context))
  return views.find((view) => view.length <= room) ?? (views.at(-1) ?? '').slice(0, room)
}

/** A file with its line numbers: whole when it is short enough, else around `lines`. */
export function excerptOf(source: string, lines: number[], room = MAX_FILE_CHARS): string {
  const count = source.split('\n').length
  const whole = numberedExcerpt(source, 1, count)
  if (whole.length <= room) return whole
  const inFile = lines.filter((line) => line >= 1 && line <= count)
  const apart = inFile.filter(
    (line, at) => !inFile.slice(0, at).some((other) => Math.abs(other - line) <= NEARBY_LINES),
  )
  const shown = apart.length > 0 ? apart : [1]
  return shown.map((line) => windowOn(source, line, Math.floor(room / shown.length))).join('\n…\n')
}
