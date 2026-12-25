import pino from 'pino'
import pretty from 'pino-pretty'
import {
  BRIGHT,
  BRIGHT_MAGENTA,
  CYAN,
  DIM,
  GRAY,
  GREEN,
  KAWAII_PREFIXES,
  LEVEL_COLORS,
  METHOD_COLORS,
  PLAIN_PREFIX,
  RED,
  RESET,
  STANDARD_KEYS,
  YELLOW,
} from './constants'

function statusColorOf(status: number): string {
  if (status >= 500) return RED
  if (status >= 400) return YELLOW
  if (status >= 300) return CYAN
  return status >= 200 ? GREEN : GRAY
}

function durationColorOf(ms: number): string {
  if (ms < 100) return GREEN
  return ms < 500 ? YELLOW : RED
}

function formatValue(key: string, value: unknown): string {
  if (key === 'duration' && typeof value === 'number') {
    return `${durationColorOf(value)}${value}ms${RESET}`
  }
  if (key === 'path' && typeof value === 'string') return `${BRIGHT_MAGENTA}${value}${RESET}`
  if (key === 'status' && typeof value === 'number') {
    return `${statusColorOf(value)}${value}${RESET}`
  }
  if (key === 'method' && typeof value === 'string') {
    return `${METHOD_COLORS[value.toUpperCase()] ?? ''}${value}${RESET}`
  }
  return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value)
}

/** pino may send milliseconds, the same as text, an ISO date or nothing. */
function dateOf(timestamp: unknown): Date {
  const isKnown = typeof timestamp === 'number' || typeof timestamp === 'string'
  const milliseconds = Number(timestamp)
  const date = new Date(Number.isNaN(milliseconds) ? String(timestamp) : milliseconds)
  return isKnown && !Number.isNaN(date.getTime()) ? date : new Date()
}

/** Custom kawaii prettifier stream for maximum kawaii energy (◕ᴗ◕✿) */
export function createKawaiiPrettyStream() {
  return pretty({
    colorize: true,
    ignore: 'pid,hostname',
    messageFormat: (log, messageKey) => {
      const level = pino.levels.labels[log.level as number] || 'info'
      const prefix = `${LEVEL_COLORS[level] ?? ''}${BRIGHT}${KAWAII_PREFIXES[level] ?? PLAIN_PREFIX}${RESET}`
      const extras = Object.keys(log)
        .filter((key) => !STANDARD_KEYS.includes(key))
        .map((key) => `${DIM}${key}=${RESET}${formatValue(key, log[key])}`)
      const said = `${prefix} ${log[messageKey]}`
      return extras.length > 0 ? `${said} ${DIM}│${RESET} ${extras.join(' ')}` : said
    },
    customPrettifiers: {
      time: (timestamp) => {
        const time = dateOf(timestamp).toLocaleTimeString('ja-JP', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
        return `${DIM}[${time}]${RESET}`
      },
      level: (level) => {
        const name = pino.levels.labels[Number(level)] || 'info'
        return `${LEVEL_COLORS[name] ?? ''}${name.toUpperCase().padEnd(5)}${RESET}`
      },
      stack: (frames) => `\n${frames}`,
    },
  })
}
