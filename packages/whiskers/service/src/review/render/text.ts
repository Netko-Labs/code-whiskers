export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

export function collapsed(summary: string, content: string): string {
  return `<details>\n<summary>${summary}</summary>\n\n${content}\n\n</details>`
}

/** Any text as one item of a list. */
export function bullet(text: string): string {
  return `- ${text.replace(/\s+/g, ' ').trim()}`
}
