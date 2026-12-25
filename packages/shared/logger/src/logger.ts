import pino from 'pino'
import { ERROR_LEVEL, KAWAII_PREFIXES, PLAIN_PREFIX } from './constants'
import { describeError, framesOf } from './describe-error'
import { createKawaiiPrettyStream } from './pretty'

const isDevelopment = process.env.NODE_ENV !== 'production'

/** A line at `error` is a fault of ours and says where it happened. The others stay short. */
const mixin = (about: object, level: number) =>
  level >= ERROR_LEVEL ? { stack: framesOf(Reflect.get(about, 'err')) } : {}

const shared: pino.LoggerOptions = {
  serializers: { err: describeError },
  mixin,
  mixinMergeStrategy: (about, mixed) => ({ ...about, ...mixed }),
}

/**
 * ✧･ﾟ: *✧･ﾟ:* KAWAII LOGGER *:･ﾟ✧*:･ﾟ✧
 *
 * Pretty in dev, JSON in prod for whoever collects the logs (but still cute at heart).
 */
export const logger = isDevelopment
  ? pino({ ...shared, level: process.env.LOG_LEVEL || 'debug' }, createKawaiiPrettyStream())
  : pino({
      ...shared,
      level: process.env.LOG_LEVEL || 'info',
      formatters: {
        level: (label) => ({ level: label, kawaii: KAWAII_PREFIXES[label] ?? PLAIN_PREFIX }),
      },
    })

/** Great for module-specific logging: every line names its module ヾ(＾∇＾) */
export function createLogger(namespace: string) {
  return logger.child({ namespace: `[${namespace}]` })
}
