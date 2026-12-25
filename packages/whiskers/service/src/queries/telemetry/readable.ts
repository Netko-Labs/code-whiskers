import type { LogLine, Span } from '@code-whiskers/whiskers-domain'
import {
  CREDENTIAL_NAME,
  HIDDEN,
  PAYMENT_NAME,
  withoutCards,
  withoutCredentials,
} from '../../shared/credentials'
import type { Attributes } from './types'

/** `db.password` or `card: { number }`: what a value is called takes every name above it. */
function readableValue(name: string, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((entry) => readableValue(name, entry))
  if (value && typeof value === 'object') return readableAttributes(value, `${name}_`)
  if (value && PAYMENT_NAME.test(name)) return HIDDEN
  if (typeof value === 'number') return withoutCards(`${value}`) === HIDDEN ? HIDDEN : value
  if (typeof value !== 'string') return value
  return value && CREDENTIAL_NAME.test(name) ? HIDDEN : withoutCredentials(value)
}

const readableAttributes = (attributes: object, above = ''): Attributes =>
  Object.fromEntries(
    Object.entries(attributes).map(([name, value]) => [
      name,
      readableValue(above + name.replaceAll('.', '_'), value),
    ]),
  )

/** As it was sent, minus what opens something: the database keeps that, a reader needs only its name. */
export const readableLine = (line: LogLine): LogLine => ({
  ...line,
  message: withoutCredentials(line.message),
  attributes: readableAttributes(line.attributes),
})

export const readableSpan = <T extends Span>(span: T): T => ({
  ...span,
  name: withoutCredentials(span.name),
  attributes: readableAttributes(span.attributes),
  events: span.events.map((event) => ({
    ...event,
    attributes: readableAttributes(event.attributes),
  })),
})
