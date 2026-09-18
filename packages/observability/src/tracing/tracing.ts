import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

const serviceName = process.env.OTEL_SERVICE_NAME ?? 'shift-tracker-api';
const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? 'http://localhost:4318';

const sdk = new NodeSDK({
  resource: new Resource({ [ATTR_SERVICE_NAME]: serviceName }),
  traceExporter: new OTLPTraceExporter({ url: `${otlpEndpoint}/v1/traces` }),
  instrumentations: [
    getNodeAutoInstrumentations({
      // Injects traceId/spanId into every Pino log record so Grafana can correlate a
      // Loki log line with its Tempo trace (TDD §14.2) without touching packages/logging.
      // logKeys renames the instrumentation's default snake_case keys to match the
      // rest of the field contract's camelCase convention (requestId, companyId, ...).
      '@opentelemetry/instrumentation-pino': {
        logKeys: {
          traceId: 'traceId',
          spanId: 'spanId',
          traceFlags: 'traceFlags',
        },
      },
    }),
  ],
});

sdk.start();

process.on('SIGTERM', () => {
  sdk.shutdown().catch(() => undefined);
});
