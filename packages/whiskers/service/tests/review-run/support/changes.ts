import type { FakePull } from './types'

/** A commit is a letter, spelled out. */
export const sha = (letter: string): string => letter.repeat(40)

/** Every base branch stands here. */
export const BASE = sha('0')

const PUSHED = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,1 +1,2 @@
 export const a = 1
+export const total = 0.1 + 0.2
`

/** What a pull request changes: with every commit and base branch something else, unless a test says what. */
export const diffOf = ({ diff, head, base }: FakePull): string =>
  diff ??
  `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,1 +1,3 @@
 export const a = 1
+export const total = 0.1 + 0.2
+export const from = '${head[0]} on ${base}'
`

/** One line more in `src/<name>.ts`, `at` lines down. A rebase changes that and the ids, no more. */
export const addition = (name: string, at: number, above = 'export const rate = 2'): string =>
  `diff --git a/src/${name}.ts b/src/${name}.ts
index ${at}aaaaa..${at}bbbbb 100644
--- a/src/${name}.ts
+++ b/src/${name}.ts
@@ -${at - 1},2 +${at - 1},3 @@ export function ${name}() {
   ${above}
+  export const total = 0.1 + 0.2
 }
`

/** What a merge brings when the base branch moved a file and put four lines at its top. */
export const movedDown = (before: string, now: string): string =>
  `diff --git a/${before} b/${now}
similarity index 90%
rename from ${before}
rename to ${now}
index 10bbbbb..14bbbbb 100644
--- a/${before}
+++ b/${now}
@@ -1,1 +1,5 @@
+// one
+// two
+// three
+// four
 export const all = 1
`

/** What GitHub shows between two commits: of a pull request from its base, or of the last push. */
export function diffBetween(path: string, pulls: FakePull[]): string {
  const [from, to] = path.slice(path.lastIndexOf('/') + 1).split('...')
  const pull = pulls.find(({ head }) => head === to)
  if (pull && from === BASE) return diffOf(pull)
  return pull?.push ?? PUSHED
}
