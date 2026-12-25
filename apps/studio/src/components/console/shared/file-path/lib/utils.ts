import type { PathParts } from './types'

/** Reads a path of any system, and the address of a bundle. */
export function splitPath(file: string): PathParts {
  const start = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')) + 1
  return { directory: file.slice(0, start), name: file.slice(start) }
}
