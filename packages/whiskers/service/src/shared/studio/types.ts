/** `status` is null when studio did not answer at all. */
export type StudioWrite = { isDone: boolean; status: number | null; value: unknown }

export type StudioAnswer<T> = {
  value: T
  headers: Headers
  isKnown: boolean
}
