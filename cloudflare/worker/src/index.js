const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const nowIso = () => new Date().toISOString();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getExperiment(db) {
  const row = await db.prepare(
    "SELECT id, active, delay_ms, expires_at, started_at FROM experiment_state WHERE id = 'current'"
  ).first();

  if (!row) return { active: false, delay_ms: 500, expires_at: null, id: null, started_at: null };

  if (row.active && row.expires_at && Date.now() >= row.expires_at) {
    await db.prepare(
      "UPDATE experiment_state SET active = 0, expires_at = NULL WHERE id = 'current'"
    ).run();
    await addEvent(db, "experiment_expired", "Latency experiment expired automatically");
    return { ...row, active: false, expires_at: null };
  }
  return { ...row, active: Boolean(row.active) };
}

async function addEvent(db, type, message, extra = {}) {
  await db.prepare(
    "INSERT INTO events (type, message, extra_json, at) VALUES (?, ?, ?, ?)"
  ).bind(type, message, JSON.stringify(extra), nowIso()).run();
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)].toFixed(2));
}

async function handleMetrics(db) {
  const experiment = await getExperiment(db);
  const rows = await db.prepare(
    "SELECT trace_id, endpoint, latency_ms, injected_ms, status_code, at, experiment_active FROM samples ORDER BY id DESC LIMIT 120"
  ).all();
  const samples = rows.results || [];
  const baselineValues = samples.filter(x => x.injected_ms === 0).map(x => x.latency_ms);
  const latencies = samples.map(x => x.latency_ms);
  const baseline = baselineValues.length
    ? Number((baselineValues.reduce((a, b) => a + b, 0) / baselineValues.length).toFixed(2))
    : 35;
  const avg = latencies.length
    ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2))
    : 0;
  const eventRows = await db.prepare(
    "SELECT type, message, extra_json, at FROM events ORDER BY id DESC LIMIT 12"
  ).all();
  const events = (eventRows.results || []).map(e => ({
    type: e.type, message: e.message, at: e.at,
    ...(e.extra_json ? JSON.parse(e.extra_json) : {})
  }));
  const latest = [...samples].reverse();

  return {
    system_status: experiment.active ? "degraded" : "healthy",
    experiment,
    requests: samples.length,
    avg_latency_ms: avg,
    baseline_latency_ms: baseline,
    p50_latency_ms: percentile(latencies, 50),
    p95_latency_ms: percentile(latencies, 95),
    p99_latency_ms: percentile(latencies, 99),
    error_rate: 0,
    uptime: 99.9,
    latest,
    events,
    services: [
      { name: "Frontend", status: "healthy", latency_ms: 12 },
      { name: "API Gateway", status: "healthy", latency_ms: 18 },
      { name: "User Service", status: "healthy", latency_ms: 98 },
      { name: "Payment Service", status: experiment.active ? "degraded" : "healthy",
        latency_ms: samples.length ? samples[0].latency_ms : 35 },
      { name: "Order Service", status: "healthy", latency_ms: 103 }
    ]
  };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (!env.DB) return json({ error: "D1 binding DB is not configured" }, 500);

    const url = new URL(request.url);
    const path = url.pathname;
    const db = env.DB;

    try {
      if (path === "/" && request.method === "GET") {
        return json({ name: "TraceForge API", status: "healthy", runtime: "cloudflare-workers" });
      }
      if (path === "/api/health" && request.method === "GET") {
        return json({ status: "healthy", service: "traceforge-api", storage: "cloudflare-d1" });
      }
      if (path === "/api/metrics" && request.method === "GET") {
        return json(await handleMetrics(db));
      }
      if (path === "/api/experiments/latency" && request.method === "POST") {
        const payload = await request.json();
        const delay = Number(payload.delay_ms ?? 500);
        const duration = Number(payload.duration_seconds ?? 60);
        if (!Number.isInteger(delay) || delay < 1 || delay > 2000) {
          return json({ detail: "delay_ms must be an integer from 1 to 2000" }, 422);
        }
        if (!Number.isInteger(duration) || duration < 5 || duration > 600) {
          return json({ detail: "duration_seconds must be an integer from 5 to 600" }, 422);
        }
        const current = await getExperiment(db);
        if (current.active) return json({ detail: "An experiment is already active. Stop it first." }, 409);

        const id = crypto.randomUUID();
        const startedAt = nowIso();
        const expiresAt = Date.now() + duration * 1000;
        await db.prepare(
          `INSERT INTO experiment_state (id, active, delay_ms, expires_at, started_at)
           VALUES ('current', 1, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET active=1, delay_ms=excluded.delay_ms,
           expires_at=excluded.expires_at, started_at=excluded.started_at`
        ).bind(delay, expiresAt, startedAt).run();
        const event = {
          type: "experiment_started",
          message: `Injected ${delay}ms latency into Payment Service`,
          experiment_id: id, delay_ms: delay, at: startedAt
        };
        await addEvent(db, event.type, event.message, { experiment_id: id, delay_ms: delay });
        return json({ status: "running", experiment: event, duration_seconds: duration });
      }
      if (path === "/api/experiments/latency" && request.method === "DELETE") {
        const current = await getExperiment(db);
        await db.prepare(
          "UPDATE experiment_state SET active = 0, expires_at = NULL WHERE id = 'current'"
        ).run();
        await addEvent(db, "experiment_stopped", "Latency injection disabled");
        return json({ status: "stopped", was_active: current.active });
      }
      if (path === "/api/demo/payment" && request.method === "GET") {
        const experiment = await getExperiment(db);
        const injected = experiment.active ? experiment.delay_ms : 0;
        const started = Date.now();
        if (injected) await sleep(injected);
        await sleep(35);
        const elapsed = Date.now() - started;
        const traceId = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
        await db.prepare(
          `INSERT INTO samples (trace_id, endpoint, latency_ms, injected_ms, status_code, at, experiment_active)
           VALUES (?, 'GET /api/demo/payment', ?, ?, 200, ?, ?)`
        ).bind(traceId, elapsed, injected, nowIso(), injected > 0 ? 1 : 0).run();
        await db.prepare(
          "DELETE FROM samples WHERE id NOT IN (SELECT id FROM samples ORDER BY id DESC LIMIT 120)"
        ).run();
        return json({
          service: "payment-service",
          result: "payment_authorized",
          message: "Demo payment request completed"
        }, 200);
      }
      return json({ detail: "Not found" }, 404);
    } catch (error) {
      return json({ detail: "TraceForge API error", message: String(error?.message || error) }, 500);
    }
  }
};
