import { describe, expect, test } from 'bun:test'
import { SentryEventSchema } from '@code-whiskers/whiskers-domain'
import { normalizeEvent } from '../src/queries/tracker'
import { eventCulpritOf, fingerprintOf } from '../src/tracker'

describe('an error as iOS sends it', () => {
  const native = (library: string, address: string, isInApp: boolean) => ({
    package: `/private/var/containers/Bundle/Application/3F2A/Shop.app/${library}`,
    instruction_addr: address,
    in_app: isInApp,
  })
  const threads = {
    values: [
      { id: 0, stacktrace: { frames: [native('CFNetwork', '0x18f0', false)] } },
      {
        id: 1,
        current: true,
        stacktrace: {
          frames: [native('UIKitCore', '0x18e0', false), native('Shop', '0x104a3c2f8', true)],
        },
      },
    ],
  }
  const values = [
    { type: 'NSPOSIXErrorDomain', value: 'Code: 61' },
    { type: 'NSURLErrorDomain', value: 'Code: -1004' },
  ]

  test('has the stack of the thread that reported it, its cause none', () => {
    const { exceptions } = normalizeEvent({ exception: { values }, threads })
    expect(exceptions.map(({ frames }) => frames.length)).toEqual([2, 0])
    expect(exceptions[0]?.frames[0]).toMatchObject({
      file: 'Shop',
      function: '0x104a3c2f8',
      isInApp: true,
    })
  })

  test('keeps a stack of its own', () => {
    const [cause, thrown] = values
    const own = { frames: [{ filename: '/app/src/cart.ts', function: 'total' }] }
    const { exceptions } = normalizeEvent({
      exception: { values: [cause, { ...thrown, stacktrace: own }] },
      threads,
    })
    expect(exceptions[0]?.frames).toMatchObject([{ file: '/app/src/cart.ts' }])
  })
})

/** .NET puts the stack of whoever reported it on the thread, and Rust of an error it was handed. */
describe('what was reported and never thrown', () => {
  const stackOf = (fn: string) => {
    return { frames: [{ in_app: true, function: fn, filename: 'Jobs.cs' }] }
  }
  const threads = {
    values: [{ stacktrace: stackOf('Wait') }, { current: true, stacktrace: stackOf('Run') }],
  }

  test.each([
    ['an error', { exception: { values: [{ type: 'System.Exception', value: 'late' }] } }],
    ['a message', { message: 'late' }],
  ])('%s says where, in the list as on its page, and stays one issue', (_, said) => {
    const event = SentryEventSchema.parse({ ...said, threads })
    expect(eventCulpritOf(event)).toBe('Jobs.cs:Run')
    expect(normalizeEvent(event).frames).toMatchObject([{ file: 'Jobs.cs', function: 'Run' }])
    expect(fingerprintOf(event)).toBe(fingerprintOf(SentryEventSchema.parse(said)))
  })

  test.each([
    ['in a list, one of them odd', { threads: [7, { current: true, stacktrace: stackOf('Run') }] }],
    ['on a thread without a mark', { threads: { values: [{ stacktrace: stackOf('Run') }] } }],
    ['on the event itself', { stacktrace: stackOf('Run') }],
  ])('a stack %s is found as well', (_, sent) => {
    const event = SentryEventSchema.parse({ message: 'late', ...sent })
    expect(eventCulpritOf(event)).toBe('Jobs.cs:Run')
  })

  test('a stack of its own says more than the one beside it', () => {
    const thrown = { type: 'System.Exception', value: 'late', stacktrace: stackOf('Pay') }
    const event = SentryEventSchema.parse({ exception: { values: [thrown] }, threads })
    expect(eventCulpritOf(event)).toBe('Jobs.cs:Pay')
  })
})
