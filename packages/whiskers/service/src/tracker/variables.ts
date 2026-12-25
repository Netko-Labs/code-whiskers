import { MAX_KEY_TEXT } from './constants'

const VALUE = '<value>'

/** Dates, emails, ids with a few digits in them, hashes, then plain numbers, versions and ports. */
const VARIABLE = new RegExp(
  [
    /\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:?\d\d)?/,
    /[\w.+-]{1,64}@[\w-]{1,63}\.[\w.]+/,
    /(?<![\w-])(?=(?:[A-Za-z_-]*\d){3})[\w-]{10,}(?![\w-])/,
    /0x[\da-fA-F]+/,
    /(?<![A-Za-z\d])(?=\d*[a-fA-F])(?=[a-fA-F]*\d)[\da-fA-F]{8,}(?![A-Za-z\d])/,
    /(?<![A-Za-z_\d])\d+(?:[.,:/-]\d+)*/,
    /(?<=_)\d{3,}(?![A-Za-z\d])/,
  ]
    .map((part) => part.source)
    .join('|'),
  'g',
)

/** `Minified React error #418`, and on iOS `Code: -1001`: the number is all that was said. */
const NUMBER_IS_THE_ERROR = /\bMinified \w+ error #\d|^Code: -?\d+$/

/** Drizzle ends a failed query with the values it was sent. */
const FAILED_QUERY = 'Failed query: '
const QUERY_PARAMS = '\nparams: '

/** `in ($1, $2)` and `in ($1, $2, $3)` are one query, and so are inserts of two and three rows. */
const REPEATED_VALUE = /(\$?<value>)(?:, ?\1)+/g
const REPEATED_ROW = /(\([^()]*\))(?:, ?\1)+/g

// An apostrophe inside a word opens nothing.
const QUOTED = /(?<!\w)(["'`])(?:(?!\1)[\s\S])*\1(?!\w)/g
const SINGLE_QUOTED = /(?<!\w)'[^']*'(?!\w)/g

/** What these quote is a property or a name in the code, and that is what tells two bugs apart. */
const NAMES_CODE = /^(?:Type|Reference|Attribute|Name|Key|NoMethod|Import|ModuleNotFound)Error$/
/** SQL quotes its tables and columns with `"` or a backtick, and its data with `'`. */
const NAMES_SQL =
  /\b(?:constraint|relation|column|table|into|update|from|join|index|schema) ["`]\w/i

function withoutQueryParams(text: string): string {
  const params = text.startsWith(FAILED_QUERY) ? text.indexOf(QUERY_PARAMS) : -1
  return params === -1 ? text : `${text.slice(0, params + QUERY_PARAMS.length)}${VALUE}`
}

/** The text with what differs from one occurrence to the next taken out; anything else stays as is. */
export function withoutValues(text: string): string {
  if (NUMBER_IS_THE_ERROR.test(text)) return text
  return withoutQueryParams(text)
    .slice(0, MAX_KEY_TEXT)
    .replace(VARIABLE, VALUE)
    .replace(REPEATED_VALUE, '$1')
    .replace(REPEATED_ROW, (rows, row: string) => (row.includes(VALUE) ? row : rows))
}

/** Only for a key that also holds a frame: without one, the quoted name may be all that differs. */
export function withoutQuotedValues(text: string, errorType: string): string {
  if (NAMES_CODE.test(errorType)) return text
  return text.replace(NAMES_SQL.test(text) ? SINGLE_QUOTED : QUOTED, VALUE)
}
