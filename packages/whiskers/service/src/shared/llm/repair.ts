/**
 * Cheap models wrap JSON in markdown fences or put prose around the object.
 * Returns the object's text, or null when there's nothing to salvage.
 */
export function repairJsonText(text: string): string | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  const candidate = text.slice(start, end + 1)
  return candidate === text ? null : candidate
}

export async function repairText({ text }: { text: string }): Promise<string | null> {
  return repairJsonText(text)
}
