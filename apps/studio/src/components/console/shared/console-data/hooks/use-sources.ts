import { useMemo } from 'react'
import type { SourceQuery, SourceState } from '../types'
import { sourceStateOf } from '../utils'

/** The state of each query by name; the object keeps its identity until one of them changes. */
export function useSources<Name extends string>(
  queries: Record<Name, SourceQuery>,
): Record<Name, SourceState> {
  const names = Object.keys(queries) as Name[]
  const key = JSON.stringify(names.map((name) => [name, sourceStateOf(queries[name])]))
  return useMemo(() => Object.fromEntries(JSON.parse(key)) as Record<Name, SourceState>, [key])
}
