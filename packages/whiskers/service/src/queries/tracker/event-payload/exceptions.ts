import { ownFramesOf, stackBesideOf } from '../../../tracker'
import type { EventException, EventFrame } from '../types'
import { MAX_EXCEPTIONS, MAX_FRAMES } from './constants'
import { lines, list, obj, str } from './loose'
import { readable, readableText } from './readable'
import type { Loose } from './types'

/** A native frame without its debug files names the library it was in, and an address. */
const libraryOf = (frame: Loose) => str(frame.package)?.split(/[\\/]/).at(-1)

function toFrame(frame: Loose, isInApp: boolean): EventFrame {
  return {
    file:
      str(frame.filename) ??
      str(frame.abs_path) ??
      str(frame.module) ??
      libraryOf(frame) ??
      '<unknown>',
    function: str(frame.function) ?? str(frame.instruction_addr) ?? '<anonymous>',
    line: typeof frame.lineno === 'number' ? frame.lineno : null,
    column: typeof frame.colno === 'number' ? frame.colno : null,
    isInApp,
    context: str(frame.context_line),
    preContext: lines(frame.pre_context),
    postContext: lines(frame.post_context),
    variables: isInApp ? readable(frame.vars) : null,
  }
}

/** Sentry sends frames oldest first; a reader wants the throwing frame on top. */
function stackOf(stacktrace: unknown): Pick<EventException, 'frames' | 'totalFrames'> {
  const frames = list(obj(stacktrace).frames).map(obj)
  const own = new Set(ownFramesOf(frames))
  return {
    frames: frames
      .slice(-MAX_FRAMES)
      .reverse()
      .map((frame) => toFrame(frame, own.has(frame))),
    totalFrames: frames.length,
  }
}

/** The thrown error first, then what caused it, each with its own stack. */
export function exceptionsOf(event: Loose): EventException[] {
  const sent = list(event.exception).map(obj)
  if (sent.length === 0) {
    const stack = stackOf(stackBesideOf(event))
    return stack.totalFrames === 0
      ? []
      : [{ type: null, value: null, mechanism: null, source: null, isHandled: null, ...stack }]
  }
  return sent
    .slice(-MAX_EXCEPTIONS)
    .reverse()
    .map((exception, depth) => {
      const mechanism = obj(exception.mechanism)
      const own = stackOf(exception.stacktrace)
      return {
        type: str(exception.type),
        value: readableText(exception.value),
        mechanism: str(mechanism.type),
        source: str(mechanism.source),
        isHandled: typeof mechanism.handled === 'boolean' ? mechanism.handled : null,
        ...(depth === 0 && own.totalFrames === 0 ? stackOf(stackBesideOf(event)) : own),
      }
    })
}
