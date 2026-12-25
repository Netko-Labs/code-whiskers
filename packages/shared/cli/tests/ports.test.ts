import { expect, test } from 'bun:test'
import { freePorts } from '../src/utils/ports'

test('a port for an app that starts later is none a system would give away until then', () => {
  const ports = freePorts(40)
  expect(new Set(ports).size).toBe(40)
  expect(Math.min(...ports)).toBeGreaterThan(1_024)
  // Where Linux begins; a Mac does at 49152.
  expect(Math.max(...ports)).toBeLessThan(32_768)
})

test.each(['0.0.0.0', '127.0.0.1'])('nor one that somebody holds on %s', (hostname) => {
  const [port = 0] = freePorts(1)
  const holder = Bun.listen({ hostname, port, socket: { data() {} } })
  expect(freePorts(1, port)).not.toContain(port)
  holder.stop(true)
  expect(freePorts(1, port)).toEqual([port])
})

test('and too few of them are said, not handed out', () => {
  expect(() => freePorts(2, 32_767)).toThrow('no 2 ports are free')
})
