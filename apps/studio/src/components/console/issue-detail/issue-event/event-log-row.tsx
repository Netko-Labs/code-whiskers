import { TONE_INK } from '@/components/shared/status'
import { clockOf, type EventLogRowProps, offsetOf, toneOf } from '../lib'
import { LongText } from '../shared/long-text'

/** On a narrow screen how bad it is and who wrote it go above the message. */
export function EventLogRow({ line, error }: EventLogRowProps) {
  return (
    <li className="col-span-full grid grid-cols-subgrid py-1 @2xl:py-0.5">
      <span
        title={clockOf(line.timestamp)}
        className="text-right text-2xs text-muted-foreground tabular-nums leading-5"
      >
        {offsetOf(line.timestamp, error)}
      </span>
      <span title={line.service} className="truncate text-muted-foreground @max-2xl:order-1">
        {line.service}
      </span>
      <span className={TONE_INK[toneOf(line.level)]}>{line.level.toLowerCase()}</span>
      <div className="min-w-0 @max-2xl:order-2 @max-2xl:col-span-2 @max-2xl:col-start-2">
        <LongText className="text-foreground">{line.message}</LongText>
      </div>
    </li>
  )
}
