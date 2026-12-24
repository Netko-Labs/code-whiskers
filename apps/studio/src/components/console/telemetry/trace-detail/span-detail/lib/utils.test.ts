import { describe, expect, test } from 'bun:test'
import type { WhiskersSpan } from '@/integrations/whiskers'
import { failuresOf, hangingIndent, plainAttributes, plainEvents } from './utils'

const span = (patch: Partial<WhiskersSpan>): WhiskersSpan => ({
  spanId: 'a',
  parentSpanId: null,
  service: 'payments',
  name: 'charge',
  kind: 3,
  status: 'error',
  startTime: new Date(0),
  durationMs: 10,
  environment: null,
  version: null,
  attributes: {},
  events: [],
  ...patch,
})

const exception = (attributes: Record<string, unknown>) => ({
  name: 'exception',
  timestamp: new Date(5),
  attributes,
})

describe('failuresOf', () => {
  test('an exception with its class, message and stack', () => {
    const failed = span({
      events: [
        exception({
          'exception.type': 'CardDeclined',
          'exception.message': 'insufficient funds',
          'exception.stacktrace': 'CardDeclined: insufficient funds\n    at charge (pay.ts:9)\n',
        }),
      ],
      attributes: { 'otel.status_description': 'insufficient funds' },
    })
    expect(failuresOf(failed)).toEqual([
      { type: 'CardDeclined', message: 'insufficient funds', frames: ['at charge (pay.ts:9)'] },
    ])
  })

  test('a stack keeps its shape, and its first line when that says something else', () => {
    const framesOf = (stacktrace: string) => {
      const [failure] = failuresOf(
        span({
          events: [
            exception({
              'exception.type': 'ValueError',
              'exception.message': 'no rate',
              'exception.stacktrace': stacktrace,
            }),
          ],
        }),
      )
      return failure?.frames
    }
    expect(
      framesOf('Traceback:\n  File "tax.py", line 3\n    quote()\nValueError: no rate'),
    ).toEqual(['Traceback:', '  File "tax.py", line 3', '    quote()', 'ValueError: no rate'])
    expect(
      framesOf('ValueError: no rate for BR\n\tat quote\nCaused by: Timeout\n\tat fetch'),
    ).toEqual(['ValueError: no rate for BR', '  at quote', 'Caused by: Timeout', '  at fetch'])
    expect(framesOf('ValueError: no rate')).toBeUndefined()
  })

  test('the status message when it says something the exception does not', () => {
    const failed = span({
      events: [exception({ 'exception.type': 'Error', 'exception.message': 'boom' })],
      attributes: { 'otel.status_description': 'gave up after 3 tries' },
    })
    expect(failuresOf(failed).map((failure) => failure.message)).toEqual([
      'boom',
      'gave up after 3 tries',
    ])
  })

  test('a status message that only repeats the class is not a second reason', () => {
    const failed = span({
      events: [exception({ 'exception.type': 'RatesUnavailable', 'exception.message': 'no rate' })],
      attributes: { 'otel.status_description': 'RatesUnavailable' },
    })
    expect(failuresOf(failed)).toHaveLength(1)
  })

  test('a failure without a reason is still one, a caught exception on a fine span is told', () => {
    expect(failuresOf(span({}))).toEqual([{}])
    expect(failuresOf(span({ status: 'ok' }))).toEqual([])
    expect(
      failuresOf(span({ status: 'unset', events: [exception({ 'exception.type': 'Retry' })] })),
    ).toHaveLength(1)
  })
})

test('a frame that is cut goes on further in than it began', () => {
  expect(hangingIndent('at quote (tax.ts:88)').paddingLeft).toBe('2ch')
  expect(hangingIndent('    quote()')).toEqual({ paddingLeft: '6ch', textIndent: '-6ch' })
})

test('what the failure told is not listed again', () => {
  const failed = span({
    attributes: { 'otel.status_description': 'boom', 'db.system': 'postgres' },
    events: [exception({}), { name: 'retry', timestamp: new Date(1), attributes: {} }],
  })
  expect(plainAttributes(failed)).toEqual({ 'db.system': 'postgres' })
  expect(plainEvents(failed).map((event) => event.name)).toEqual(['retry'])
})

test('nor is what stands among the facts of the span', () => {
  const attributes = { 'service.version': '2.1.0', 'deployment.environment.name': 'production' }
  expect(plainAttributes(span({ status: 'ok', attributes: { ...attributes, retry: 1 } }))).toEqual({
    retry: 1,
  })
})
