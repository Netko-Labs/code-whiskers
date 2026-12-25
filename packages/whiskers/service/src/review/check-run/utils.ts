/** A time as the Checks API writes it. */
export const inSeconds = (time: Date): string => time.toISOString().replace(/\.\d+Z$/, 'Z')
