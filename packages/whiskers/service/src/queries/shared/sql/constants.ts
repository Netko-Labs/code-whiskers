/** What JavaScript calls a blank, for a Postgres pattern: there `\s` depends on the locale. */
export const BLANKS = String.raw`[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+`
