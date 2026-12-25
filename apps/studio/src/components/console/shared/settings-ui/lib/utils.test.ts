import { describe, expect, test } from 'bun:test'
import { originText } from './utils'

const said = (source: string, variable: string | null = null) => {
  const { before, variable: name, after } = originText({ value: 'm', source, variable })
  return `${before}${name ?? ''}${after}`
}

describe('originText', () => {
  test('an env value is named, also while something wins over it', () => {
    expect(said('env', 'REVIEW_MODEL')).toBe('From REVIEW_MODEL in the worker’s env')
    expect(said('console', 'REVIEW_MODEL')).toBe('Set here. REVIEW_MODEL is ignored')
    expect(said('default', 'REVIEW_MODEL')).toBe('Default. REVIEW_MODEL is for another provider')
  })

  test('without a variable it says only who decided', () => {
    expect(said('console')).toBe('Set here')
    expect(said('default')).toBe('Default')
    expect(said('reviewer', 'MENTION_MODEL')).toBe('Same as reviews')
  })
})
