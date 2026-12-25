export type Draft<T> = {
  writing: Promise<T>
  begunAt: number
}
