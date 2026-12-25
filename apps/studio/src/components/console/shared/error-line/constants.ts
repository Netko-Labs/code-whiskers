/**
 * `TypeError: x is not a function` up to its first frame, `at render (basket.tsx:48:21)`. Two blanks
 * end it too: a field makes blanks of a trace's line breaks and keeps the indent after them.
 */
export const ERROR_LINE =
  /\b\w*(?:Error|Exception): .+?(?=\s\s|\sat (?:async |new )?\S+?(?::\d| ?\()|\s*$)/s
