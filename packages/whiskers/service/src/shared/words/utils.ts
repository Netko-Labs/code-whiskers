export function plural(count: number, noun: string): string {
  return `${count.toLocaleString('en')} ${noun}${count === 1 ? '' : 's'}`
}

/** The first `max` by name, the others by their number. */
export function listed(names: string[], max: number): string {
  const more = names.length - max
  return `${names.slice(0, max).join(', ')}${more > 0 ? ` and ${more} more` : ''}`
}

/** A name somebody else chose, as code: a backtick in it, or a blank line, would end the span. */
export function asCode(name: string): string {
  return `\`${name.replace(/[`\r\n]/g, '')}\``
}

/** Never ends on half of a character that takes two. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '')}…`
}
