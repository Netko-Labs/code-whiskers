export const SIGN_IN_PATH = '/sign-in'
export const CONSOLE_PATH = '/console'

/** Where a sign-in ends anyway: not worth carrying in the address. */
export const CONSOLE_HOMES = [CONSOLE_PATH, `${CONSOLE_PATH}/`, `${CONSOLE_PATH}/overview`]

/** Only there to resolve a path against; anything that escapes it was never ours. */
export const PATH_ORIGIN = 'https://console.invalid'
