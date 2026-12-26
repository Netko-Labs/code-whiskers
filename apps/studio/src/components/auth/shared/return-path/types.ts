export type SignInSearch = {
  /** A page of the console, where the person was going. */
  redirect?: string
  /** better-auth's code for a sign-in that did not finish. */
  error?: string
  /** They left to come in as someone else, so GitHub has to ask which account. */
  account?: 'other'
  /** Their session ended while they had the console open. */
  ended?: true
}
