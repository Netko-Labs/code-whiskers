import { jest } from 'bun:test'

/** For tests on `jest.useFakeTimers()`: what each millisecond sets off is settled before the next. */
export async function passTime(ms: number): Promise<void> {
  for (let passed = 0; passed < ms; passed += 1) {
    jest.advanceTimersByTime(1)
    await new Promise((resolve) => setImmediate(resolve))
  }
}
