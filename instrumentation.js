/*instrumentation.js*/
// Require dependencies
const { NodeSDK } = require('@opentelemetry/sdk-node');
const { ConsoleSpanExporter, SimpleSpanProcessor } = require('@opentelemetry/sdk-trace-node');
const {
    PeriodicExportingMetricReader,
    ConsoleMetricExporter,
} = require('@opentelemetry/sdk-metrics');
const { resourceFromAttributes } = require('@opentelemetry/resources');
const {
    SEMRESATTRS_SERVICE_NAME,
    SEMRESATTRS_SERVICE_VERSION,
} = require('@opentelemetry/semantic-conventions');
const { OTLPTraceExporter: OTLPTraceExporterGrpc } = require('@opentelemetry/exporter-trace-otlp-grpc');
const { OTLPTraceExporter: OTLPTraceExporterHttp } = require('@opentelemetry/exporter-trace-otlp-http');
const { OTLPMetricExporter: OTLPMetricExporterGrpc } = require('@opentelemetry/exporter-metrics-otlp-grpc');
const { OTLPMetricExporter: OTLPMetricExporterHttp } = require('@opentelemetry/exporter-metrics-otlp-http');
const { OTLPLogExporter: OTLPLogExporterGrpc } = require('@opentelemetry/exporter-logs-otlp-grpc');
const { OTLPLogExporter: OTLPLogExporterHttp } = require('@opentelemetry/exporter-logs-otlp-http');
const { SimpleLogRecordProcessor, ConsoleLogRecordExporter } = require('@opentelemetry/sdk-logs');
const { diag, DiagConsoleLogger, DiagLogLevel } = require('@opentelemetry/api');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');

// Optional: Enable diagnostic logging to see what's happening
diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.INFO);

// Configuration constant to switch between HTTP and gRPC
// You can set this via environment variable: OTEL_EXPORTER_PROTOCOL=grpc or http
const PROTOCOL = process.env.OTEL_EXPORTER_PROTOCOL || 'http';

console.log(`Initializing OpenTelemetry with protocol: ${PROTOCOL}`);

// --- Traces ---
let traceExporter;
if (PROTOCOL === 'grpc') {
    traceExporter = new OTLPTraceExporterGrpc(); // Defaults to localhost:4317
} else {
    traceExporter = new OTLPTraceExporterHttp(); // Defaults to localhost:4318/v1/traces
}

// --- Metrics ---
let metricExporter;
if (PROTOCOL === 'grpc') {
    metricExporter = new OTLPMetricExporterGrpc(); // Defaults to localhost:4317
} else {
    metricExporter = new OTLPMetricExporterHttp(); // Defaults to localhost:4318/v1/metrics
}

// --- Logs ---
let logExporter;
if (PROTOCOL === 'grpc') {
    logExporter = new OTLPLogExporterGrpc(); // Defaults to localhost:4317
} else {
    logExporter = new OTLPLogExporterHttp(); // Defaults to localhost:4318/v1/logs
}

// Resource Configuration
// The Resource constructor is not exported in newer versions of @opentelemetry/resources.
// use resourceFromAttributes instead.

const sdk = new NodeSDK({
    resource: resourceFromAttributes({
        [SEMRESATTRS_SERVICE_NAME]: 'node-otel-example',
        [SEMRESATTRS_SERVICE_VERSION]: '1.0.0',
    }),
    // Use ConsoleSpanExporter to see traces in the console
    // Note: 'spanProcessor' is deprecated in newer SDKs in favor of 'spanProcessors' array or specific methods, 
    // but NodeSDK config accepts 'traceExporter' which it wraps in a BatchSpanProcessor by default, 
    // OR 'spanProcessor' (singular) for a specific one. 
    // To allow MULTIPLE exporters (OTLP + Console), we would typically need a custom TracerProvider.
    // However, NodeSDK's configuration object allows 'spanProcessors' (plural) in some versions or we stick to one.
    // For this tutorial, we want BOTH. NodeSDK doesn't easily support array of exporters in 'traceExporter' prop directly without provider.
    // Let's settle on using the OTLP exporter as the primary one for 'traceExporter' (which uses BatchProcessor)
    // and add ConsoleSpanExporter via 'spanProcessor' (SimpleProcessor) for immediate feedback.

    traceExporter: traceExporter, // Exports to OTLP (Docker/Backend)

    // Auxiliary processor for Console outputs (Training purpose)
    spanProcessor: new SimpleSpanProcessor(new ConsoleSpanExporter()),

    // Metrics
    // We can't easily add TWO metric readers in the simple NodeSDK config object in all versions without 'metricReaders' array.
    // If we want OTLP metrics too, we need to pass a reader that has the OTLP exporter.
    // Let's try to pass the OTLP exporter as the Reader's exporter if we weren't doing console.
    // For this tutorial, let's prioritize Console as requested, but keeping OTLP ready.
    // actually, updated NodeSDK supports `metricReaders` array.
    metricReaders: [
        new PeriodicExportingMetricReader({
            exporter: new ConsoleMetricExporter(),
            exportIntervalMillis: 5000,
        }),
        new PeriodicExportingMetricReader({
            exporter: metricExporter, // The OTLP Exporter
            exportIntervalMillis: 1000,
        })
    ],

    // Logs
    // For OTLP Logs, we'd add another processor. 
    // NodeSDK config: logRecordProcessors (plural) is supported in newer versions.
    logRecordProcessors: [
        new SimpleLogRecordProcessor(new ConsoleLogRecordExporter()),
        new SimpleLogRecordProcessor(logExporter) // OTLP Log Exporter
    ],

    instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start();

console.log('OpenTelemetry SDK started');

// Graceful shutdown
process.on('SIGTERM', () => {
    sdk.shutdown()
        .then(() => console.log('Tracing terminated'))
        .catch((error) => console.log('Error terminating tracing', error))
        .finally(() => process.exit(0));
});

module.exports = sdk;
