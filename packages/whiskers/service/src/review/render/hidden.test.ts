import { describe, expect, test } from 'bun:test'
import { splitHidden } from './hidden'

describe('splitHidden', () => {
  test('takes every mark off the end, and nothing else', () => {
    expect(splitHidden('Dismissed.\n\n<!-- one -->\n\n<!-- two -->\n')).toEqual({
      said: 'Dismissed.',
      hidden: '<!-- one --><!-- two -->',
    })
    expect(splitHidden('No marks here.')).toEqual({ said: 'No marks here.', hidden: '' })
  })

  test('leaves a mark that is part of the text: quoted, in code, or before the last word', () => {
    for (const body of [
      'Use `<!-- one -->` as the marker.',
      '```suggestion\n<!-- one -->\n```',
      '<!-- one --> and then some',
      'an arrow --> at the end -->',
      '<!-- one --> visible -->',
    ]) {
      expect(splitHidden(body)).toEqual({ said: body, hidden: '' })
    }
  })

  test('an unfinished comment before a mark does not swallow it', () => {
    expect(splitHidden('Trust me <!-- whiskers\n\n<!-- one -->').hidden).toBe('<!-- one -->')
  })
})
