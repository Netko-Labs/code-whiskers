/** For an address somebody tries in a browser: that it is right, and who sends there. */
export const postOnly = (who: string) => (): Response =>
  Response.json({ error: `Send a POST: ${who}` }, { status: 405, headers: { allow: 'POST' } })
