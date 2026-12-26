/**
 * `passed` on the last round's verdict. `blocked`: the docs pushed are not read, but blockers are to
 * be checked again, or files read again that the base branch changed as well. `reviewable`: it is not
 * known to be docs only, or has to be read all the same.
 */
export type DocsOnlyOutcome = 'passed' | 'blocked' | 'reviewable'
