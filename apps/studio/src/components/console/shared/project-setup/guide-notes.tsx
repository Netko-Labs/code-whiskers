import { CodeText } from '@/components/shared/prose'
import { ExternalLink, INLINE_LINK } from '@/components/shared/text-link'
import { GuideNote } from './guide-note'
import {
  type GuideNotesProps,
  NEXT_ERROR_PAGE_NOTE,
  PROTOBUF_ONLY_NOTE,
  platformOf,
  REPEATS_NOTE,
  TRACE_LINK_DOCS_URL,
} from './lib'

/** What the steps leave out and the next hour asks for. */
export function GuideNotes({ platform, onPlatform }: GuideNotesProps) {
  return (
    <dl className="m-0 grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {platform === 'otlp' ? (
        <>
          <GuideNote term="Errors come from a Sentry SDK">
            An exception on a span stays on its trace; an issue needs the SDK.{' '}
            <button type="button" className={INLINE_LINK} onClick={() => onPlatform('node')}>
              Show the SDK steps
            </button>
          </GuideNote>
          <GuideNote term="Link errors to their traces">
            <CodeText>
              A Sentry SDK gives an error a trace id of its own until its init takes
              OpenTelemetry’s: `integrations: [Sentry.openTelemetryIntegration()]` in Node.js and
              Bun. In Python, install `sentry-sdk[opentelemetry-otlp]`, use `from
              sentry_sdk.integrations.otlp import OTLPIntegration` and pass
              `OTLPIntegration(setup_otlp_traces_exporter=False)` in `integrations`. Leave the SDK’s
              own trace sample rate unset.
            </CodeText>{' '}
            <ExternalLink href={TRACE_LINK_DOCS_URL}>Other languages</ExternalLink>
          </GuideNote>
          <GuideNote term="Metrics are not kept">
            <CodeText>
              `OTEL_METRICS_EXPORTER=none` stops the exporter from sending them for nothing.
            </CodeText>
          </GuideNote>
          <GuideNote term="Why a Collector">
            <CodeText>{PROTOBUF_ONLY_NOTE}</CodeText>
          </GuideNote>
        </>
      ) : (
        <>
          <GuideNote term="Name the environment and the release">
            <CodeText>
              Alert rules and releases go by them. Pass `environment` and `release` to init. Most
              SDKs say production until told otherwise, on a laptop too.
            </CodeText>
          </GuideNote>
          <GuideNote term="Logs and traces come over OpenTelemetry">
            A Sentry SDK sends its errors here, nothing else.{' '}
            <button type="button" className={INLINE_LINK} onClick={() => onPlatform('otlp')}>
              Show the OpenTelemetry steps
            </button>
          </GuideNote>
          {platformOf(platform).skipsRepeats && (
            <GuideNote term="An error that repeats is sent once">
              <CodeText>{REPEATS_NOTE}</CodeText>
            </GuideNote>
          )}
          {platform === 'nextjs' && (
            <GuideNote term="Your own error pages report nothing">
              <CodeText>{NEXT_ERROR_PAGE_NOTE}</CodeText>
            </GuideNote>
          )}
          {platformOf(platform).isBundled && (
            <GuideNote term="A minified build sends minified stacks">
              CodeWhiskers reads no source maps yet, so a browser frame shows the bundle’s own line
              and column.
            </GuideNote>
          )}
        </>
      )}
    </dl>
  )
}
