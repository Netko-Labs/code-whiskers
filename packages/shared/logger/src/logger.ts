import pino from 'pino'
import { KAWAII_PREFIXES, PLAIN_PREFIX } from './constants'
import { describeError } from './describe-error'
import { createKawaiiPrettyStream } from './pretty'

const isDevelopment = process.env.NODE_ENV !== 'production'
const serializers = { err: describeError }

/**
 * ✧･ﾟ: *✧･ﾟ:* KAWAII LOGGER *:･ﾟ✧*:･ﾟ✧
 *
 * Pretty in dev, JSON in prod for whoever collects the logs (but still cute at heart).
 */
export const logger = isDevelopment
  ? pino({ level: process.env.LOG_LEVEL || 'debug', serializers }, createKawaiiPrettyStream())
  : pino({
      level: process.env.LOG_LEVEL || 'info',
      serializers,
      formatters: {
        level: (label) => ({ level: label, kawaii: KAWAII_PREFIXES[label] ?? PLAIN_PREFIX }),
      },
    })

/** Great for module-specific logging: every line names its module ヾ(＾∇＾) */
export function createLogger(namespace: string) {
  return logger.child({ namespace: `[${namespace}]` })
}
