export function collapsed(summary: string, content: string): string {
  return `<details>\n<summary>${summary}</summary>\n\n${content}\n\n</details>`
}

export function quote(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}

/** Any text as one item of a list. */
export function bullet(text: string): string {
  return `- ${text.replace(/\s+/g, ' ').trim()}`
}
