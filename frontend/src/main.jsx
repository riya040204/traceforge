import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Cloud,
  Code2,
  Command,
  Download,
  ExternalLink,
  Filter,
  FlaskConical,
  Gauge,
  GitBranch,
  Layers3,
  Menu,
  MoreHorizontal,
  Network,
  Pause,
  Play,
  RefreshCw,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Signal,
  Square,
  Terminal,
  Timer,
  Users,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import "./style.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(
  /\/$/,
  "",
);
const NAV = [
  { label: "Overview", icon: Activity },
  { label: "Services", icon: Server },
  { label: "Traces", icon: GitBranch },
  { label: "Chaos Lab", icon: FlaskConical },
  { label: "Incidents", icon: AlertTriangle },
  { label: "SLO & Reliability", icon: Gauge },
  { label: "Reports", icon: Terminal },
];

function App() {
  const [page, setPage] = useState("Overview");
  const [data, setData] = useState(null);
  const [delay, setDelay] = useState(500);
  const [duration, setDuration] = useState(60);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [lastRequest, setLastRequest] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [selectedTrace, setSelectedTrace] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [range, setRange] = useState("15m");
  const [showNotifications, setShowNotifications] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/metrics`);
      if (!response.ok)
        throw new Error(`Metrics request failed (${response.status})`);
      setData(await response.json());
      setError("");
    } catch {
      setError(
        `API unavailable at ${API}. Check that the TraceForge Cloud API is reachable.`,
      );
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
  }, [refresh]);

  const active = Boolean(data?.experiment?.active);
  const services = data?.services || [];
  const traces = [...(data?.latest || [])].reverse();
  const events = data?.events || [];
  const filteredTraces = traces.filter((t) => {
    const textMatch = `${t.trace_id} ${t.endpoint}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const statusMatch =
      filter === "All" ||
      (filter === "Success"
        ? t.status_code >= 200 && t.status_code < 300
        : t.status_code >= 400);
    return textMatch && statusMatch;
  });

  const chartValues = useMemo(() => {
    const values = (data?.latest || []).slice(-24).map((x) => x.latency_ms);
    return values.length
      ? values
      : [34, 35, 36, 35, 38, 36, 34, 37, 35, 36, 35, 34];
  }, [data]);

  async function experimentAction(method) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch(`${API}/api/experiments/latency`, {
        method,
        ...(method === "POST"
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                delay_ms: delay,
                duration_seconds: duration,
              }),
            }
          : {}),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.detail || "Experiment request failed");
      setNotice(
        method === "POST"
          ? `Experiment started: ${delay} ms latency for ${duration}s.`
          : "Experiment stopped. New requests are back to baseline.",
      );
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendTestRequest() {
    setBusy(true);
    setNotice("");
    setError("");
    const started = performance.now();
    try {
      const response = await fetch(`${API}/api/demo/payment`);
      const result = await response.json();
      setLastRequest({
        ms: Math.round(performance.now() - started),
        status: response.status,
        result: result.result,
      });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const metric = (value, suffix = "") =>
    value == null ? "—" : `${value}${suffix}`;
  const pageTitle = page === "Overview" ? "System overview" : page;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-symbol">
            <Activity size={21} strokeWidth={2.4} />
          </div>
          <span>
            Trace<span className="brand-accent">Forge</span>
          </span>
          <button
            className="mobile-close icon-button"
            onClick={() => setMobileNav(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>
        <div className="workspace-switch">
          <div className="workspace-avatar">T</div>
          <div>
            <strong>TraceForge workspace</strong>
            <small>Personal environment</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">OBSERVABILITY</div>
        <nav className="nav-list">
          {NAV.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${page === label ? "active" : ""}`}
              onClick={() => {
                setPage(label);
                setMobileNav(false);
              }}
            >
              <Icon size={17} />
              <span>{label}</span>
              {label === "Incidents" && active && <i className="nav-alert" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-health">
          <div className="health-orbit">
            <Signal size={17} />
          </div>
          <div>
            <strong>Environment status</strong>
            <small>
              <i className={active ? "dot amber" : "dot"} />
              {active
                ? "Degraded · experiment active"
                : "All systems operational"}
            </small>
          </div>
        </div>
        <button
          className="nav-item settings-item"
          onClick={() => setNotice("Workspace settings are coming soon.")}
        >
          <Settings2 size={17} />
          <span>Settings</span>
        </button>
        <div className="sidebar-foot">
          <span className="version-pip" /> TRACEFORGE <span>·</span> BUILD 0.2
        </div>
      </aside>

      {mobileNav && (
        <button
          className="nav-scrim"
          onClick={() => setMobileNav(false)}
          aria-label="Close navigation"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobileNav(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="crumb">
              <span>Workspace</span>
              <ChevronRight size={14} />
              <strong>{page}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <div className={`system-pill ${active ? "is-degraded" : ""}`}>
              <i className="dot" />
              {active ? "System degraded" : "System healthy"}
            </div>
            <div className="topbar-divider" />
            <button
              className="icon-button notification-button"
              onClick={() => setShowNotifications(!showNotifications)}
              aria-label="Notifications"
            >
              <Bell size={18} />
              {events.length > 0 && <i />}
            </button>
            {showNotifications && (
              <div className="notification-popover">
                <strong>Recent activity</strong>
                {events.slice(0, 3).map((e, i) => (
                  <p key={i}>{e.message}</p>
                ))}
                {!events.length && <p>No new activity.</p>}
              </div>
            )}
            <div className="profile-avatar">RP</div>
          </div>
        </header>

        <div className="page-wrap">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-line" />
                {page === "Overview"
                  ? "RELIABILITY COMMAND CENTER"
                  : "TRACEFORGE WORKSPACE"}
              </div>
              <h1>
                {pageTitle}
                <span className="heading-period">.</span>
              </h1>
              <p>
                {page === "Overview"
                  ? "A live view of system performance, service health and resilience."
                  : pageDescriptions[page]}
              </p>
            </div>
            <div className="heading-actions">
              <div className="range-control">
                <Clock3 size={15} />
                <select
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                >
                  <option value="15m">Last 15 minutes</option>
                  <option value="1h">Last hour</option>
                  <option value="24h">Last 24 hours</option>
                </select>
                <ChevronDown size={13} />
              </div>
              <button className="button button-secondary" onClick={refresh}>
                <RefreshCw size={15} /> Refresh
              </button>
            </div>
          </div>

          {error && (
            <div className="notice notice-error">
              <AlertTriangle size={17} />
              <span>{error}</span>
              <button onClick={refresh}>Retry</button>
            </div>
          )}
          {notice && (
            <div className="notice notice-success">
              <CheckCircle2 size={17} />
              <span>{notice}</span>
              <button onClick={() => setNotice("")}>
                <X size={15} />
              </button>
            </div>
          )}

          {page === "Overview" && (
            <>
              <div className="metric-grid">
                <MetricCard
                  label="AVG. LATENCY"
                  value={metric(data?.avg_latency_ms, " ms")}
                  detail={`Baseline ${metric(data?.baseline_latency_ms, " ms")}`}
                  icon={Clock3}
                  trend="Measured"
                />
                <MetricCard
                  label="REQUESTS CAPTURED"
                  value={metric(data?.requests)}
                  detail="Payment service · lifetime"
                  icon={Zap}
                  trend="Live"
                />
                <MetricCard
                  label="ERROR RATE"
                  value={metric(data?.error_rate, "%")}
                  detail="Across captured requests"
                  icon={AlertTriangle}
                  trend="Stable"
                />
                <MetricCard
                  label="SERVICE UPTIME"
                  value={metric(data?.uptime, "%")}
                  detail="Demo environment"
                  icon={ShieldCheck}
                  trend="Healthy"
                  positive
                />
              </div>
              <div className="overview-grid">
                <section className="panel latency-panel">
                  <PanelHeader
                    kicker="PERFORMANCE"
                    title="Request latency"
                    subtitle="Observed response time across recent payment requests"
                    right={
                      <span className="chart-legend">
                        <i />
                        Latency <b>· ms</b>
                      </span>
                    }
                  />
                  <LatencyChart values={chartValues} />
                  <div className="chart-footer">
                    <span>
                      <i className="legend-dot" /> Live request samples
                    </span>
                    <span>Updated every 2 seconds</span>
                  </div>
                </section>
                <section className="panel topology-panel">
                  <PanelHeader
                    kicker="ARCHITECTURE"
                    title="Service topology"
                    subtitle="Request path through your environment"
                    right={
                      <span className="live-label">
                        <i /> LIVE
                      </span>
                    }
                  />
                  <Topology services={services} active={active} />
                </section>
              </div>
              <div className="lower-grid">
                <section className="panel services-panel">
                  <PanelHeader
                    kicker="INFRASTRUCTURE"
                    title="Service health"
                    subtitle="Current component status"
                    right={
                      <button
                        className="text-action"
                        onClick={() => setPage("Services")}
                      >
                        View services <ChevronRight size={14} />
                      </button>
                    }
                  />
                  <div className="service-list">
                    {(services.length ? services : fallbackServices).map(
                      (s, i) => (
                        <ServiceRow key={s.name} service={s} index={i} />
                      ),
                    )}
                  </div>
                </section>
                <section className="panel experiment-panel">
                  <PanelHeader
                    kicker="RESILIENCE TESTING"
                    title="Chaos experiment"
                    subtitle="Controlled fault injection"
                    right={
                      <span
                        className={`experiment-state ${active ? "running" : ""}`}
                      >
                        <i />
                        {active ? "RUNNING" : "READY"}
                      </span>
                    }
                  />
                  <div className="experiment-target">
                    <div className="target-icon">
                      <Server size={17} />
                    </div>
                    <div>
                      <small>TARGET SERVICE</small>
                      <strong>Payment Service</strong>
                    </div>
                    <span className="target-tag">HTTP</span>
                  </div>
                  <div className="control-block">
                    <div className="control-label">
                      <label>Latency injection</label>
                      <strong>
                        {delay} <small>ms</small>
                      </strong>
                    </div>
                    <input
                      type="range"
                      min="100"
                      max="2000"
                      step="100"
                      value={delay}
                      disabled={active}
                      onChange={(e) => setDelay(+e.target.value)}
                    />
                    <div className="range-ends">
                      <span>100 ms</span>
                      <span>2,000 ms</span>
                    </div>
                  </div>
                  <div className="control-block duration-control">
                    <div className="control-label">
                      <label>Experiment duration</label>
                    </div>
                    <select
                      value={duration}
                      disabled={active}
                      onChange={(e) => setDuration(+e.target.value)}
                    >
                      <option value="30">30 seconds</option>
                      <option value="60">1 minute</option>
                      <option value="120">2 minutes</option>
                      <option value="300">5 minutes</option>
                    </select>
                  </div>
                  <button
                    className={`button experiment-button ${active ? "button-danger" : "button-primary"}`}
                    disabled={busy}
                    onClick={() => experimentAction(active ? "DELETE" : "POST")}
                  >
                    {active ? <Square size={15} /> : <Play size={15} />}{" "}
                    {busy
                      ? "Working..."
                      : active
                        ? "Stop experiment"
                        : "Run experiment"}
                    <ChevronRight size={15} />
                  </button>
                  <button
                    className="button button-ghost test-button"
                    disabled={busy}
                    onClick={sendTestRequest}
                  >
                    <Zap size={15} /> Send test payment request
                  </button>
                  {lastRequest && (
                    <div className="request-result">
                      <span>LAST BROWSER REQUEST</span>
                      <strong>
                        {lastRequest.ms} <small>ms</small>
                      </strong>
                      <em>
                        <Check size={12} /> HTTP {lastRequest.status} ·{" "}
                        {lastRequest.result}
                      </em>
                    </div>
                  )}
                </section>
              </div>
              <div className="bottom-grid">
                <section className="panel traces-preview">
                  <PanelHeader
                    kicker="DISTRIBUTED TRACING"
                    title="Recent traces"
                    subtitle="Latest requests observed by TraceForge"
                    right={
                      <button
                        className="text-action"
                        onClick={() => setPage("Traces")}
                      >
                        Explore traces <ChevronRight size={14} />
                      </button>
                    }
                  />
                  <TraceTable
                    traces={traces.slice(-5).reverse()}
                    onSelect={setSelectedTrace}
                  />
                </section>
                <section className="panel activity-panel">
                  <PanelHeader
                    kicker="EVENT STREAM"
                    title="Activity timeline"
                    subtitle="Recent system and experiment events"
                  />
                  <ActivityTimeline events={events} />
                </section>
              </div>
            </>
          )}

          {page === "Services" && <ServicesPage services={services} />}
          {page === "Traces" && (
            <section className="panel full-panel">
              <PanelHeader
                kicker="DISTRIBUTED TRACING"
                title="Trace explorer"
                subtitle={`${filteredTraces.length} matching requests`}
                right={
                  <span className="live-label">
                    <i /> AUTO-REFRESH
                  </span>
                }
              />
              <div className="table-tools">
                <div className="search-box">
                  <Search size={16} />
                  <input
                    placeholder="Search trace ID or endpoint..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="filter-box">
                  <Filter size={15} />
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option>All</option>
                    <option>Success</option>
                    <option>Failed</option>
                  </select>
                </div>
              </div>
              <TraceTable
                traces={filteredTraces}
                onSelect={setSelectedTrace}
                detailed
              />
              {selectedTrace && (
                <TraceDetail
                  trace={selectedTrace}
                  onClose={() => setSelectedTrace(null)}
                />
              )}
            </section>
          )}
          {page === "Chaos Lab" && (
            <ChaosPage
              active={active}
              delay={delay}
              setDelay={setDelay}
              duration={duration}
              setDuration={setDuration}
              busy={busy}
              action={experimentAction}
              test={sendTestRequest}
              data={data}
              lastRequest={lastRequest}
            />
          )}
          {page === "Incidents" && (
            <IncidentsPage events={events} active={active} />
          )}
          {page === "SLO & Reliability" && <ReliabilityPage data={data} />}
          {page === "Reports" && (
            <ReportsPage data={data} traces={traces} events={events} />
          )}
          <footer className="page-footer">
            <span>TRACEFORGE</span>
            <i /> RELIABILITY ENGINEERING PLATFORM{" "}
            <span className="footer-right">
              CLOUDFLARE DEMO ENVIRONMENT · API v0.2.0
            </span>
          </footer>
        </div>
      </main>
      {selectedTrace && page !== "Traces" && (
        <TraceDetail
          trace={selectedTrace}
          onClose={() => setSelectedTrace(null)}
        />
      )}
    </div>
  );
}

const pageDescriptions = {
  Services:
    "Inspect component health and latency across the service landscape.",
  Traces: "Search, filter and inspect individual requests across your system.",
  "Chaos Lab":
    "Run controlled failure experiments and observe system behavior.",
  Incidents: "Review reliability events and experiment activity.",
  "SLO & Reliability":
    "Understand latency objectives and current service performance.",
  Reports:
    "Review captured telemetry and export a snapshot of your environment.",
};
const fallbackServices = [
  { name: "Frontend", status: "healthy", latency_ms: 12 },
  { name: "API Gateway", status: "healthy", latency_ms: 18 },
  { name: "User Service", status: "healthy", latency_ms: 98 },
  { name: "Payment Service", status: "healthy", latency_ms: 35 },
  { name: "Order Service", status: "healthy", latency_ms: 103 },
];

function MetricCard({ label, value, detail, icon: Icon, trend, positive }) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <div className="metric-icon">
          <Icon size={17} />
        </div>
      </div>
      <strong className="metric-value">{value}</strong>
      <div className="metric-bottom">
        <span>{detail}</span>
        <em className={positive ? "positive" : ""}>
          {positive ? <ArrowUpRight size={12} /> : <Activity size={12} />}{" "}
          {trend}
        </em>
      </div>
      <div className="metric-sheen" />
    </article>
  );
}
function PanelHeader({ kicker, title, subtitle, right }) {
  return (
    <div className="panel-header">
      <div>
        <div className="panel-kicker">{kicker}</div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}
function LatencyChart({ values }) {
  const width = 700,
    height = 220,
    padX = 12,
    padY = 20,
    max = Math.max(100, ...values) * 1.18,
    min = 0;
  const points = values.map((v, i) => ({
    x: padX + i * ((width - padX * 2) / Math.max(1, values.length - 1)),
    y: height - padY - ((v - min) / (max - min)) * (height - padY * 2),
  }));
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `${padX},${height - padY} ${line} ${width - padX},${height - padY}`;
  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="latency-chart"
        role="img"
        aria-label="Request latency history"
      >
        <defs>
          <linearGradient id="chartArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9274ff" stopOpacity=".28" />
            <stop offset="100%" stopColor="#9274ff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="chartLine" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#a58aff" />
            <stop offset="100%" stopColor="#55d9f5" />
          </linearGradient>
          <filter id="lineGlow">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {[0.2, 0.4, 0.6, 0.8, 1].map((n, i) => (
          <g key={i}>
            <line
              x1="0"
              x2={width}
              y1={height - padY - n * (height - padY * 2)}
              y2={height - padY - n * (height - padY * 2)}
              className="chart-gridline"
            />
            <text
              x="0"
              y={height - padY - n * (height - padY * 2) - 6}
              className="chart-axis-label"
            >
              {Math.round(max * n)} ms
            </text>
          </g>
        ))}
        <polygon points={area} fill="url(#chartArea)" />
        <polyline
          points={line}
          fill="none"
          stroke="url(#chartLine)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#lineGlow)"
        />
        {points.length > 0 && (
          <circle
            cx={points[points.length - 1].x}
            cy={points[points.length - 1].y}
            r="5"
            fill="#55d9f5"
            className="chart-current"
          />
        )}
      </svg>
      <div className="chart-time-labels">
        <span>15 min ago</span>
        <span>Now</span>
      </div>
    </div>
  );
}
function Topology({ services, active }) {
  const list = services.length ? services : fallbackServices;
  const nodes = list.slice(2, 5);
  return (
    <div className="topology-visual">
      <div className="topology-node frontend-node">
        <div className="topology-node-icon">
          <Code2 size={17} />
        </div>
        <div>
          <strong>Frontend</strong>
          <small>Client application</small>
        </div>
        <i className="dot" />
      </div>
      <div className="topology-link">
        <span />
      </div>
      <div className="topology-node gateway-node">
        <div className="topology-node-icon">
          <Layers3 size={17} />
        </div>
        <div>
          <strong>API Gateway</strong>
          <small>Request routing</small>
        </div>
        <i className="dot" />
      </div>
      <div className="branch-lines">
        <i />
        <i />
        <i />
      </div>
      <div className="topology-children">
        {nodes.map((s, i) => (
          <div
            className={`topology-child ${s.status === "degraded" ? "degraded" : ""}`}
            key={s.name}
          >
            <Server size={16} />
            <strong>{s.name}</strong>
            <small>{s.latency_ms} ms</small>
            <i className="dot" />
          </div>
        ))}
      </div>
      <div className="topology-foot">
        <span>
          <i className="dot" /> Healthy
        </span>
        <span>
          <i className={`dot ${active ? "amber" : ""}`} />{" "}
          {active ? "Fault injected" : "No active faults"}
        </span>
      </div>
    </div>
  );
}
function ServiceRow({ service, index }) {
  const bad = service.status === "degraded";
  return (
    <div className="service-row">
      <div className={`service-glyph glyph-${index % 5}`}>
        <Server size={16} />
      </div>
      <div className="service-name">
        <strong>{service.name}</strong>
        <small>
          {index === 0
            ? "Web client"
            : index === 1
              ? "Traffic routing"
              : "Application service"}
        </small>
      </div>
      <div className={`service-status ${bad ? "bad" : ""}`}>
        <i className="dot" />
        {service.status}
      </div>
      <div className="service-latency">
        <strong>
          {service.latency_ms} <small>ms</small>
        </strong>
        <span>latency</span>
      </div>
      <div className="service-spark">
        <span
          style={{
            height: `${Math.min(90, 20 + (Number(service.latency_ms || 0) % 65))}%`,
          }}
        />
        <span style={{ height: "48%" }} />
        <span style={{ height: "66%" }} />
        <span style={{ height: "37%" }} />
        <span style={{ height: "74%" }} />
      </div>
    </div>
  );
}
function TraceTable({ traces, onSelect, detailed = false }) {
  if (!traces.length)
    return (
      <div className="empty-state">
        <div>
          <GitBranch size={22} />
        </div>
        <strong>No traces captured yet</strong>
        <p>Send a test payment request to populate the trace explorer.</p>
      </div>
    );
  return (
    <div className="trace-table">
      <div className="trace-table-head">
        <span>TRACE ID</span>
        <span>ENDPOINT</span>
        <span>LATENCY</span>
        <span>INJECTED</span>
        <span>STATUS</span>
        <span />
      </div>
      {traces.map((t) => (
        <button
          className="trace-table-row"
          key={t.trace_id}
          onClick={() => onSelect(t)}
        >
          <code>{t.trace_id}</code>
          <span className="endpoint-cell">{t.endpoint}</span>
          <strong>{t.latency_ms} ms</strong>
          <span className={t.injected_ms ? "injected-value" : ""}>
            {t.injected_ms ? `${t.injected_ms} ms` : "—"}
          </span>
          <em className={`http-status ${t.status_code >= 400 ? "failed" : ""}`}>
            {t.status_code}
          </em>
          <ChevronRight size={15} />
        </button>
      ))}
    </div>
  );
}
function ActivityTimeline({ events }) {
  return (
    <div className="activity-list">
      {events.slice(0, 6).map((e, i) => (
        <div className="activity-item" key={`${e.at}-${i}`}>
          <div
            className={`activity-marker ${e.type === "experiment_started" ? "warning" : ""}`}
          >
            <i />
          </div>
          <div>
            <strong>{e.message}</strong>
            <small>
              {e.at ? new Date(e.at).toLocaleString() : "Recent event"}
            </small>
          </div>
        </div>
      ))}
      {!events.length && (
        <div className="empty-state compact">
          <strong>All quiet for now</strong>
          <p>Experiment events will appear here.</p>
        </div>
      )}
    </div>
  );
}
function TraceDetail({ trace, onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="trace-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <div className="panel-kicker">TRACE INSPECTOR</div>
            <h2>Request details</h2>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <div className="trace-id-banner">
          <GitBranch size={16} />
          <code>{trace.trace_id}</code>
          <span
            className={`http-status ${trace.status_code >= 400 ? "failed" : ""}`}
          >
            {trace.status_code}
          </span>
        </div>
        <div className="detail-grid">
          {[
            ["Endpoint", trace.endpoint],
            ["Total latency", `${trace.latency_ms} ms`],
            ["Injected delay", `${trace.injected_ms} ms`],
            ["Experiment active", trace.experiment_active ? "Yes" : "No"],
            ["Timestamp", new Date(trace.at).toLocaleString()],
            ["HTTP status", trace.status_code],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <button
          className="button button-secondary modal-close"
          onClick={onClose}
        >
          Close inspector
        </button>
      </section>
    </div>
  );
}
function ServicesPage({ services }) {
  const list = services.length ? services : fallbackServices;
  return (
    <>
      <div className="metric-grid three-metrics">
        <MetricCard
          label="TOTAL SERVICES"
          value={list.length}
          detail="Registered components"
          icon={Network}
          trend="Mapped"
        />
        <MetricCard
          label="HEALTHY SERVICES"
          value={list.filter((s) => s.status === "healthy").length}
          detail="Currently operational"
          icon={CheckCircle2}
          trend="Healthy"
          positive
        />
        <MetricCard
          label="DEGRADED SERVICES"
          value={list.filter((s) => s.status === "degraded").length}
          detail="Require attention"
          icon={AlertTriangle}
          trend="Monitor"
        />
      </div>
      <section className="panel full-panel">
        <PanelHeader
          kicker="SERVICE INVENTORY"
          title="All services"
          subtitle="Live component health from the TraceForge API"
        />
        <div className="service-list expanded">
          {list.map((s, i) => (
            <ServiceRow key={s.name} service={s} index={i} />
          ))}
        </div>
      </section>
      <section className="panel topology-wide">
        <PanelHeader
          kicker="DEPENDENCY GRAPH"
          title="Service dependency map"
          subtitle="High-level request flow"
        />
        <Topology
          services={list}
          active={list.some((s) => s.status === "degraded")}
        />
      </section>
    </>
  );
}
function ChaosPage({
  active,
  delay,
  setDelay,
  duration,
  setDuration,
  busy,
  action,
  test,
  data,
  lastRequest,
}) {
  return (
    <div className="chaos-layout">
      <section className="panel chaos-config">
        <PanelHeader
          kicker="EXPERIMENT DESIGN"
          title="Configure fault injection"
          subtitle="Define a controlled latency experiment against the demo payment endpoint"
        />
        <div className="chaos-target-card">
          <div className="target-icon large">
            <Server size={20} />
          </div>
          <div>
            <small>SELECTED TARGET</small>
            <strong>Payment Service</strong>
            <span>GET /api/demo/payment</span>
          </div>
          <span className="target-tag">CLOUD DEMO</span>
        </div>
        <div className="control-block">
          <div className="control-label">
            <label>Injected network latency</label>
            <strong>{delay} ms</strong>
          </div>
          <input
            type="range"
            min="100"
            max="2000"
            step="100"
            value={delay}
            disabled={active}
            onChange={(e) => setDelay(+e.target.value)}
          />
          <div className="range-ends">
            <span>100 ms</span>
            <span>2,000 ms</span>
          </div>
        </div>
        <div className="control-block">
          <div className="control-label">
            <label>Experiment duration</label>
          </div>
          <select
            value={duration}
            disabled={active}
            onChange={(e) => setDuration(+e.target.value)}
          >
            <option value="30">30 seconds</option>
            <option value="60">1 minute</option>
            <option value="120">2 minutes</option>
            <option value="300">5 minutes</option>
          </select>
        </div>
        <div className="chaos-actions">
          <button
            className={`button ${active ? "button-danger" : "button-primary"}`}
            disabled={busy}
            onClick={() => action(active ? "DELETE" : "POST")}
          >
            {active ? <Square size={16} /> : <Play size={16} />}{" "}
            {busy
              ? "Processing..."
              : active
                ? "Stop experiment"
                : "Launch experiment"}
          </button>
          <button
            className="button button-secondary"
            disabled={busy}
            onClick={test}
          >
            <Zap size={16} /> Send test request
          </button>
        </div>
        <div className={`experiment-callout ${active ? "active" : ""}`}>
          <ShieldCheck size={19} />
          <div>
            <strong>
              {active
                ? "Experiment currently running"
                : "Safety guardrails enabled"}
            </strong>
            <p>
              {active
                ? `Injecting ${data?.experiment?.delay_ms} ms of latency. The experiment will automatically expire.`
                : "Fault injection is restricted to the demo payment endpoint and expires automatically."}
            </p>
          </div>
        </div>
      </section>
      <aside className="chaos-side">
        <section className="panel">
          <PanelHeader
            kicker="EXPERIMENT STATUS"
            title="Live execution"
            right={
              <span className={`experiment-state ${active ? "running" : ""}`}>
                <i />
                {active ? "RUNNING" : "IDLE"}
              </span>
            }
          />
          <div className="execution-readout">
            <div>
              <small>INJECTED LATENCY</small>
              <strong>
                {active ? `${data?.experiment?.delay_ms} ms` : "0 ms"}
              </strong>
            </div>
            <div>
              <small>REQUESTS CAPTURED</small>
              <strong>{data?.requests ?? 0}</strong>
            </div>
            <div>
              <small>AVG. RESPONSE</small>
              <strong>{data?.avg_latency_ms ?? "—"} ms</strong>
            </div>
          </div>
        </section>
        <section className="panel">
          <PanelHeader
            kicker="REQUEST VALIDATION"
            title="Latest test request"
          />
          {lastRequest ? (
            <div className="request-result large-result">
              <span>ROUND-TRIP TIME</span>
              <strong>
                {lastRequest.ms} <small>ms</small>
              </strong>
              <em>
                <Check size={12} /> HTTP {lastRequest.status} ·{" "}
                {lastRequest.result}
              </em>
            </div>
          ) : (
            <div className="empty-state compact">
              <Timer size={22} />
              <p>Send a test request to see the measured result.</p>
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
function IncidentsPage({ events, active }) {
  return (
    <>
      <div className="incident-banner">
        <div className={`incident-icon ${active ? "warning" : ""}`}>
          <AlertTriangle size={20} />
        </div>
        <div>
          <strong>
            {active
              ? "A chaos experiment is affecting the Payment Service"
              : "No active incidents"}
          </strong>
          <p>
            {active
              ? "Review request latency while the experiment is running."
              : "No active fault injection has been detected in the demo environment."}
          </p>
        </div>
        <span className={`experiment-state ${active ? "running" : ""}`}>
          <i />
          {active ? "DEGRADED" : "HEALTHY"}
        </span>
      </div>
      <section className="panel full-panel">
        <PanelHeader
          kicker="EVENT HISTORY"
          title="Incident and experiment timeline"
          subtitle="	Recorded events from the TraceForge Cloud API"
        />
        <ActivityTimeline events={events} />
      </section>
    </>
  );
}
function ReliabilityPage({ data }) {
  const p95 = data?.p95_latency_ms ?? 0,
    target = 300,
    remaining = Math.max(0, 100 - (p95 / target) * 100);
  return (
    <>
      <div className="metric-grid three-metrics">
        <MetricCard
          label="P50 LATENCY"
          value={`${data?.p50_latency_ms ?? "—"} ms`}
          detail="Median response time"
          icon={Clock3}
          trend="Measured"
        />
        <MetricCard
          label="P95 LATENCY"
          value={`${p95 || "—"} ms`}
          detail="95th percentile response"
          icon={Gauge}
          trend={p95 <= target ? "Within target" : "Above target"}
          positive={p95 <= target}
        />
        <MetricCard
          label="P99 LATENCY"
          value={`${data?.p99_latency_ms ?? "—"} ms`}
          detail="Tail latency"
          icon={Activity}
          trend="Measured"
        />
      </div>
      <section className="panel slo-panel">
        <PanelHeader
          kicker="SERVICE LEVEL OBJECTIVE"
          title="Payment API latency objective"
          subtitle="Illustrative target: 95% of requests complete under 300 ms"
        />
        <div className="slo-score">
          <div className="slo-ring" style={{ "--score": `${remaining}%` }}>
            <div>
              <strong>{Math.round(remaining)}%</strong>
              <small>HEADROOM</small>
            </div>
          </div>
          <div className="slo-copy">
            <span className="live-label">
              <i /> CURRENT PERFORMANCE
            </span>
            <h3>
              {p95 <= target
                ? "Within the latency objective"
                : "Latency objective exceeded"}
            </h3>
            <p>
              Current P95 latency is <strong>{p95} ms</strong> against an
              illustrative 300 ms threshold. This demo objective is not a
              production SLO measurement.
            </p>
            <div className="slo-track">
              <span
                style={{ width: `${Math.min(100, (p95 / target) * 100)}%` }}
              />
            </div>
            <small>
              {p95} ms observed <span>·</span> 300 ms threshold
            </small>
          </div>
        </div>
      </section>
    </>
  );
}
function ReportsPage({ data, traces, events }) {
  const download = () => {
    const report = {
      generated_at: new Date().toISOString(),
      system_status: data?.system_status ?? "unknown",
      metrics: {
        requests: data?.requests ?? 0,
        avg_latency_ms: data?.avg_latency_ms ?? 0,
        p50_latency_ms: data?.p50_latency_ms ?? 0,
        p95_latency_ms: data?.p95_latency_ms ?? 0,
        p99_latency_ms: data?.p99_latency_ms ?? 0,
        error_rate: data?.error_rate ?? 0,
      },
      traces,
      events,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "traceforge-report.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <section className="panel report-hero">
        <div className="report-icon">
          <Download size={22} />
        </div>
        <div>
          <div className="panel-kicker">TELEMETRY EXPORT</div>
          <h2>Environment snapshot</h2>
          <p>
            Export the currently available metrics, recent traces and experiment
            events as a JSON report.
          </p>
        </div>
        <button className="button button-primary" onClick={download}>
          <Download size={15} /> Export JSON report
        </button>
      </section>
      <div className="metric-grid three-metrics">
        <MetricCard
          label="CAPTURED REQUESTS"
          value={data?.requests ?? 0}
          detail="Available in current API session"
          icon={Zap}
          trend="Telemetry"
        />
        <MetricCard
          label="TRACE RECORDS"
          value={traces.length}
          detail="Recent request samples"
          icon={GitBranch}
          trend="Captured"
        />
        <MetricCard
          label="EVENT RECORDS"
          value={events.length}
          detail="Experiment activity"
          icon={Activity}
          trend="Recorded"
        />
      </div>
      <section className="panel full-panel">
        <PanelHeader
          kicker="REPORT CONTENTS"
          title="Included in export"
          subtitle="The JSON file contains the following information"
        />
        <div className="report-includes">
          <div>
            <Gauge size={18} />
            <strong>Performance metrics</strong>
            <span>Average, P50, P95, P99 and error rate</span>
          </div>
          <div>
            <GitBranch size={18} />
            <strong>Recent traces</strong>
            <span>Request IDs, endpoint, latency and status</span>
          </div>
          <div>
            <Activity size={18} />
            <strong>Event history</strong>
            <span>Experiment starts, stops and expirations</span>
          </div>
        </div>
      </section>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
