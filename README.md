# Learning OpenTelemetry with Node.js

Welcome! This project is a hands-on guide to understanding **OpenTelemetry (OTel)**. It demonstrates how to instrument a Node.js application and visualize the data using industry-standard tools.

## 🏗️ Architecture: How it Works

Understanding the flow of data is key:

```mermaid
graph LR
    App[Node.js App] -- OTLP (Traces/Metrics) --> Collector[OTel Collector]
    Collector -- Metrics --> Prometheus[Prometheus]
    Collector -- Traces --> Jaeger[Jaeger]
    Browser -- View Dashboard --> Grafana[Grafana]
    Browser -- View Dashboard --> Jaeger
```

1.  **Node.js App**: Generates telemetry data (Traces, Metrics, Logs) using the OTel SDK.
2.  **OTel Collector**: The "middleman." It receives data from the app, processes it, and sends it to different backends.
3.  **Prometheus**: A database heavily used for **Metrics** (numbers, counts).
4.  **Jaeger**: A tool for visualizing **Traces** (request latency, errors).
5.  **Grafana**: A dashboard tool that pulls data from Prometheus to make pretty charts.

---

## 🚀 Step-by-Step Tutorial

### Step 1: Start the Observability Stack
Instead of installing Prometheus/Jaeger manually, we use Docker to run them all at once.

1.  Open your terminal in this folder.
2.  Run:
    ```bash
    docker-compose up -d
    ```
    *Explanation*: This reads `docker-compose.yml` and downloads/starts the containers for Collector, Prometheus, Jaeger, and Grafana.

### Step 2: Start the Application
Now let's run the app that generates the data.

1.  Install dependencies:
    ```bash
    npm install
    ```
2.  Start the server:
    ```bash
    node app.js
    ```
    * **What happens?**: `instrumentation.js` runs first (loaded via `require` at the top of `app.js`). It initializes the SDK and connects to the Collector started in Step 1.

### Step 3: Generate Traffic
The app needs to receive requests to generate data.

Open a **new terminal** and run:
```bash
curl http://localhost:8081/
curl http://localhost:8081/rolldice
curl http://localhost:8081/rolldice
```

---

## 📊 Seeing the Data

### 1. Traces (in Jaeger)
**Goal**: See how long requests took and what happened inside them.

1.  Open [http://localhost:16686](http://localhost:16686) in your browser.
2.  Select **node-otel-example** from the Service dropdown.
3.  Click **Find Traces**.
    *   **Interpretation**: The bars show the timeline. The "Root Span" is the total time. Child spans (like `roll_dice`) show internal steps.

### 2. Metrics (in Prometheus)
**Goal**: See counts and statistics.

1.  Open [http://localhost:9090](http://localhost:9090).
2.  In the search bar, type: `http_requests_total` and click **Execute**.
    *   **Interpretation**: You'll see the total count of requests per route.
3.  Try querying the custom metric we added: `http_active_requests`.

### 3. Detailed Logs (in Terminal)
**Goal**: See what OTel is sending "under the hood."

Look at your `node app.js` terminal. We configured a **Console Exporter** so you can see the raw JSON data.
*   **Traces**: Look for `Span` objects.
*   **Metrics**: Look for `ResourceMetrics` (exported every 5 seconds).

---

## 📂 Project Files Explained

For the curious learner, here is what each file does:

-   **`instrumentation.js`**: The most important file.
    -   Configures the **SDK**.
    -   Sets up **Exporters** (Console & OTLP).
    -   Must be running *before* your app code.
-   **`app.js`**:
    -   Standard Express app.
    -   Shows **Manual Instrumentation** (creating your own spans/metrics) in the `/rolldice` route.
-   **`otel-collector-config.yaml`**:
    -   Configures the Collector to listen on port 4317/4318 and forward data to Prometheus/Jaeger.
-   **`docker-compose.yml`**:
    -   Defines the network of observability tools.

---

## 🎓 Challenge: Add a New API

Ready to test your skills? Try adding a new route `/orders` to `app.js`.

### Instructions

1.  **Define the Route**:
    ```javascript
    app.get('/orders', (req, res) => {
      // Your code here
    });
    ```

2.  **Add a Trace (Span)**:
    -   Get a manual span: `const span = tracer.startSpan('process_order');`
    -   Add an attribute: `span.setAttribute('order.id', '12345');`
    -   **Important**: Don't forget to end it! `span.end();`

3.  **Add a Metric (Counter)**:
    -   Create a counter at the top of your file: `const orderCounter = meter.createCounter('orders_processed');`
    -   Increment it in your route: `orderCounter.add(1);`

4.  **Add a Log**:
    -   Log the event:
        ```javascript
        logger.emit({
            severityText: 'INFO',
            body: 'Order processed',
            attributes: { 'order.id': '12345' }
        });
        ```

5.  **Test It**:
    -   Restart `node app.js`.
    -   Run `curl http://localhost:8081/orders`.
    -   Check **Jaeger** for the `process_order` span and **Prometheus** for `orders_processed`.

## 🛑 Cleanup
To stop the Docker containers:
```bash
docker-compose down
```
