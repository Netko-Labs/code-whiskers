import { type RefObject, useEffect, useRef } from 'react'
import { onPress } from '../utils'

/** Whether nobody has pressed anything since this came, for an effect to ask. */
export function useUntouched(id: string | undefined): RefObject<boolean> {
  const isUntouched = useRef(true)

  // biome-ignore lint/correctness/useExhaustiveDependencies: another one starts it over
  useEffect(() => {
    isUntouched.current = true
    return onPress(document, () => {
      isUntouched.current = false
    })
  }, [id])

  return isUntouched
}
