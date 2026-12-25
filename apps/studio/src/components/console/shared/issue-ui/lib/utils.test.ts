import { describe, expect, test } from 'bun:test'
import { splitCulprit } from './utils'

describe('splitCulprit', () => {
  test.each([
    ['src/pricing/lines:priceLines', 'src/pricing/', 'lines:priceLines'],
    ['src.import:parse-lines:parseLines', 'src.import:', 'parse-lines:parseLines'],
    [
      'https://shop.dev/assets/index-BkX3f9aQ.js:Rn',
      'https://shop.dev/assets/',
      'index-BkX3f9aQ.js:Rn',
    ],
    ['jobs.settle:amount_of', '', 'jobs.settle:amount_of'],
    ['/srv/shop/src/Cart.php:Shop\\Cart::pay', '/srv/shop/src/', 'Cart.php:Shop\\Cart::pay'],
    [
      '/srv/shop/src/Cart.php:Shop\\Cart::{closure:Shop\\Cart::pay():19}',
      '/srv/shop/src/',
      'Cart.php:Shop\\Cart::{closure:Shop\\Cart::pay():19}',
    ],
    [
      '/srv/shop/routes.php:{closure:/srv/shop/routes.php:12}',
      '/srv/shop/',
      'routes.php:{closure:/srv/shop/routes.php:12}',
    ],
    ['Shop::Cart:total', 'Shop::', 'Cart:total'],
    ['shop::cart::total', '', 'shop::cart::total'],
  ])('%s keeps the file and the function together', (culprit, directory, place) => {
    expect(splitCulprit(culprit)).toEqual({ directory, place })
  })

  test('a function the SDK could not name is left out', () => {
    expect(splitCulprit('src/run:?')).toEqual({ directory: 'src/', place: 'run' })
    expect(splitCulprit('https://shop.dev/index.js:')).toEqual({
      directory: 'https://shop.dev/',
      place: 'index.js',
    })
  })

  test('a frame without a file is its function', () => {
    expect(splitCulprit(':onClick')).toEqual({ directory: '', place: 'onClick' })
  })
})
