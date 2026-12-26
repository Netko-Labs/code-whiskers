import { describe, expect, test } from 'bun:test'
import { type LlmFinding, LlmFindingSchema } from '@code-whiskers/whiskers-domain'
import { diffFromFiles } from './files-diff'
import { buildFileManifest, groundFindings, newSideLines, quotedAt } from './grounding'
import { redactSecrets } from './providers/agent'

const DIFF = `diff --git a/src/scan.ts b/src/scan.ts
index 1111111..2222222 100644
--- a/src/scan.ts
+++ b/src/scan.ts
@@ -1,3 +1,4 @@
 const reactions = await list()
-const login = reactions[0].user
+for (const reaction of reactions) {
+  if (await isTrusted(reaction.user.login)) return reaction.user.login
 }
diff --git a/README.md b/README.md
new file mode 100644
--- /dev/null
+++ b/README.md
@@ -0,0 +1 @@
+# Hello
`

const onlyLine = (line: string) =>
  `diff --git a/rates.json b/rates.json\n--- a/rates.json\n+++ b/rates.json\n@@ -1,1 +1,1 @@\n-{}\n+${line}\n`

function finding(file: string, evidence: string, line: number | null = 3): LlmFinding {
  return {
    file,
    line,
    severity: 'high',
    category: 'security',
    title: 't',
    body: '',
    suggestion: null,
    evidence,
  }
}

/** The lines findings end up on in a new file, by what they quote and the line they name. */
function placedIn(code: string) {
  const lines = code.split('\n').map((line) => `+${line}`)
  const patch = `@@ -0,0 +1,${lines.length} @@\n${lines.join('\n')}`
  const diff = diffFromFiles([{ filename: 'pay.ts', status: 'added', patch }])
  return (evidence: string, line: number | null) =>
    groundFindings([finding('pay.ts', evidence, line)], diff).kept.map((kept) => kept.line)
}

describe('groundFindings', () => {
  test('keeps a finding that quotes a new-side line of its own file', () => {
    const result = groundFindings(
      [
        finding(
          'src/scan.ts',
          '  if (await isTrusted(reaction.user.login))  return reaction.user.login',
        ),
      ],
      DIFF,
    )
    expect(result.kept).toHaveLength(1)
    expect(result.kept[0]?.line).toBe(3)
  })

  test('finds the quote of a model that answered the character an escape in the code stands for', () => {
    const line = String.raw`const end = text.indexOf('\u0000')`
    const answered = { ...finding('rates.json', line.replace(String.raw`\u0000`, '\0'), 1) }
    const { kept } = groundFindings([LlmFindingSchema.parse(answered)], onlyLine(line))
    expect(kept).toMatchObject([{ line: 1, evidence: line }])
  })

  test('a quote far from the reported line does not ground it; a near one snaps it', () => {
    const quote = 'if (await isTrusted(reaction.user.login)) return reaction.user.login'
    expect(groundFindings([finding('src/scan.ts', quote, 40)], DIFF).kept).toHaveLength(0)
    expect(groundFindings([finding('src/scan.ts', quote, 5)], DIFF).kept[0]?.line).toBe(3)
    expect(groundFindings([finding('src/scan.ts', quote, null)], DIFF).kept[0]?.line).toBe(3)
  })

  test('of two lines that read the same, a finding stands on the one nearest to its own', () => {
    const placed = placedIn('if (isPaid) {\n  await book(it)\n} else {\n  await book(it)\n}')
    const lines = [1, 2, 3, 4, 5, null].flatMap((line) => placed('await book(it)', line))
    expect(lines).toEqual([2, 2, 2, 4, 4, 2])
    expect(placed('} else {\n  await book(it)', 1)).toEqual([3])
  })

  test('a part of the line it names is about that line, whatever another one says in full', () => {
    const placed = placedIn('if (!user) return null\nconst cart = await cartOf(user)\nreturn null')
    expect([1, 2, 3].flatMap((line) => placed('return null', line))).toEqual([1, 3, 3])
  })

  test('a finding about the file as a whole, line 0 to a model, stands on the line it quotes', () => {
    const answered = { ...finding('src/scan.ts', 'const reactions = await list()'), line: 0 }
    const { kept } = groundFindings([LlmFindingSchema.parse(answered)], DIFF)
    expect(kept.map(({ line }) => line)).toEqual([1])
  })

  test('a finding quotes its whole line and nothing else, whatever the model copied of it', () => {
    const line = 'if (await isTrusted(reaction.user.login)) return reaction.user.login'
    const quoted = (evidence: string) =>
      groundFindings([finding('src/scan.ts', evidence)], DIFF).kept.map((kept) => kept.evidence)
    expect(quoted('isTrusted(reaction.user.login)')).toEqual([line])
    expect(quoted(`+  ${line} // anyone may react`)).toEqual([line])
    expect(quoted('for (const reaction of reactions)\n  return reaction.user.login')).toEqual([
      `for (const reaction of reactions) {\n${line}`,
    ])
  })

  test.each(['12,', '12, '])(
    'of a file that is one long line of "%s" it quotes the beginning, and knows it again',
    (rate) => {
      const data = `{ "rates": [${rate.repeat(400)}0] }`
      const [kept] = groundFindings([finding('rates.json', '"rates"', 1)], onlyLine(data)).kept
      expect(kept?.evidence).toBe(data.slice(0, 500).trimEnd())
      const quote = { evidence: kept?.evidence ?? '', line: null }
      expect(quotedAt(quote, [{ number: 4, text: data }])).toBe(4)
    },
  )

  test('a committed token is reported, also when the reviewer masked it, and is kept nowhere', () => {
    const connect = (token: string) => `const github = connect({ auth: '${token}' })`
    const diff = onlyLine(connect(`ghp_${'a1B2'.repeat(9)}`))
    const raw = finding('rates.json', connect(`ghp_${'a1B2'.repeat(9)}`), 1)
    const masked = redactSecrets({ summary: '', verdict: 'request_changes', findings: [raw] })
    const quoted = groundFindings([raw, ...masked.findings], diff).kept.map((kept) => kept.evidence)
    expect(quoted).toEqual([connect('[redacted]'), connect('[redacted]')])

    const quote = { evidence: connect('[redacted]'), line: null }
    const later = (line: string) =>
      quotedAt(quote, newSideLines(onlyLine(line)).get('rates.json') ?? [])
    expect(later(connect(`ghp_${'c3D4'.repeat(9)}`))).toBe(1)
    expect(later('const github = connect({ auth: env.GITHUB_TOKEN })')).toBeNull()
  })

  test.each([
    ['./rates.json', 'rates.json'],
    ['/rates.json', 'rates.json'],
    ['b/rates.json', 'rates.json'],
    ['b/rates.json', 'b/rates.json'],
  ])('a finding on %s is about %s where that is the file shown', (named, shown) => {
    const diff = onlyLine('{ "eur": 12 }').replaceAll('rates.json', shown)
    const { kept } = groundFindings([finding(named, '"eur": 12', 1)], diff)
    expect(kept.map(({ file }) => file)).toEqual([shown])
  })

  test('a claim is one line, from the body where the title is blank, and nothing said is no claim', () => {
    const quoted = finding('src/scan.ts', 'const reactions = await list()', 1)
    const said = [
      { ...quoted, title: 'Reads all\n  of them' },
      { ...quoted, title: ' ', body: 'Anyone may react.\n\nIt fires twice.' },
      { ...quoted, title: '', body: '\n' },
    ]
    const { kept, wordless } = groundFindings(said, DIFF)
    expect(kept.map(({ title }) => title)).toEqual([
      'Reads all of them',
      'Anyone may react. It fires twice.',
    ])
    expect(wordless).toBe(1)
  })

  test('drops findings on files outside the slice, and ones whose quote is not there', () => {
    const result = groundFindings(
      [
        finding('src/other.ts', 'anything'),
        finding('src/scan.ts', 'const login = reactions[0].user'),
        finding('src/scan.ts', ''),
        finding('src/scan.ts', 'db.delete(users) }'),
        finding('src/scan.ts', 'const reactions = await list()\nconst login = reactions[0].user'),
      ],
      DIFF,
    )
    expect(result.kept).toHaveLength(0)
    expect(result.outsideSlice).toBe(1)
    expect(result.unquoted).toBe(4)
  })
})

describe('buildFileManifest', () => {
  test('lists every file with what happened to it', () => {
    const manifest = buildFileManifest(DIFF)
    expect(manifest).toContain('(2)')
    expect(manifest).toContain('- src/scan.ts (+2 −1)')
    expect(manifest).toContain('- README.md (added)')
  })

  test('says of no file that it exists once the pull request deletes it', () => {
    const manifest = buildFileManifest(
      diffFromFiles([
        { filename: 'src/new.ts', status: 'added', patch: '@@ -0,0 +1 @@\n+export {}' },
        { filename: 'src/gone.ts', status: 'removed', patch: '@@ -1 +0,0 @@\n-export {}' },
        { filename: 'src/huge.ts', status: 'removed', changes: 9_000 },
      ]),
    )
    expect(manifest).toContain(
      '- src/new.ts (added)\n- src/gone.ts (deleted)\n- src/huge.ts (deleted)',
    )
    expect(manifest).toContain(
      'Every file listed exists at the head of this PR unless it says deleted',
    )
  })

  test('says nothing for an empty diff', () => {
    expect(buildFileManifest('')).toBe('')
  })
})
