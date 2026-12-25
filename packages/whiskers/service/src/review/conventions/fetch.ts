import { posix } from 'node:path'
import { httpStatusOf } from '../../shared/errors'
import { fetchFileAtRef, octokitFor, type PrRef } from '../github'
import { CONVENTION_NAMES, IMPORT, MAX_FILES, MAX_IMPORT_HOPS, MAX_PROBED_DIRS } from './constants'
import type { ConventionFile } from './types'

/** The root and every ancestor directory of a changed file: where a convention file applies. */
export function applicableDirectories(files: string[]): Set<string> {
  const dirs = new Set([''])
  for (const file of files) {
    const parts = file.split('/').slice(0, -1)
    for (let depth = 1; depth <= parts.length; depth += 1) dirs.add(parts.slice(0, depth).join('/'))
  }
  return dirs
}

/** `@docs/conventions.md` in a CLAUDE.md pulls that file in, resolved from the importing file. */
export function importsOf(content: string, fromPath: string): string[] {
  const base = posix.dirname(fromPath)
  const found = new Set<string>()
  for (const match of content.matchAll(IMPORT)) {
    const target = match[1]
    if (!target) continue
    const resolved = posix.normalize(posix.join(base, target))
    if (!resolved.startsWith('..')) found.add(resolved)
  }
  return [...found]
}

function depthOf(path: string): number {
  return path.split('/').length
}

/** Where a convention file would sit for these directories, root first. */
export function candidatePaths(dirs: Set<string>): string[] {
  return [...dirs]
    .sort((a, b) => (a === '' ? 0 : depthOf(a)) - (b === '' ? 0 : depthOf(b)))
    .slice(0, MAX_PROBED_DIRS)
    .flatMap((dir) => [...CONVENTION_NAMES].map((name) => (dir ? `${dir}/${name}` : name)))
}

/** Null when no such file is there: a path in prose may look like an import. */
async function readConvention(
  ref: PrRef,
  sha: string,
  path: string,
): Promise<ConventionFile | null> {
  try {
    return { path, content: await fetchFileAtRef(ref, path, sha) }
  } catch (error) {
    const status = httpStatusOf(error)
    return status === undefined || status === 404 ? null : { path, content: null }
  }
}

/** The first files are read, the rest only named. */
async function readAll(
  ref: PrRef,
  sha: string,
  paths: string[],
  room = MAX_FILES,
): Promise<ConventionFile[]> {
  const read = await Promise.all(paths.slice(0, room).map((path) => readConvention(ref, sha, path)))
  return [
    ...read.filter((file) => file !== null),
    ...paths.slice(room).map((path) => ({ path, content: null })),
  ]
}

/** What `files` import, and what that imports in turn; `listed` are read already. */
async function readImports(
  ref: PrRef,
  sha: string,
  files: ConventionFile[],
  listed: string[],
): Promise<ConventionFile[]> {
  const known = new Set(listed)
  const imported: ConventionFile[] = []
  let importing = files
  for (let hop = 0; hop < MAX_IMPORT_HOPS && importing.length > 0; hop += 1) {
    const named = importing.flatMap(({ path, content }) =>
      content ? importsOf(content, path) : [],
    )
    const paths = [...new Set(named)].filter((path) => !known.has(path))
    for (const path of paths) known.add(path)
    importing = await readAll(ref, sha, paths, Math.max(0, MAX_FILES - imported.length))
    imported.push(...importing)
  }
  return imported
}

/** An AGENTS.md that is a link to CLAUDE.md, or a copy of it, is not told twice. */
function withoutCopies(files: ConventionFile[]): ConventionFile[] {
  return files.filter(
    ({ content }, at) =>
      content === null || files.findIndex((file) => file.content === content) === at,
  )
}

/**
 * The repository's own instructions for agents — CLAUDE.md and AGENTS.md at the root and above
 * each changed file, plus what they import — read at `sha`.
 */
export async function fetchConventions(
  ref: PrRef,
  sha: string,
  changedFiles: string[],
): Promise<ConventionFile[]> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/git/trees/{tree_sha}', {
    owner: ref.owner,
    repo: ref.repo,
    tree_sha: sha,
    recursive: '1',
  })
  const dirs = applicableDirectories(changedFiles)
  // A huge repository gets a truncated tree; listing it would silently miss conventions.
  const listed = data.truncated
    ? candidatePaths(dirs)
    : data.tree
        .filter((entry) => entry.type === 'blob' && entry.path)
        .map((entry) => entry.path as string)
        .filter((path) => CONVENTION_NAMES.has(posix.basename(path)))
        .filter((path) => dirs.has(posix.dirname(path) === '.' ? '' : posix.dirname(path)))
        .sort((a, b) => depthOf(a) - depthOf(b))

  // Of a candidate that could not be read nobody knows whether it is there.
  const files = (await readAll(ref, sha, listed)).filter(
    ({ content }) => content !== null || !data.truncated,
  )
  return withoutCopies([...files, ...(await readImports(ref, sha, files, listed))])
}
