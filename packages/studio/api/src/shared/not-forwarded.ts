/** Why a request does not reach the worker when that is not the worker's doing. */
export class NotForwarded extends Error {
  constructor(
    readonly status: 408 | 413 | 499 | 503,
    message: string,
  ) {
    super(message)
    this.name = 'NotForwarded'
  }
}
