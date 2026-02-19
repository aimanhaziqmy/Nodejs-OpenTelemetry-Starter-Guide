/*app.js*/
// IMPORTANT: instrumentation.js must be imported before any other modules
require('./instrumentation');

const express = require('express');
const { trace, metrics, context } = require('@opentelemetry/api');
const { logs } = require('@opentelemetry/api-logs');

const app = express();
const PORT = parseInt(process.env.PORT || '8081');

// Get a tracer
const tracer = trace.getTracer('node-otel-example', '1.0.0');
// Get a meter
const meter = metrics.getMeter('node-otel-example', '1.0.0');
// Get a logger
const logger = logs.getLogger('node-otel-example', '1.0.0');

// Create a counter metric
const requestCounter = meter.createCounter('http_requests_total', {
    description: 'Count all incoming requests',
});

// Create a histogram metric
const requestDuration = meter.createHistogram('http_request_duration', {
    description: 'Duration of HTTP requests',
    unit: 'ms',
});

// Create an UpDownCounter metric
const activeRequestsCounter = meter.createUpDownCounter('http_active_requests', {
    description: 'Number of active HTTP requests',
});

app.use((req, res, next) => {
    activeRequestsCounter.add(1);
    res.on('finish', () => {
        activeRequestsCounter.add(-1);
    });
    next();
});

app.get('/', (req, res) => {
    // Manual Span
    const span = tracer.startSpan('handle_root_request');

    // Add attributes to the span
    span.setAttribute('http.method', 'GET');
    span.setAttribute('http.route', '/');

    // Record a metric
    requestCounter.add(1, { route: '/' });

    // Log something
    logger.emit({
        severityText: 'INFO',
        body: 'Handling root request',
        attributes: { 'http.route': '/' },
    });

    // Simulate work
    setTimeout(() => {
        span.end();
        res.send('Hello OpenTelemetry!');
    }, 100);
});

app.get('/rolldice', (req, res) => {
    const span = tracer.startSpan('roll_dice');
    const startTime = Date.now();

    const result = Math.floor(Math.random() * 6) + 1;

    span.setAttribute('dice.value', result);

    // Add an event to the span
    span.addEvent('Rolled the dice', { result: result.toString() });

    if (result === 6) {
        logger.emit({
            severityText: 'WARN',
            body: 'Rolled a 6! High value.',
            attributes: { 'dice.value': result },
        });
    } else {
        logger.emit({
            severityText: 'INFO',
            body: 'Rolled a dice',
            attributes: { 'dice.value': result },
        });
    }

    requestCounter.add(1, { route: '/rolldice' });

    // Record duration
    const duration = Date.now() - startTime;
    requestDuration.record(duration, { route: '/rolldice' });

    span.end();
    res.json({ result: result });
});

app.listen(PORT, () => {
    console.log(`Listening on http://localhost:${PORT}`);
});
