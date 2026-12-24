/**
 * Untrusted text between tags it cannot close, however it spells them. The tag is broken where it
 * stands: taking it out would let the text around it close up into another one.
 */
export function fenced(tag: string, text: string): string {
  const spelled = new RegExp(`<(?=\\s*/?\\s*${tag}\\b)`, 'gi')
  return `<${tag}>\n${text.replace(spelled, '&lt;')}\n</${tag}>`
}
