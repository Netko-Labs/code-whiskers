import { useEffect } from 'react'

/** The address only says "Rule"; two open rules are told apart by what they are called. */
export function useTabName(name: string | undefined): void {
  useEffect(() => {
    if (name) document.title = `${name} · Alerts · CodeWhiskers`
  }, [name])
}
