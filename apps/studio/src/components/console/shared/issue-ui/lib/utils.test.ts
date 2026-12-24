import { describe, expect, test } from 'bun:test'
import { barHeights, splitCulprit } from './utils'

describe('barHeights', () => {
  test('scales to the tallest bar, keeps small counts visible, keeps zero flat', () => {
    expect(barHeights([0, 1, 50, 100])).toEqual([0, 8, 50, 100])
  })

  test('an all-quiet series stays flat', () => {
    expect(barHeights([0, 0, 0])).toEqual([0, 0, 0])
  })
})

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
