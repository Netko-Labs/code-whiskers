const underWay = new Set<Promise<unknown>>()

/**
 * For work nobody waits for once a request is answered, but that somebody would miss: a worker that
 * stops lets it finish, within the time it has.
 */
export async function busyWith<T>(work: Promise<T>): Promise<T> {
  underWay.add(work)
  try {
    return await work
  } finally {
    underWay.delete(work)
  }
}

export const isBusy = (): boolean => underWay.size > 0
