/** Nobody could ask GitHub, and what to do about it. The message follows "Not synced: ". */
export class GithubUnasked extends Error {
  constructor(reason: string) {
    super(`${reason}.`)
    this.name = 'GithubUnasked'
  }
}
