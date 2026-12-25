import { join } from 'node:path'
import { Glob } from 'bun'
import type { Source, SourceOptions } from './types'

const SRC = join(import.meta.dir, '../..')

/** For a test of how the console is written. A folder without files is a wrong one: it would pass. */
export async function readSources(folder: string, options: SourceOptions = {}): Promise<Source[]> {
  const { files = '**/*.{ts,tsx}', hasTests = false } = options
  const root = join(SRC, folder)
  const paths = [...new Glob(files).scanSync(root)]
    .filter((path) => hasTests || !path.includes('.test.'))
    .sort()
  if (paths.length === 0) throw new Error(`nothing in ${root} matches ${files}`)
  return Promise.all(
    paths.map(async (path) => ({ path, text: await Bun.file(join(root, path)).text() })),
  )
}

export async function pathsWhere(
  folder: string,
  isFound: (text: string, path: string) => boolean,
  options?: SourceOptions,
): Promise<string[]> {
  const sources = await readSources(folder, options)
  return sources.filter(({ path, text }) => isFound(text, path)).map(({ path }) => path)
}
