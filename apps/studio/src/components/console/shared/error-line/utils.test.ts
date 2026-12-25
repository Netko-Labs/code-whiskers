import { expect, test } from 'bun:test'
import { errorLineOf } from './utils'

/** A field of one line makes a blank of every line break. */
const pasted = (trace: string) => trace.replaceAll('\n', ' ')

test.each([
  [
    'a browser',
    "Uncaught (in promise) TypeError: Cannot read properties of undefined (reading 'price')\n    at renderLine (https://shop.test/assets/basket.js:48:21)\n    at Array.map (<anonymous>)",
    "TypeError: Cannot read properties of undefined (reading 'price')",
  ],
  [
    'Node, with the line that threw above it',
    "/app/src/basket.ts:48\n    throw new Error('Basket is empty')\n          ^\n\nError: Basket is empty\n    at async Object.total (/app/src/basket.ts:48:11)",
    'Error: Basket is empty',
  ],
  [
    'Python, which ends with it',
    'Traceback (most recent call last):\n  File "/app/basket.py", line 48, in total\n    return sum(prices)\nrequests.exceptions.ConnectionError: no route to stock:5432',
    'ConnectionError: no route to stock:5432',
  ],
  [
    'Java, with its package',
    'Exception in thread "main" java.lang.IllegalStateException: Cart is empty\n\tat com.acme.Basket.total(Basket.java:48)',
    'IllegalStateException: Cart is empty',
  ],
  [
    'a message of several lines',
    'ZodError: [\n  {\n    "code": "invalid_type"\n  }\n]\n    at parse (/app/src/cart.ts:9:3)',
    'ZodError: [',
  ],
])('the line of a trace that its issue is called by: %s', (_from, trace, line) => {
  expect(errorLineOf(trace)).toBe(line)
  expect(errorLineOf(pasted(trace))).toBe(line)
})

test('one error alone is its own line, and a word "at" in it ends nothing', () => {
  const line = 'SyntaxError: Unexpected token < in JSON at position 0'
  expect(errorLineOf(` ${line} `)).toBe(line)
  expect(errorLineOf(`${line}\n    at JSON.parse (<anonymous>)`)).toBe(line)
})

test('whatever is no trace is looked for as it was typed', () => {
  for (const typed of ['time  zone', 'TypeError', 'TypeError:', 'src/basket.tsx', 'acme/shop#12']) {
    expect(errorLineOf(` ${typed} `)).toBe(typed)
  }
})

test('a text without an end is read once', () => {
  const from = performance.now()
  for (const text of ['a'.repeat(200_000), 'Error: at a'.repeat(20_000), ' at '.repeat(50_000)]) {
    errorLineOf(text)
    errorLineOf(`Error: ${text}`)
  }
  expect(performance.now() - from).toBeLessThan(500)
})
