const nameOf = (login: string) => login.replace(/\[bot\]$/i, '').toLowerCase()

/** What GitHub calls the App today. What it writes goes under that, whatever people call it by. */
let appSlug = ''

export function noteAppSlug(slug: string | null): void {
  appSlug = nameOf(slug ?? '')
}

/**
 * Part of the key of whatever is remembered of a pull request's comments: which of them are the
 * bot's was decided by the name it had then.
 */
export const appName = () => appSlug

/**
 * True when `login` is the bot's own account: the one `handle` says, or the App as GitHub names it.
 * GraphQL leaves out the `[bot]` that REST adds, and a handle may come with it or without. A blank
 * name is nobody's.
 */
export function isBotLogin(login: string | null | undefined, handle: string): boolean {
  const name = nameOf(login ?? '')
  return name !== '' && (name === nameOf(handle) || name === appSlug)
}
