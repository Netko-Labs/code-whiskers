const underWay = new Map<Promise<unknown>, (() => Promise<void>) | undefined>()

/**
 * For work nobody waits for once a request is answered, but that somebody would miss: a worker that
 * stops lets it finish, within the time it has. `sayCutOff` is for whoever waits for work that did
 * not, and that no other worker takes up.
 */
export async function busyWith<T>(work: Promise<T>, sayCutOff?: () => Promise<void>): Promise<T> {
  underWay.set(work, sayCutOff)
  try {
    return await work
  } finally {
    underWay.delete(work)
  }
}

export const isBusy = (): boolean => underWay.size > 0

/** Tells everybody whose work will not be finished. */
export async function tellCutOff(): Promise<void> {
  await Promise.allSettled([...underWay.values()].map((sayCutOff) => sayCutOff?.()))
}
