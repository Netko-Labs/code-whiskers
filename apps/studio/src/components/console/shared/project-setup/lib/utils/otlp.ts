import { OTLP_KEY_HEADER } from '../constants'

/**
 * What an OpenTelemetry SDK reads when it starts; it appends `/v1/logs` and `/v1/traces` itself.
 * The key has a header of its own because this variable is encoded like a URL: the space in
 * `Bearer <key>` would have to be escaped. Metrics are off, as there is nowhere for them to go.
 */
export const otlpEnv = (origin: string, publicKey: string, service = 'my-service'): string =>
  [
    `OTEL_SERVICE_NAME=${service}`,
    'OTEL_RESOURCE_ATTRIBUTES=service.version=1.0.0,deployment.environment.name=production',
    `OTEL_EXPORTER_OTLP_ENDPOINT=${origin}/otlp`,
    'OTEL_EXPORTER_OTLP_PROTOCOL=http/json',
    `OTEL_EXPORTER_OTLP_HEADERS=${OTLP_KEY_HEADER}=${publicKey}`,
    'OTEL_METRICS_EXPORTER=none',
  ].join('\n')
