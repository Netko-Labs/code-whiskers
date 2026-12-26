import { expect, test } from 'bun:test'
import { errorLineOf } from './utils'

/** A field of one line makes a blank of every line break. */
const pasted = (trace: string) => trace.replaceAll('\n', ' ')

/** What each printed for an error nobody caught; paths and the frames after the first are cut. */
const PRINTS: [from: string, trace: string, line: string][] = [
  [
    'Chrome',
    "Uncaught (in promise) TypeError: Cannot read properties of undefined (reading 'price')\n    at renderLine (https://shop.test/assets/basket.js:48:21)\n    at Array.map (<anonymous>)",
    "TypeError: Cannot read properties of undefined (reading 'price')",
  ],
  [
    'Firefox',
    'Uncaught RangeError: Invalid time zone specified: America/Kyiv\n    formatInZone https://shop.test/dates.js:12\n    <anonymous> https://shop.test/index.js:3',
    'RangeError: Invalid time zone specified: America/Kyiv',
  ],
  [
    'Node, with the line that threw above it',
    "/app/src/basket.ts:48\n    throw new Error('Basket is empty')\n          ^\n\nError: Basket is empty\n    at async Object.total (/app/src/basket.ts:48:11)\n\nNode.js v24.18.0",
    'Error: Basket is empty',
  ],
  [
    'Node, for an error with a code',
    'node:buffer:439\n  validateNumber(size, \'size\', 0, kMaxLength);\n  ^\n\nTypeError [ERR_INVALID_ARG_TYPE]: The "size" argument must be of type number.\n    at Buffer.alloc (node:buffer:439:3)',
    'TypeError: The "size" argument must be of type number.',
  ],
  [
    'Node, for one without a stack',
    '    triggerUncaughtException(\n    ^\n\n[TypeError: fetch failed] {\n  [cause]: Error: bad port\n      at makeNetworkError (node:internal/deps/undici/undici:11790:35)',
    'TypeError: fetch failed',
  ],
  [
    'Node, for one without a message',
    '  nothing: () => { throw new Error() },\n                         ^\n\nError\n    at Object.nothing (file:///app/throw.mjs:12:26)',
    'Error',
  ],
  [
    'Prisma, whose message begins on the next line',
    'PrismaClientKnownRequestError: \nInvalid `prisma.order.create()` invocation:\n\n\nUnique constraint failed on the fields: (`email`)\n    at Zn.handleRequestError (/app/node_modules/@prisma/client/runtime/library.js:121:7315)',
    'PrismaClientKnownRequestError: Invalid `prisma.order.create()` invocation:',
  ],
  [
    'Bun, for an Error with a cause of another kind',
    "6 |   plain: () => { throw new Error('Basket is empty') },\n                               ^\nerror: Basket is empty\n      at plain (/app/basket.ts:6:31)\n\nTypeError: prices is null\n      at total (/app/total.ts:2:3)",
    'error: Basket is empty',
  ],
  [
    'Bun, for one of the system',
    'ENOENT: no such file or directory, open \'/app/basket.json\'\n    path: "/app/basket.json",\n syscall: "open",\n\nBun v1.5.0 (macOS arm64)',
    "ENOENT: no such file or directory, open '/app/basket.json'",
  ],
  [
    'Deno',
    "error: Uncaught (in promise) PaymentError: card declined\n  custom: () => { throw new PaymentError('card declined') },\n                        ^\n    at Object.custom (file:///app/throw.mjs:8:25)\nCaused by: Error: stripe said no",
    'PaymentError: card declined',
  ],
  [
    'Python, on its last line, below code that reads like an error',
    'Traceback (most recent call last):\n  File "/app/basket.py", line 7, in total\n    return sum(prices) / len(prices)\n           ~~~~~~~~~~~~^~~~~~~~~~~~~\nZeroDivisionError: division by zero\n\nDuring handling of the above exception, another exception occurred:\n\nTraceback (most recent call last):\n  File "/app/basket.py", line 9, in during\n    except ZeroDivisionError: {}[\'sku\']\n                              ~~^^^^^^^\nKeyError: \'sku\'',
    "KeyError: 'sku'",
  ],
  [
    'Python, for one without a message',
    'Traceback (most recent call last):\n  File "/app/basket.py", line 3, in total\n    raise shop.BasketError\nshop.BasketError',
    'BasketError',
  ],
  [
    'Python, for a name of another kind',
    'Traceback (most recent call last):\n  File "/app/views.py", line 4, in show\n    order = Order.objects.get(pk=41)\nshop.models.Order.DoesNotExist: Order matching query does not exist.',
    'DoesNotExist: Order matching query does not exist.',
  ],
  [
    'Python, for such a name alone',
    'Traceback (most recent call last):\n  File "/app/feed.py", line 7, in first\n    raise StopIteration\nStopIteration',
    'StopIteration',
  ],
  [
    'Python, for a group',
    '  + Exception Group Traceback (most recent call last):\n  |   File "/app/sync.py", line 9, in <module>\n  |     asyncio.run(sync())\n  | ExceptionGroup: unhandled errors in a TaskGroup (2 sub-exceptions)\n  +-+---------------- 1 ----------------\n    | Traceback (most recent call last):\n    |   File "/app/sync.py", line 4, in read\n    |     raise ValueError(sku)\n    | ValueError: sku\n    +---------------- 2 ----------------\n    | KeyError: 1\n    +------------------------------------',
    'ExceptionGroup: unhandled errors in a TaskGroup',
  ],
  [
    'Python, for an error raised because of a group',
    '  + Exception Group Traceback (most recent call last):\n  |   File "/app/sync.py", line 9, in sync\n  |     raise ExceptionGroup(name, errors)\n  | ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)\n  +-+---------------- 1 ----------------\n    | Traceback (most recent call last):\n    |   File "/app/sync.py", line 4, in read\n    |     raise ValueError(sku)\n    | ValueError: sku\n    +------------------------------------\n\nThe above exception was the direct cause of the following exception:\n\nTraceback (most recent call last):\n  File "/app/jobs.py", line 28, in run\n    raise RuntimeError(\'sync failed\') from group\nRuntimeError: sync failed',
    'RuntimeError: sync failed',
  ],
  [
    'Python, for a group raised because of another, with one in it',
    '  + Exception Group Traceback (most recent call last):\n  |   File "/app/sync.py", line 9, in sync\n  |     raise ExceptionGroup(name, errors)\n  | ExceptionGroup: the first (1 sub-exception)\n  +-+---------------- 1 ----------------\n    | ValueError: sku\n    +------------------------------------\n\nDuring handling of the above exception, another exception occurred:\n\n  + Exception Group Traceback (most recent call last):\n  |   File "/app/jobs.py", line 46, in run\n  |     raise ExceptionGroup(\'the second\', [inner])\n  | ExceptionGroup: the second (1 sub-exception)\n  +-+---------------- 1 ----------------\n    | Exception Group Traceback (most recent call last):\n    |   File "/app/jobs.py", line 14, in inner\n    |     raise ExceptionGroup(\'inner\', errors)\n    | ExceptionGroup: inner (1 sub-exception)\n    +-+---------------- 1 ----------------\n      | KeyError: 2\n      +------------------------------------',
    'ExceptionGroup: the second',
  ],
  [
    'Ruby, which puts the name last',
    "basket.rb:8:in '<main>': no prices (Shop::BasketEmpty)\nbasket.rb:2:in 'Integer#/': divided by 0 (ZeroDivisionError)\n\tfrom basket.rb:2:in 'Object#total'",
    'Shop::BasketEmpty: no prices',
  ],
  [
    'Java, with its package',
    'Exception in thread "main" java.lang.IllegalStateException: Cart is empty\n\tat com.acme.Basket.total(Basket.java:48)\nCaused by: java.io.EOFException: null',
    'IllegalStateException: Cart is empty',
  ],
  [
    'Java, without a message of its own',
    'java.lang.NullPointerException\n\tat com.acme.Basket.total(Basket.java:48)\nCaused by: java.lang.IllegalStateException: closed\n\tat com.acme.Db.read(Db.java:3)',
    'NullPointerException',
  ],
  [
    '.NET',
    'Unhandled exception. System.InvalidOperationException: Basket is empty\n ---> System.Exception: no rows\n   at Shop.Basket.Total() in /app/Basket.cs:line 48',
    'InvalidOperationException: Basket is empty',
  ],
  [
    'PHP',
    'PHP Fatal error:  Uncaught TypeError: total(): Argument #1 must be of type array, string given, called in /app/shop.php on line 5 and defined in /app/basket.php:3\nStack trace:\n#0 /app/shop.php(5): total()\n#1 {main}',
    'TypeError: total(): Argument #1 must be of type array, string given, called in /app/shop.php on line 5',
  ],
  [
    'Laravel’s log',
    '[2026-12-25 10:00:00] production.ERROR: Basket is empty {"exception":"[object] (RuntimeException(code: 0): Basket is empty at /app/basket.php:3)\n[stacktrace]\n#0 {main}',
    'RuntimeException: Basket is empty',
  ],
  [
    'Go, which names none',
    'panic: runtime error: index out of range [5] with length 1\n\ngoroutine 1 [running]:\nmain.main()\n\t/app/main.go:5 +0x1d',
    'runtime error: index out of range [5] with length 1',
  ],
  [
    'Rust, which names none',
    "\nthread 'main' (103213203) panicked at src/main.rs:3:49:\ncalled `Option::unwrap()` on a `None` value\nnote: run with `RUST_BACKTRACE=1` environment variable to display a backtrace",
    'called `Option::unwrap()` on a `None` value',
  ],
]

test.each(PRINTS)('the line of a trace that its issue is called by: %s', (_from, trace, line) => {
  expect(errorLineOf(trace)).toBe(line)
  expect(errorLineOf(pasted(trace))).toBe(line)
})

test('a message of several lines ends with its first indent, or its first frame', () => {
  const frame = '\n    at run (/app/src/git.ts:9:3)'
  expect(errorLineOf(pasted(`ZodError: [\n  {\n    "code": "invalid_type"\n  }\n]${frame}`))).toBe(
    'ZodError: [',
  )
  expect(
    errorLineOf(pasted(`Error: Command failed: git status\nfatal: no repository${frame}`)),
  ).toBe('Error: Command failed: git status fatal: no repository')
})

test('one error alone is its own line, and a word "at" in it ends nothing', () => {
  const line = 'SyntaxError: Unexpected token < in JSON at position 0'
  expect(errorLineOf(` ${line} `)).toBe(line)
  expect(errorLineOf(`${line}\n    at JSON.parse (<anonymous>)`)).toBe(line)
})

test.each([
  'time  zone',
  'TypeError',
  'unhandled TypeError',
  'TypeError:',
  'connection error: refused',
  'src/basket.tsx',
  'acme/shop#12',
])('whatever is no trace is looked for as it was typed: %s', (typed) => {
  expect(errorLineOf(` ${typed} `)).toBe(typed)
})

test('a text without an end is read once', () => {
  const starts = ['a', 'Error: at a', ' at ', ' error: a', ":in `a': a", 'panicked at a', 'panic: ']
  starts.push(' A: a', 'ExceptionGroup: a')
  const from = performance.now()
  for (const start of [...starts, 'Traceback (most recent call last): ']) {
    const text = start.repeat(200_000 / start.length)
    errorLineOf(text)
    errorLineOf(`Error: ${text}`)
    errorLineOf(`Traceback (most recent call last): File "${text}`)
  }
  // A busy runner takes a second. A pattern without its bound takes three on a quiet one, or twelve.
  expect(performance.now() - from).toBeLessThan(3_000)
})
