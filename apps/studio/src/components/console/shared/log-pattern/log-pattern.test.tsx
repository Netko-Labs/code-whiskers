import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { PatternSamples } from './pattern-samples'
import { PatternText } from './pattern-text'

const wordsOf = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('lines that are nothing but their attributes say so, as a row and one by one', () => {
  const samples = ['', '   ', 'card declined'].map((message) => ({
    message,
    level: 'ERROR',
    timestamp: new Date(),
  }))
  expect(wordsOf(renderToStaticMarkup(<PatternText pattern="" />))).toContain('no message')
  const listed = wordsOf(renderToStaticMarkup(<PatternSamples samples={samples} />))
  expect(listed.match(/no message/g)).toHaveLength(2)
  expect(listed).toContain('card declined')
})
