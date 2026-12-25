import { useState } from 'react'

/**
 * What was known last, while it is asked again; the first time, as much of it as there is.
 * `value` has to be the same one between renders.
 */
export function useLastKnown<Value>(value: Value, isKnown: boolean): Value {
  const [known, setKnown] = useState<{ value: Value } | null>(null)
  if (isKnown && known?.value !== value) setKnown({ value })
  return isKnown || !known ? value : known.value
}
