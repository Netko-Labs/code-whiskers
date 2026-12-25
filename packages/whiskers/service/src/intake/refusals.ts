import { addRefusals, type Refusals } from '../mutations/usage'
import type { Signal } from './types'

/** What was turned away since it was last stored. */
let unsaved = new Map<string, Refusals>()

function add(refusals: Refusals): void {
  const key = `${refusals.day} ${refusals.signal} ${refusals.projectId}`
  const known = unsaved.get(key)
  unsaved.set(key, known ? { ...known, count: known.count + refusals.count } : refusals)
}

export const countRefusal = (projectId: string, signal: Signal, now = new Date()): void =>
  add({ day: now.toISOString().slice(0, 10), projectId, signal, count: 1 })

/** Adds what was turned away since the last time to its day, and returns it. */
export async function saveRefusals(): Promise<Refusals[]> {
  const refusals = [...unsaved.values()]
  unsaved = new Map()
  try {
    await addRefusals(refusals)
  } catch (error) {
    for (const one of refusals) add(one)
    throw error
  }
  return refusals
}
