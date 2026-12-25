import { afterAll, beforeAll } from 'bun:test'

/** For tests: the address the clients ask a browser for. A render after it is not the server's. */
export function openWindow(): void {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
}

export function closeWindow(): void {
  Reflect.deleteProperty(globalThis, 'window')
}

/** Open as long as the tests of this file run. */
export function withWindow(): void {
  beforeAll(openWindow)
  afterAll(closeWindow)
}
