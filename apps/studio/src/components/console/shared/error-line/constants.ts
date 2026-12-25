const NAME = String.raw`\w*(?:Error|Exception)`

/** `at render (basket.tsx:48:21)` */
const FRAME = String.raw`\sat (?:async |new )?\S+?(?::\d| ?\()`

/** `[TypeError: fetch failed] {` of Node, `… in basket.php:3 Stack trace:` of PHP. */
const EXTRAS = String.raw`\] \{|(?: and defined)? in \S+:\d+\sStack trace:`

export const PYTHON_TRACE = 'Traceback (most recent call last):'

/** Python ends with the error. The code it shows above can read like one: `except KeyError: retry()`. */
export const LAST_ERROR = new RegExp(
  String.raw`^.*\b(?<name>${NAME})(?:: (?<message>\S.*?))?\s*$`,
  's',
)

/**
 * How the others print what was thrown; what it was caused by comes after it. A field makes a blank
 * of every line break and keeps the indent behind it, so two blanks end a message as well. Where an
 * end is required it is looked for within 1,000 characters, all that a title holds.
 */
export const PRINTED_ERRORS: RegExp[] = [
  // JavaScript, the JVM, .NET, PHP: `TypeError [ERR_INVALID_ARG_TYPE]: x`, `LogicException(code: 0): x`
  new RegExp(
    String.raw`\b(?<name>${NAME})(?: \[\w+\]|\(code: \d+\))?: (?<message>\S.*?)(?=\s\s|${FRAME}|${EXTRAS}|\s*$)`,
    's',
  ),
  // The same without a message: `java.lang.NullPointerException`
  new RegExp(String.raw`\b(?<name>${NAME})(?=:?\s*${FRAME})`, 's'),
  // Bun: `error: x` for an Error, and `ENOENT: x` for one of the system
  new RegExp(
    String.raw`\b(?<name>error|E(?!RROR)[A-Z]{2,}): (?!Uncaught )(?<message>\S.{0,1000}?)(?=\s\s|${FRAME})`,
    's',
  ),
  // Ruby: `basket.rb:8:in 'total': no prices (BasketError)`
  /:in [`'][^']{1,200}': (?<message>.{1,1000}?) \((?<name>[A-Z][\w:]*)\)/s,
  // Go and Rust, without a name: `panic: no prices`, `panicked at basket.rs:4:38: no prices`
  /\b(?:panic|panicked at \S+):\s(?<message>\S.*?)(?=\s\s|\s\[recovered|\snote: run with|\s*$)/s,
]
