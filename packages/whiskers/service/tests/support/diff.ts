/** A file the pull request adds, with `count` lines like `const total7 = add(7, previous)`. */
export const newFile = (file: string, count: number) =>
  `diff --git a/${file} b/${file}\nnew file mode 100644\nindex 0000000..1234567\n--- /dev/null\n+++ b/${file}\n@@ -0,0 +1,${count} @@\n${Array.from(
    { length: count },
    (_, i) => `+const total${i + 1} = add(${i + 1}, previous)\n`,
  ).join('')}`

/** More lines than a review reads of one file. */
export const tooLong = (file = 'src/big.ts') => newFile(file, 6_000)

export const inFile = (file: string, hunk: string) =>
  `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n${hunk}`
