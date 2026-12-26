/** Whatever has no handler of its own the router answers with an empty page, and with it a 200. */
export const onlyTakes = (allow: string, hint: string) => (): Response =>
  Response.json({ error: hint }, { status: 405, headers: { allow } })

/** For an address somebody tries in a browser: that it is right, and who sends there. */
export const postOnly = (who: string) => onlyTakes('POST', `Send a POST: ${who}`)
