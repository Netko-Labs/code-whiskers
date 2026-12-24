import type {
  WhiskersEventDetail,
  WhiskersEventException,
  WhiskersEventFrame,
} from '@/integrations/whiskers'
import { MINIFIED_COLUMN } from '../constants'
import type { FrameGroup, PathParts, RootCause, SourceLine, StackDepth } from '../types'
import { CAUSED_BY, MINIFIED_NOTE, NO_STACK_NOTE, SCRIPT_ERROR, SCRIPT_ERROR_NOTE } from '../values'
import { firstShown } from './folds'

/** An answer from before the chain was read carries one stack and the message. */
export function errorsOf(event: WhiskersEventDetail): WhiskersEventException[] {
  const { exceptions, frames, message } = event
  if (exceptions.length > 0 || frames.length === 0) return exceptions
  return [
    {
      type: null,
      value: message,
      mechanism: null,
      source: null,
      isHandled: null,
      frames,
      totalFrames: frames.length,
    },
  ]
}

/** The frame a person would open first: ours, or the top one when none is. */
export function placeOf(event: WhiskersEventDetail | undefined): WhiskersEventFrame | undefined {
  const frames = event ? (errorsOf(event).at(0)?.frames ?? []) : []
  return frames.find((frame) => frame.isInApp) ?? frames.at(0)
}

/** The same place to a reader, who is not shown a column where the line itself can be read. */
function isSamePlace(frame: WhiskersEventFrame, other: WhiskersEventFrame | undefined): boolean {
  return (
    frame.file === other?.file &&
    frame.function === other.function &&
    positionOf(frame) === positionOf(other)
  )
}

/** A cause ran inside the call that wrapped it, so their stacks end in the same frames. */
function sharedTail(frames: WhiskersEventFrame[], above: WhiskersEventFrame[]): number {
  const end = [...frames].reverse().findIndex((frame, i) => !isSamePlace(frame, above.at(-1 - i)))
  return end === -1 ? frames.length : end
}

/** Our own frames stand alone; runs of library frames fold, and so does what the error above shows. */
export function frameGroupsOf(
  frames: WhiskersEventFrame[],
  above: WhiskersEventFrame[] = [],
): FrameGroup[] {
  const shared = above.length > 0 ? sharedTail(frames, above) : 0
  const own = frames.slice(0, frames.length - shared)
  const groups: FrameGroup[] = []
  own.forEach((frame, index) => {
    const last = groups.at(-1)
    if (frame.isInApp) groups.push({ kind: 'app', frame, index })
    else if (last?.kind === 'folded') last.frames.push(frame)
    else groups.push({ kind: 'folded', reason: 'library', frames: [frame], index })
  })
  if (shared === 0) return groups
  return [
    ...groups,
    { kind: 'folded', reason: 'shared', frames: frames.slice(own.length), index: own.length },
  ]
}

/** How far down a stack to show at first: to a frame of ours, counting only those. */
export function stackDepth(groups: FrameGroup[], limit: number): StackDepth {
  const own = groups.flatMap((group, index) => (group.kind === 'app' ? [index] : []))
  const first = firstShown(own.length, limit)
  const last = first < own.length ? own[first - 1] : undefined
  const shown = last === undefined ? groups.length : last + 1
  const deeper = groups
    .slice(shown)
    .reduce((sum, group) => sum + (group.kind === 'app' ? 1 : group.frames.length), 0)
  return { shown, deeper }
}

export function splitPath(file: string): PathParts {
  const start = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')) + 1
  return { directory: file.slice(0, start), name: file.slice(start) }
}

/** SDKs write `?` or `<anonymous>` for a function they cannot name. */
export function functionOf(frame: WhiskersEventFrame): string | null {
  return ['?', '<anonymous>', ''].includes(frame.function) ? null : frame.function
}

/** A column only helps where a line holds a whole file: in a bundle nobody sent the source of. */
export function positionOf(frame: WhiskersEventFrame): string {
  const parts = frame.context === null ? [frame.line, frame.column] : [frame.line]
  return parts
    .filter((part) => part !== null)
    .map((part) => `:${part}`)
    .join('')
}

const indentOf = (line: string) => line.length - line.trimStart().length

/** The failing line and what the SDK sent around it, moved left by the indent they all have. */
export function sourceLinesOf(frame: WhiskersEventFrame): SourceLine[] {
  if (frame.context === null) return []
  const hit = frame.preContext.length
  const lines = [...frame.preContext, frame.context, ...frame.postContext]
  const indent = Math.min(...lines.filter((line) => line.trim()).map(indentOf))
  const firstNumber = frame.line === null ? null : frame.line - hit
  const source = lines.map((text, index) => ({
    number: firstNumber === null ? null : firstNumber + index,
    text: text.slice(Number.isFinite(indent) ? indent : 0),
    isHit: index === hit,
  }))
  const isKept = ({ text, isHit }: SourceLine) => isHit || text.trim() !== ''
  const blankAfter = [...source].reverse().findIndex(isKept)
  return source.slice(source.findIndex(isKept), source.length - blankAfter)
}

function frameText(frame: WhiskersEventFrame): string {
  const place = [frame.file, frame.line, frame.column].filter((part) => part !== null).join(':')
  const name = functionOf(frame)
  return name ? `    at ${name} (${place})` : `    at ${place}`
}

export function headlineOf(error: WhiskersEventException, message: string): string {
  return [error.type, error.value].filter(Boolean).join(': ') || message
}

function isMinified(frame: WhiskersEventFrame): boolean {
  return frame.context === null && (frame.column ?? 0) > MINIFIED_COLUMN
}

/** Why the pane cannot point at a line of source, when an error should have one. */
export function stackNoteOf(errors: WhiskersEventException[], message: string): string | null {
  const frames = errors.flatMap((error) => error.frames)
  if (frames.length > 0) return frames.some(isMinified) ? MINIFIED_NOTE : null
  if (message.endsWith(SCRIPT_ERROR)) return SCRIPT_ERROR_NOTE
  return errors.length > 0 ? NO_STACK_NOTE : null
}

/** `errors[0]` is one of several an error holds; everything else is what led to it. */
export function linkOf(error: WhiskersEventException): string {
  return /\[\d+\]$/.test(error.source ?? '') ? 'One of its errors' : CAUSED_BY
}

/** The element of an error in the stack, for what links to it. */
export function errorId(index: number): string {
  return `error-${index}`
}

/** Where the chain of causes ends, when the title is only the last error to wrap it. */
export function rootCauseOf(errors: WhiskersEventException[]): RootCause | null {
  const causes = errors.slice(1)
  const error = causes.at(-1)
  if (!error || causes.some((cause) => linkOf(cause) !== CAUSED_BY)) return null
  return { error, index: causes.length }
}

/** The way a runtime prints it, to paste into an editor, a chat or an agent. */
export function stackText(errors: WhiskersEventException[], message: string): string {
  return errors
    .map((error, index) => {
      const link = index === 0 ? '' : `${linkOf(error)}: `
      return [`${link}${headlineOf(error, message)}`, ...error.frames.map(frameText)].join('\n')
    })
    .join('\n')
}
