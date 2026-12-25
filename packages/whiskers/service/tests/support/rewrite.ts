/** A test that goes on although there was nothing to rewrite proves nothing, so this throws. */
export function rewrite<T extends object>(target: T | undefined, patch: Partial<T>): T {
  if (!target) throw new Error('there is nothing here to rewrite')
  return Object.assign(target, patch)
}
