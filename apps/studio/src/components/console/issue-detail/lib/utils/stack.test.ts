import { describe, expect, test } from 'bun:test'
import type { WhiskersEventException, WhiskersEventFrame } from '@/integrations/whiskers'
import {
  errorsOf,
  frameGroupsOf,
  functionOf,
  linkOf,
  placeOf,
  positionOf,
  rootCauseOf,
  sourceLinesOf,
  splitPath,
  stackDepth,
  stackNoteOf,
  stackText,
} from './stack'
import { eventWith, frame } from './test-fixtures'

const error = (
  type: string,
  frames: WhiskersEventFrame[],
  source: string | null = null,
): WhiskersEventException => ({
  type,
  value: `${type} happened`,
  mechanism: null,
  source,
  isHandled: null,
  frames,
  totalFrames: frames.length,
})

describe('frameGroupsOf', () => {
  test('our frames stand alone, a run of library frames folds into one', () => {
    const groups = frameGroupsOf([
      frame('a'),
      frame('lib1', { isInApp: false }),
      frame('lib2', { isInApp: false }),
      frame('b'),
      frame('lib3', { isInApp: false }),
    ])
    expect(groups.map((group) => group.kind)).toEqual(['app', 'folded', 'app', 'folded'])
    expect(groups[1]).toMatchObject({ reason: 'library', frames: [{}, {}] })
  })

  test('a cause folds the frames the error above already showed', () => {
    const above = [frame('createOrder', { line: 22 }), frame('handler'), frame('main')]
    const cause = [
      frame('insertOrder'),
      frame('createOrder', { line: 20 }),
      frame('handler'),
      frame('main'),
    ]
    const groups = frameGroupsOf(cause, above)
    expect(groups.map((group) => group.kind)).toEqual(['app', 'app', 'folded'])
    expect(groups[2]).toMatchObject({
      reason: 'shared',
      frames: [{ function: 'handler' }, { function: 'main' }],
    })
  })

  test('errors made on one line show that line once', () => {
    const at = (column: number) => [
      frame('?', { line: 30, column, context: 'new AggregateError(' }),
    ]
    expect(frameGroupsOf(at(45), at(25))).toMatchObject([{ kind: 'folded', reason: 'shared' }])
  })

  test('in a bundle the line says nothing, so another column is another place', () => {
    const at = (column: number) => [frame('Rn', { line: 2, column })]
    expect(frameGroupsOf(at(45), at(25))).toMatchObject([{ kind: 'app' }])
  })
})

describe('stackDepth', () => {
  const recursion = (count: number) =>
    Array.from({ length: count }, (_, index) => [
      frame(`walk${index}`),
      frame('lib', { isInApp: false }),
    ]).flat()

  test('fifty of our frames show the first ones, down to one of ours, and count the rest', () => {
    const groups = frameGroupsOf(recursion(25))
    expect(stackDepth(groups, 8)).toEqual({ shown: 15, deeper: 35 })
    expect(groups[14]).toMatchObject({ kind: 'app' })
  })

  test('a short stack, or one with nothing of ours in it, is shown whole', () => {
    expect(stackDepth(frameGroupsOf(recursion(9)), 8)).toEqual({ shown: 18, deeper: 0 })
    expect(stackDepth(frameGroupsOf([frame('lib', { isInApp: false })]), 8).deeper).toBe(0)
  })
})

describe('stackNoteOf', () => {
  const thrown = (...frames: WhiskersEventFrame[]) => [error('TypeError', frames)]

  test('a line no person would write is a build, and the reader hears why it is unreadable', () => {
    const inBundle = frame('Rn', { line: 2, column: 48_211 })
    expect(stackNoteOf(thrown(inBundle), 'boom')).toContain('minified build')
  })

  test('source the SDK sent, or a line of normal length, needs no word', () => {
    const withSource = frame('Rn', { line: 2, column: 48_211, context: 'const a = b.c' })
    expect(stackNoteOf(thrown(withSource), 'boom')).toBeNull()
    expect(stackNoteOf(thrown(frame('ours', { line: 2, column: 45 })), 'boom')).toBeNull()
  })

  test('no frames at all says so, and a script from elsewhere says what to do', () => {
    expect(stackNoteOf([error('Error', [])], 'boom')).toContain('No stack trace')
    expect(stackNoteOf([], 'Script error.')).toContain('crossorigin')
  })

  test('a plain message never had a stack to miss', () => {
    expect(stackNoteOf([], 'Inventory sync is behind')).toBeNull()
  })
})

describe('placeOf', () => {
  test('ours before a library’s, even when the library threw', () => {
    const event = eventWith({
      exceptions: [error('Boom', [frame('lib', { isInApp: false }), frame('ours')])],
    })
    expect(placeOf(event)?.function).toBe('ours')
  })

  test('a stack without a frame of ours has the top one, no stack has none', () => {
    const lib = frame('lib', { isInApp: false })
    expect(placeOf(eventWith({ exceptions: [error('Boom', [lib])] }))?.function).toBe('lib')
    expect(placeOf(eventWith({ exceptions: [error('Script error', [])] }))).toBeUndefined()
    expect(placeOf(undefined)).toBeUndefined()
  })
})

describe('sourceLinesOf', () => {
  test('lines are numbered around the failing one, without the indent they share', () => {
    const lines = sourceLinesOf(
      frame('createOrder', {
        line: 22,
        preContext: ['', '    try {', '      return await insert(order)'],
        context: '      throw new OrderError(cause)',
        postContext: ['    }', ''],
      }),
    )
    expect(lines).toEqual([
      { number: 20, text: 'try {', isHit: false },
      { number: 21, text: '  return await insert(order)', isHit: false },
      { number: 22, text: '  throw new OrderError(cause)', isHit: true },
      { number: 23, text: '}', isHit: false },
    ])
  })

  test('no source sent, no lines', () => {
    expect(sourceLinesOf(frame('Rn'))).toEqual([])
  })
})

describe('where a frame is', () => {
  test('folders apart from the file, for paths, URLs and Windows', () => {
    expect(splitPath('/app/src/orders.mjs')).toEqual({
      directory: '/app/src/',
      name: 'orders.mjs',
    })
    expect(splitPath('https://shop.dev/assets/index-Bk.js').name).toBe('index-Bk.js')
    expect(splitPath('C:\\app\\Orders.cs').name).toBe('Orders.cs')
    expect(splitPath('worker.py')).toEqual({ directory: '', name: 'worker.py' })
  })

  test('the column shows only where the source did not come along', () => {
    expect(positionOf(frame('Rn', { line: 2, column: 47_021 }))).toBe(':2:47021')
    expect(positionOf(frame('createOrder', { line: 22, column: 11, context: 'x' }))).toBe(':22')
    expect(positionOf(frame('main', { line: null, column: null }))).toBe('')
  })

  test('a function the SDK could not name is left out', () => {
    expect(functionOf(frame('?'))).toBeNull()
    expect(functionOf(frame('<module>'))).toBe('<module>')
  })
})

describe('errorsOf', () => {
  test('an answer without the chain still reads as one error', () => {
    const errors = errorsOf(eventWith({ message: 'Boom', frames: [frame('ours')] }))
    expect(errors).toMatchObject([{ type: null, value: 'Boom', totalFrames: 1 }])
  })

  test('a message without a stack has none', () => {
    expect(errorsOf(eventWith({ message: 'Queue is slow' }))).toEqual([])
  })
})

describe('the chain in words', () => {
  test('errors held together are not each other’s cause', () => {
    expect(linkOf(error('Error', [], 'cause'))).toBe('Caused by')
    expect(linkOf(error('Error', [], 'errors[1]'))).toBe('One of its errors')
    expect(linkOf(error('Error', []))).toBe('Caused by')
  })

  test('the last cause is what started it, unless the error holds several', () => {
    const wrapper = error('OrderError', [])
    const root = error('PostgresError', [], 'cause')
    expect(rootCauseOf([wrapper, error('Error', [], 'cause'), root])).toEqual({
      error: root,
      index: 2,
    })
    expect(rootCauseOf([wrapper])).toBeNull()
    expect(rootCauseOf([])).toBeNull()
    expect(rootCauseOf([wrapper, error('Error', [], 'errors[0]'), root])).toBeNull()
  })

  test('copied, it reads as the runtime printed it', () => {
    const place = { file: '/app/src/orders.mjs', line: 22, column: 11 }
    expect(
      stackText(
        [
          error('OrderError', [frame('createOrder', place), frame('?', { ...place, line: 3 })]),
          error(
            'PostgresError',
            [frame('send', { file: 'db.ts', line: 7, column: null })],
            'cause',
          ),
        ],
        'unused',
      ),
    ).toBe(
      [
        'OrderError: OrderError happened',
        '    at createOrder (/app/src/orders.mjs:22:11)',
        '    at /app/src/orders.mjs:3:11',
        'Caused by: PostgresError: PostgresError happened',
        '    at send (db.ts:7)',
      ].join('\n'),
    )
  })
})
