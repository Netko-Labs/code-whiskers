import { OTLP_KEY_HEADER, TEST_ERROR_MESSAGE, TEST_LOG_MESSAGE } from '../constants'
import type { GuideContext, GuideStep } from '../types'
import { dsnPartsOf } from './dsn'
import { otlpEnv } from './otlp'

/** Any other Sentry SDK takes the DSN as it is; curl proves the DSN without one. */
export const otherSdkGuide = ({ dsn }: GuideContext): GuideStep[] => {
  const { origin, publicKey, projectId } = dsnPartsOf(dsn)
  return [
    { title: 'Give the DSN to your SDK’s init', code: dsn },
    {
      title: 'Or report a test error without an SDK',
      code: [
        `curl '${origin}/api/${projectId}/store/' \\`,
        `  -H 'content-type: application/json' \\`,
        `  -H 'x-sentry-auth: Sentry sentry_version=7, sentry_key=${publicKey}' \\`,
        `  -d '{"message":"${TEST_ERROR_MESSAGE}","level":"error"}'`,
      ].join('\n'),
    },
  ]
}

function testLogBody(service: string): string {
  return JSON.stringify({
    resourceLogs: [
      {
        resource: { attributes: [{ key: 'service.name', value: { stringValue: service } }] },
        scopeLogs: [
          { logRecords: [{ severityText: 'INFO', body: { stringValue: TEST_LOG_MESSAGE } }] },
        ],
      },
    ],
  })
}

/** JavaScript and PHP exporters send JSON when asked; `PROTOBUF_ONLY_NOTE` is for the others. */
export const otlpGuide = ({ dsn, service }: GuideContext): GuideStep[] => {
  const { origin, publicKey } = dsnPartsOf(dsn)
  return [
    {
      title:
        'JavaScript or PHP: set these where the app runs. PHP reads none without `OTEL_PHP_AUTOLOAD_ENABLED=true`',
      code: otlpEnv(origin, publicKey, service),
    },
    {
      title: 'Any other language: export to a Collector with this config',
      code: [
        'receivers:',
        '  otlp:',
        '    protocols:',
        '      grpc:',
        '      http:',
        '',
        'exporters:',
        '  otlp_http:',
        `    endpoint: ${origin}/otlp`,
        '    encoding: json',
        '    headers:',
        `      ${OTLP_KEY_HEADER}: ${publicKey}`,
        '',
        'service:',
        '  pipelines:',
        '    logs:',
        '      receivers: [otlp]',
        '      exporters: [otlp_http]',
        '    traces:',
        '      receivers: [otlp]',
        '      exporters: [otlp_http]',
      ].join('\n'),
    },
    {
      title: 'Or send a test log without an SDK',
      code: [
        `curl '${origin}/otlp/v1/logs' \\`,
        `  -H 'content-type: application/json' \\`,
        `  -H '${OTLP_KEY_HEADER}: ${publicKey}' \\`,
        `  -d '${testLogBody(service)}'`,
      ].join('\n'),
    },
  ]
}
