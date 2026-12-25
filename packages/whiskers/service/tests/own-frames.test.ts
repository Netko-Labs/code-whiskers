import { describe, expect, test } from 'bun:test'
import type { SentryEvent } from '@code-whiskers/whiskers-domain'
import { normalizeEvent } from '../src/queries/tracker'
import { eventCulpritOf, fingerprintOf } from '../src/tracker'

type Sent = Record<string, unknown>

const thrownThrough = (...frames: Sent[]): SentryEvent => ({
  exception: { values: [{ type: 'Error', value: 'boom', stacktrace: { frames } }] },
})

const python = (fn: string, library: Sent = {}): Sent[] => [
  { in_app: true, module: 'shop', function: fn, filename: 'shop.py', abs_path: '/app/shop.py' },
  {
    module: 'json.decoder',
    function: 'raw_decode',
    filename: 'json/decoder.py',
    abs_path: '/usr/local/lib/python3.12/json/decoder.py',
    ...library,
  },
]
const ruby = (fn: string, over: Sent): Sent[] => {
  const line = { filename: 'lib/shop.rb', lineno: 26 }
  return [
    { in_app: true, module: 'Object', function: fn, ...line },
    { ...line, ...over },
  ]
}
const php = (fn: string, filename: string, builtIn: string): Sent[] => {
  const line = { in_app: true, filename, lineno: 10 }
  return [
    { ...line, function: fn },
    { ...line, function: builtIn },
  ]
}
const minified = (fn: string, colno: number): Sent => {
  return { in_app: true, function: fn, filename: '/entry.ts', lineno: 1, colno }
}
const obfuscated = (module: string, fn: string): Sent => {
  return { in_app: true, module, function: fn, filename: 'SourceFile', lineno: 1 }
}
/** `-trimpath` takes the root off a path, and then Go's SDK calls nothing the app's. */
const go = (module: string, fn: string, path: string): Sent => {
  if (!path.startsWith('/')) return { in_app: false, module, function: fn, filename: path }
  const isOutsideGo = !path.startsWith('/usr/local/go/')
  return { in_app: isOutsideGo, module, function: fn, abs_path: path }
}
const TEXT = 'golang.org/x/text'
/** Without debug information a release build knows its functions by their whole name, and no file. */
const rust = (fn: string, path?: string): Sent => {
  return { in_app: true, function: fn, filename: path?.split('/').at(-1), abs_path: path }
}
const RUST_LIBRARY = '/usr/local/rustup/toolchains/stable/lib/rustlib/src/rust/library'
const CRATES = '/usr/local/cargo/registry/src/index.crates.io-1949cf8c6b5b557f'

/** As each language's SDK sends them, the newest call last. */
describe('where in our own code it was thrown', () => {
  test.each<[string, Sent[], string | null]>([
    ["Python's library, which its SDK leaves open", python('load'), 'shop:load'],
    [
      'the same where all of the disk is the project',
      python('load', { in_app: true }),
      'shop:load',
    ],
    [
      'a package that the app calls its own',
      [
        ...python('load').slice(0, 1),
        {
          in_app: true,
          module: 'acme.db',
          function: 'connect',
          abs_path: '/venv/lib/python3.12/site-packages/acme/db.py',
        },
      ],
      'acme.db:connect',
    ],
    [
      'Android, which names its own package only',
      [
        { in_app: true, module: 'shop.Cart', function: 'onClick', filename: 'Cart.kt' },
        { module: 'com.google.gson.Gson', function: 'fromJson', filename: 'Gson.java' },
      ],
      'shop.Cart:onClick',
    ],
    [
      'Java without a word on whose code it is',
      [
        { module: 'shop.Cart', function: 'total', filename: 'Cart.java' },
        { module: 'java.lang.Integer', function: 'parseInt', filename: 'Integer.java' },
      ],
      'shop.Cart:total',
    ],
    [
      'PHP, to which a vendor is one of us',
      [
        { in_app: true, function: 'Cart::pay', filename: '/src/Cart.php' },
        { in_app: true, function: 'Client::send', filename: '/vendor/guzzle/src/Client.php' },
      ],
      '/src/Cart.php:Cart::pay',
    ],
    [
      'a built-in of Ruby, which stands on the line that called it',
      ruby('load', { in_app: true, module: 'Hash', function: 'fetch' }),
      'Object:load',
    ],
    [
      'a built-in of PHP, which stands there as well',
      php('Shop\\Cart::load', '/src/Cart.php', 'json_decode'),
      '/src/Cart.php:Shop\\Cart::load',
    ],
    [
      'the same in a module of Drupal',
      php('shop_load', '/web/modules/shop/shop.module', 'json_decode'),
      '/web/modules/shop/shop.module:shop_load',
    ],
    [
      'Ruby in a folder its SDK does not know',
      [
        { in_app: false, module: 'Object', function: 'load', filename: 'services/shop.rb' },
        {
          in_app: false,
          function: 'JSON.parse',
          filename: 'json/common.rb',
          abs_path: '/usr/local/lib/ruby/3.4.0/json/common.rb',
        },
      ],
      'Object:load',
    ],
    [
      'Elixir, before it is told which app is ours',
      [{ in_app: false, module: 'Shop.Cart', function: 'add/2', filename: 'lib/shop/cart.ex' }],
      'Shop.Cart:add/2',
    ],
    ['two functions on one long line', [minified('a', 9), minified('b', 40)], '/entry.ts:b'],
    [
      'a release build of Android, where every method begins at the first line of one file',
      [obfuscated('shop.a', 'onClick'), obfuscated('shop.b', 'a')],
      'shop.b:a',
    ],
    ...[
      '/srv/app/vendor/payout.ts',
      'app/controllers/vendor/payout.rb',
      '/srv/packages/registry/src/payout.ts',
      '/srv/app/@v2/payout.tsx',
    ].map((filename): [string, Sent[], string] => [
      `a folder of the app at ${filename}`,
      [
        { in_app: true, filename: '/srv/app/shop.ts' },
        { in_app: true, filename },
      ],
      `${filename}:`,
    ]),
    [
      'Go, to which a module it downloaded is one of us',
      [
        go('shop/cart', 'Load', '/src/cart/cart.go'),
        go(`${TEXT}/language`, 'MustParse', `/go/pkg/mod/${TEXT}@v0.42.0/language/tags.go`),
      ],
      'shop/cart:Load',
    ],
    [
      'Go built with -trimpath, of which its SDK calls nothing ours',
      [
        go('shop/cart', 'Load', 'shop/cart/cart.go'),
        go(`${TEXT}/language`, 'MustParse', `${TEXT}@v0.42.0/language/tags.go`),
        go('strings', 'Repeat', 'strings/strings.go'),
      ],
      'shop/cart:Load',
    ],
    [
      'a program that Go installed, and so lies among the modules',
      [go('acme.dev/tool/run', 'Start', '/go/pkg/mod/acme.dev/tool@v1.2.0/run/run.go')],
      'acme.dev/tool/run:Start',
    ],
    [
      'Rust, whose SDK is one of us, as is the start of a panic',
      [
        rust('shop::cart::total'),
        { in_app: false, function: 'core::panicking::panic_fmt' },
        rust('__rustc[8068f81614cfe5c]::rust_begin_unwind'),
        rust('<sentry_panic::PanicIntegration as sentry_core::Integration>::setup::{{closure}}'),
        rust('sentry_panic::PanicIntegration::event_from_panic_info'),
      ],
      'shop::cart::total',
    ],
    [
      'Rust with its files, where a function has a short name and nothing is told apart',
      [
        rust('total', '/app/src/cart.rs'),
        rust('unwrap<&str>', `${RUST_LIBRARY}/core/src/option.rs`),
        rust(
          'panic',
          '/rustc/ac68faa20c58cbccd01ee7208bf3b6e93a7d7f96/library/core/src/panicking.rs',
        ),
        rust('current_stacktrace', `${CRATES}/sentry-backtrace-0.49.6/src/lib.rs`),
      ],
      'cart.rs:total',
    ],
    [
      '.NET, to which a package it does not know is one of us, though it names no file',
      [
        {
          in_app: true,
          function: 'void Cart.Load()',
          filename: 'Cart.cs',
          abs_path: '/src/Cart.cs',
        },
        { in_app: true, function: 'T ParseResult<T>.GetValueOrThrow()' },
      ],
      'Cart.cs:void Cart.Load()',
    ],
    [
      'nothing but Go itself, on Linux as on Windows',
      [
        go('net/http', '(*conn).serve', '/usr/local/go/src/net/http/server.go'),
        go('net/http', '(*conn).serve', 'C:/Program Files/Go/src/net/http/server.go'),
      ],
      null,
    ],
    [
      'nothing but Node itself',
      [{ in_app: false, function: 'socketOnEnd', filename: 'node:_http_client' }],
      null,
    ],
  ])('%s', (_, frames, culprit) => {
    expect(eventCulpritOf(thrownThrough(...frames))).toBe(culprit)
  })

  test('two of our functions that a library fails for are two issues', () => {
    const keyOf = (fn: string) => fingerprintOf(thrownThrough(...python(fn)))
    expect(keyOf('read_config')).not.toBe(keyOf('read_prices'))
  })

  test('a reader sees whose code a frame is by the same rule', () => {
    const { frames } = normalizeEvent(thrownThrough(...python('load')))
    expect(frames.map((frame) => [frame.function, frame.isInApp])).toEqual([
      ['raw_decode', false],
      ['load', true],
    ])
  })

  test('every call of a function that calls itself is ours', () => {
    const walk = { in_app: true, function: 'walk', filename: 'tree.py', lineno: 4 }
    const { frames } = normalizeEvent(thrownThrough(walk, { ...walk }))
    expect(frames.map((frame) => frame.isInApp)).toEqual([true, true])
  })
})
