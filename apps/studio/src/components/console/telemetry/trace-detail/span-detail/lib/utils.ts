import type { WhiskersSpan } from '@/integrations/whiskers'
import type { SpanFailure } from './types'
import { EXCEPTION_EVENT, STATUS_DESCRIPTION, TOLD_ATTRIBUTES } from './values'

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** The lines of a stack that say where. Most runtimes print the class and the message above them. */
function framesOf(stack: string | undefined, type?: string, message?: string) {
  if (!stack) return undefined
  const told = [type && message && `${type}: ${message}`, message, type]
  const head = told.find((text) => text && (stack === text || stack.startsWith(`${text}\n`)))
  const lines = stack
    .slice(head?.length ?? 0)
    .split('\n')
    .map((line) => line.trimEnd().replaceAll('\t', '  '))
    .filter(Boolean)
  if (lines.length === 0) return undefined
  const margin = Math.min(...lines.map((line) => line.length - line.trimStart().length))
  return lines.map((line) => line.slice(margin))
}

/** What does not fit a line goes on two characters further in than the line began. */
export function hangingIndent(frame: string) {
  const deep = `${Math.max(frame.search(/\S/), 0) + 2}ch`
  return { paddingLeft: deep, textIndent: `-${deep}` }
}

/**
 * Everything the span recorded about why it failed: its exceptions, then its status message unless
 * one of them already says that. A failed span without either is still a failure.
 */
export function failuresOf({ status, attributes, events }: WhiskersSpan): SpanFailure[] {
  const failures: SpanFailure[] = events
    .filter((event) => event.name === EXCEPTION_EVENT)
    .map(({ attributes: said }) => {
      const type = textOf(said['exception.type'])
      const message = textOf(said['exception.message'])
      return {
        type,
        message,
        frames: framesOf(textOf(said['exception.stacktrace']), type, message),
      }
    })
  if (status !== 'error') return failures
  const message = textOf(attributes[STATUS_DESCRIPTION])
  const isSaid = failures.some(
    (failure) => message && [failure.type, failure.message].some((text) => text?.includes(message)),
  )
  if (message && !isSaid) failures.push({ message })
  return failures.length ? failures : [{}]
}

/** What is left to list once the failure, the version and the environment have been told. */
export function plainAttributes({ status, attributes }: WhiskersSpan): Record<string, unknown> {
  const told = status === 'error' ? [...TOLD_ATTRIBUTES, STATUS_DESCRIPTION] : TOLD_ATTRIBUTES
  return Object.fromEntries(Object.entries(attributes).filter(([key]) => !told.includes(key)))
}

export function plainEvents({ events }: WhiskersSpan): WhiskersSpan['events'] {
  return events.filter((event) => event.name !== EXCEPTION_EVENT)
}
