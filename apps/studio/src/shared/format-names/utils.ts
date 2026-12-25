const LIST = new Intl.ListFormat('en')
const NAMES_SHOWN = 3

/** Every one of them: `errors`, `errors and logs`, `errors, logs, and spans`. */
export const formatList = (parts: string[]): string => LIST.format(parts)

/** One short phrase however many there are: `acme`, `acme and beta`, `acme, beta, and 38 more`. */
export function formatNames(names: string[]): string {
  if (names.length <= NAMES_SHOWN) return LIST.format(names)
  const shown = names.slice(0, NAMES_SHOWN - 1)
  return LIST.format([...shown, `${(names.length - shown.length).toLocaleString('en-US')} more`])
}
