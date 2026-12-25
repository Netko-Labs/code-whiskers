import type { LlmFinding } from '@code-whiskers/whiskers-domain'

/** A small change with two lines a reviewer can find fault with. */
export const CART = 'src/cart.ts'
export const CART_LINES = [
  'const total = items.slice(1).reduce(add, 0)',
  'const tax = total * rate',
] as const
export const CART_DIFF = `diff --git a/${CART} b/${CART}
index 1a2b3c4d..5e6f7a8b 100644
--- a/${CART}
+++ b/${CART}
@@ -10,2 +10,4 @@
 export function totalOf(items: Item[]) {
+  ${CART_LINES[0]}
+  ${CART_LINES[1]}
 }
`

/** The file those lines are in, whole. */
export const cartFile = (...above: string[]) =>
  [
    ...above,
    ...Array.from({ length: 9 }, (_, at) => `// line ${at + 1}`),
    'export function totalOf(items: Item[]) {',
    `  ${CART_LINES[0]}`,
    `  ${CART_LINES[1]}`,
    '}',
  ].join('\n')

/** The first line, once nothing drops the first item any more. */
export const SUMS_ALL = CART_LINES[0].replace('.slice(1)', '')
/** What a push says that changes one of the cart's lines. */
export const cartChange = (line: number, from: string, to: string) =>
  `diff --git a/${CART} b/${CART}\n--- a/${CART}\n+++ b/${CART}\n@@ -${line},1 +${line},1 @@\n-  ${from}\n+  ${to}\n`

/** A blocker on the first or the second added line, unless told otherwise. */
export const cartFinding = (at: 0 | 1, over: Partial<LlmFinding> = {}): LlmFinding => ({
  file: CART,
  line: 11 + at,
  severity: 'high',
  category: 'bug',
  title: 'Totals skip the last item',
  body: 'The first item is sliced away.',
  suggestion: null,
  evidence: CART_LINES[at],
  doneWhen: 'every item is in the total',
  ...over,
})
export const SKIPS = cartFinding(0)
export const ROUNDS = cartFinding(1, {
  title: 'Tax is not rounded to cents',
  body: 'Half cents add up.',
})
/** The name studio knows a finding by. */
export const nameOf = ({ file, title }: LlmFinding) => `${file}:${title}`
