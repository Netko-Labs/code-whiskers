// A model rewords the same finding on every run; titles are compared as word sets.
export const SAME_TITLE = 0.5
export const NEARBY_TITLE = 0.3
export const LINE_WINDOW = 6
// The same claim re-anchored on a sibling file — the hook, then the page, then the types.
export const CROSS_FILE_TITLE = 0.55
export const CROSS_FILE_SHARED_DIRS = 3
export const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'when',
  'can',
  'not',
  'are',
  'but',
  'its',
  'still',
  'may',
  'will',
  'without',
  'instead',
  'than',
  'then',
  'only',
  'now',
  'their',
])
