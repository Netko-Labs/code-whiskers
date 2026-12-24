import type { EventException, EventFrame } from '../types'
import { MAX_EXCEPTIONS, MAX_FRAMES } from './constants'
import { lines, list, obj, str } from './loose'
import { readable } from './readable'
import type { Loose } from './types'

function toFrame(raw: unknown): EventFrame {
  const frame = obj(raw)
  const isInApp = frame.in_app !== false && !String(frame.filename ?? '').includes('node_modules')
  return {
    file: str(frame.filename) ?? str(frame.abs_path) ?? str(frame.module) ?? '<unknown>',
    function: str(frame.function) ?? '<anonymous>',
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
  const frames = list(obj(stacktrace).frames)
  return {
    frames: frames.slice(-MAX_FRAMES).reverse().map(toFrame),
    totalFrames: frames.length,
  }
}

/** A plain message with a stack: SDKs put it on the thread that was running, or on the event. */
function messageStackOf(event: Loose) {
  const threads = list(event.threads).map(obj)
  const running = threads.find((thread) => thread.crashed || thread.current) ?? threads.at(0)
  return stackOf(running?.stacktrace ?? event.stacktrace)
}

/** The thrown error first, then what caused it, each with its own stack. */
export function exceptionsOf(event: Loose): EventException[] {
  const sent = list(event.exception).map(obj)
  if (sent.length === 0) {
    const stack = messageStackOf(event)
    return stack.totalFrames === 0
      ? []
      : [{ type: null, value: null, mechanism: null, source: null, isHandled: null, ...stack }]
  }
  return sent
    .slice(-MAX_EXCEPTIONS)
    .reverse()
    .map((exception) => {
      const mechanism = obj(exception.mechanism)
      return {
        type: str(exception.type),
        value: str(exception.value),
        mechanism: str(mechanism.type),
        source: str(mechanism.source),
        isHandled: typeof mechanism.handled === 'boolean' ? mechanism.handled : null,
        ...stackOf(exception.stacktrace),
      }
    })
}
