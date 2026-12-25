const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Ids that would make Postgres refuse the whole query are dropped. Asked for ids but none valid
 * is an empty list, not "no filter".
 */
export function uuidsOf(value: string | undefined): string[] | undefined {
  if (!value?.trim()) return undefined
  return value
    .split(',')
    .map((id) => id.trim())
    .filter((id) => UUID_PATTERN.test(id))
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value)
}
