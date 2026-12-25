export const HIDDEN = '[hidden]'

/**
 * Names whose value opens something. Sentry's own servers mask these; here the payload is stored as
 * sent, so the mask is on the way out: a reader needs to know one was there, never what it was.
 */
export const CREDENTIAL_NAME =
  /authorization|auth$|cookie|passw(?:or)?d|passphrase|(?:^|[-_])pass$|[-_]pwd$|secret|token|api[-_]?key|private[-_]?key|credential/i
/** Hidden as a number too, unlike a credential's name: `input_tokens` counts something. */
export const PAYMENT_NAME = /card[-_]?num|cvv|cvc|security[-_]?code/i
