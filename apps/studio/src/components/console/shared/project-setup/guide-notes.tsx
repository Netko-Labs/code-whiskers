import { GuideNote } from './guide-note'
import { type GuideNotesProps, PROTOBUF_ONLY_NOTE, platformOf } from './lib'

const CODE = 'font-mono text-xs'
const SWITCH =
  'focus-ring cursor-pointer rounded-sm text-foreground underline underline-offset-2 hover:no-underline'

/** What the steps leave out and the next hour asks for. */
export function GuideNotes({ platform, onPlatform }: GuideNotesProps) {
  return (
    <dl className="m-0 grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {platform === 'otlp' ? (
        <>
          <GuideNote term="Errors come from a Sentry SDK">
            An exception on a span stays on its trace; an issue needs the SDK.{' '}
            <button type="button" className={SWITCH} onClick={() => onPlatform('node')}>
              Show the SDK steps
            </button>
          </GuideNote>
          <GuideNote term="Metrics are not kept">
            <code className={CODE}>OTEL_METRICS_EXPORTER=none</code> stops the exporter from sending
            them for nothing.
          </GuideNote>
          <GuideNote term="Why a Collector">{PROTOBUF_ONLY_NOTE}</GuideNote>
        </>
      ) : (
        <>
          <GuideNote term="Name the environment and the release">
            Alert rules and releases go by them. Pass <code className={CODE}>environment</code> and{' '}
            <code className={CODE}>release</code> to init. Most SDKs say production until told
            otherwise, on a laptop too.
          </GuideNote>
          <GuideNote term="Logs and traces come over OpenTelemetry">
            A Sentry SDK sends its errors here, nothing else.{' '}
            <button type="button" className={SWITCH} onClick={() => onPlatform('otlp')}>
              Show the OpenTelemetry steps
            </button>
          </GuideNote>
          {platformOf(platform).isBundled && (
            <GuideNote term="A minified build sends minified stacks">
              CodeWhiskers reads no source maps yet, so a browser frame shows the bundle's own line
              and column.
            </GuideNote>
          )}
        </>
      )}
    </dl>
  )
}
