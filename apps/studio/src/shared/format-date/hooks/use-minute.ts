import { useEffect, useState } from 'react'

const MINUTE_MS = 60_000

/** The time, renewed every minute with its caller: an age on a page left open keeps counting. */
export function useMinute(): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), MINUTE_MS)
    return () => clearInterval(timer)
  }, [])

  return now
}
