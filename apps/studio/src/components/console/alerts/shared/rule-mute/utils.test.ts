import { expect, test } from 'bun:test'
import { changeNotice, stateOnceArmed } from './utils'

test('a rule that nobody would hear waits when it is unmuted, and does not claim to be armed', () => {
  expect(stateOnceArmed({ notifyAll: true, destinationCount: 0 })).toBe('waiting')
  expect(stateOnceArmed({ notifyAll: true, destinationCount: 2 })).toBe('armed')
  expect(stateOnceArmed({ notifyAll: true, destinationCount: undefined })).toBe('armed')
  // The ones it was told to tell are gone, others may be there: arming it is what studio does.
  expect(stateOnceArmed({ notifyAll: false, destinationCount: 0 })).toBe('armed')
  expect(changeNotice('Checkout', 'waiting')).toBe('Checkout waits for a destination')
  expect(changeNotice('Checkout', 'armed')).toBe('Checkout armed')
})
