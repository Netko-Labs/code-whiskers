import { randomInt } from 'node:crypto'

/**
 * Below the numbers a system gives to whoever asks for any, which begin at 32768 on Linux and at
 * 49152 on a Mac: by the time an app has migrated, one of those may be somebody else's.
 */
const FIRST = 20_000
const END = 32_768

/** Asked twice, because a Mac lets a server on localhost and one on every address share a number. */
function isFree(port: number): boolean {
  try {
    for (const hostname of ['127.0.0.1', '0.0.0.0']) {
      Bun.listen({ hostname, port, exclusive: true, socket: { data() {} } }).stop(true)
    }
    return true
  } catch {
    return false
  }
}

/** Ports for servers that start later. `from` is anywhere, so two runs at once hardly meet. */
export function freePorts(count: number, from = randomInt(FIRST, END - 1_000)): number[] {
  const free: number[] = []
  for (let port = from; port < END && free.length < count; port += 1) {
    if (isFree(port)) free.push(port)
  }
  if (free.length < count) throw new Error(`no ${count} ports are free between ${from} and ${END}`)
  return free
}
