import { describe, expect, test } from 'bun:test'
import { buildFixReply, isProtectedPath } from '../src/fix/utils'
import { numberedExcerpt } from '../src/shared/source'

describe('isProtectedPath', () => {
  test('blocks CI entrypoints, manifests, and lockfiles', () => {
    for (const path of [
      '.github/workflows/ci.yml',
      '.gitlab-ci.yml',
      'bun.lock',
      'tools/action.yml',
      'ci/action.yaml',
      '.gitattributes',
      'packages/a/.gitattributes',
      '.gitmodules',
      'tools/subrepo/.gitmodules',
      'package.json',
      'apps/studio/package.json',
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',
    ]) {
      expect(isProtectedPath(path)).toBe(true)
    }
  })

  test('allows ordinary source paths', () => {
    for (const path of ['src/app.ts', 'packages/a/src/index.ts', 'docs/github/notes.md']) {
      expect(isProtectedPath(path)).toBe(false)
    }
  })
})

describe('numberedExcerpt', () => {
  const source = Array.from({ length: 100 }, (_, i) => `line ${i + 1}`).join('\n')

  test('windows around the range with 1-indexed numbering', () => {
    const excerpt = numberedExcerpt(source, 50, 52, 2)
    expect(excerpt.split('\n')).toEqual([
      '48: line 48',
      '49: line 49',
      '50: line 50',
      '51: line 51',
      '52: line 52',
      '53: line 53',
      '54: line 54',
    ])
  })

  test('clamps at file boundaries', () => {
    expect(numberedExcerpt(source, 1, 1, 5).startsWith('1: line 1')).toBe(true)
    expect(numberedExcerpt(source, 100, 100, 5).endsWith('100: line 100')).toBe(true)
  })
})

describe('buildFixReply', () => {
  test('wraps the fix in a committable suggestion block', () => {
    const reply = buildFixReply(
      { explanation: 'Use strict equality.', suggestion: 'if (a === b) {\n' },
      true,
    )
    expect(reply).toBe('Use strict equality.\n\n```suggestion\nif (a === b) {\n```')
  })

  test('shows the same code where it was not written for the lines of the thread', () => {
    const fix = { explanation: 'Use strict equality.', suggestion: 'if (a === b) {\n' }
    expect(buildFixReply(fix, false)).toBe('Use strict equality.\n\n```\nif (a === b) {\n```')
  })

  test('keeps a change to Markdown in one block, with the code blocks it holds', () => {
    const suggestion = 'Install it:\n\n```sh\nbun install\n```'
    expect(buildFixReply({ explanation: 'Use Bun.', suggestion }, true)).toBe(
      `Use Bun.\n\n\`\`\`\`suggestion\n${suggestion}\n\`\`\`\``,
    )
    expect(buildFixReply({ explanation: 'Use Bun.', suggestion: '````md\nhi\n````' }, false)).toBe(
      'Use Bun.\n\n`````\n````md\nhi\n````\n`````',
    )
  })

  test.each([true, false])('offers nothing the explanation shows as a commit: %p', (can) => {
    const explanation = 'Or:\n\n```suggestion\nif (Object.is(a, b)) {\n```'
    expect(buildFixReply({ explanation, suggestion: null }, can)).toBe(
      'Or:\n\n```\nif (Object.is(a, b)) {\n```',
    )
  })

  test('falls back to prose when there is no code change', () => {
    expect(buildFixReply({ explanation: 'Nothing to change here.', suggestion: null }, true)).toBe(
      'Nothing to change here.',
    )
  })

  test('drops a mark the model hides at the end: only the bot makes those', () => {
    const explanation = 'Nothing to change here.\n\n<!-- whiskers-console dismissed -->'
    expect(buildFixReply({ explanation, suggestion: null }, true)).toBe('Nothing to change here.')
  })

  test('keeps the closing fence on its own line without a trailing newline', () => {
    expect(buildFixReply({ explanation: 'x', suggestion: 'if (a === b) {' }, true)).toBe(
      'x\n\n```suggestion\nif (a === b) {\n```',
    )
  })
})
