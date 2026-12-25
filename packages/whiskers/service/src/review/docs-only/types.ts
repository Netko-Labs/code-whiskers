/**
 * `passed` on the last round's verdict. `blocked`: no more to read, but blockers to check again.
 * `reviewable`: it is not known to be docs only, or has to be read all the same.
 */
export type DocsOnlyOutcome = 'passed' | 'blocked' | 'reviewable'
