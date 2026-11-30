
import { useCallback, useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";

import {
  LayoutDashboard,
  Monitor,
  Network,
  BarChart3,
  Search,
  Bell,
  ChevronDown,
  Server,
  Database,
  Activity,
  HardDrive,
  Users,
  RefreshCw,
  Cpu,
  Boxes,
  Clock3,
  Zap,
  CheckCircle2,
  MapPin,
} from "lucide-react";

import "./App.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
);

const navItems = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "assets", label: "Asset Management", icon: Monitor },
  { id: "cluster", label: "Database Cluster", icon: Network },
  { id: "performance", label: "Performance", icon: BarChart3 },
];

const sampleAssets = [
  {
    id: "DEV-000098",
    name: "Dell Latitude Laptop",
    type: "Laptop",
    owner: "user_0098",
    location: "Main Office",
    status: "Assigned",
  },
  {
    id: "DEV-000198",
    name: "HP Desktop",
    type: "Desktop",
    owner: "user_0098",
    location: "Branch Office",
    status: "Available",
  },
  {
    id: "DEV-000298",
    name: "Cisco Network Router",
    type: "Router",
    owner: "user_0012",
    location: "Data Center",
    status: "Assigned",
  },
  {
    id: "DEV-000398",
    name: "Dell PowerEdge Server",
    type: "Server",
    owner: "user_0025",
    location: "Data Center",
    status: "Maintenance",
  },
  {
    id: "DEV-000498",
    name: "HP Office Printer",
    type: "Printer",
    owner: "user_0040",
    location: "Main Office",
    status: "Available",
  },
];

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: "bottom",
      labels: {
        usePointStyle: true,
        padding: 20,
        color: "#64748b",
      },
    },
    tooltip: {
      backgroundColor: "#172b4d",
      padding: 12,
    },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { color: "#64748b" },
    },
    y: {
      beginAtZero: true,
      grid: { color: "#edf1f7" },
      ticks: { color: "#64748b" },
    },
  },
};

function makeChartData(rows, mode, metric) {
  const queries = ["Q1", "Q2", "Q3", "Q4"];

  const getValue = (database, query) => {
    const found = rows.find(
      (row) =>
        String(row.database).toLowerCase() === database &&
        String(row.query).toUpperCase() === query &&
        String(row.mode).toLowerCase() === mode
    );

    return found ? Number(found[metric]) || 0 : 0;
  };

  return {
    labels: queries,
    datasets: [
      {
        label: "PostgreSQL Baseline",
        data: queries.map((q) => getValue("baseline", q)),
        backgroundColor: "#9bb8dc",
        borderRadius: 6,
      },
      {
        label: "Citus",
        data: queries.map((q) => getValue("citus", q)),
        backgroundColor: "#3478e5",
        borderRadius: 6,
      },
    ],
  };
}

function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>
        <Icon size={22} />
      </div>
      <p className="stat-title">{title}</p>
      <h2>{value}</h2>
      <p className="stat-description">{description}</p>
    </div>
  );
}

function ChartPanel({ title, subtitle, data, suffix = "" }) {
  const options = {
    ...chartOptions,
    scales: {
      ...chartOptions.scales,
      y: {
        ...chartOptions.scales.y,
        title: {
          display: true,
          text: suffix,
          color: "#64748b",
        },
      },
    },
  };

  return (
    <div className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>

      <div className="chart-container">
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}

function App() {
  const [activePage, setActivePage] = useState("overview");
  const [rows, setRows] = useState([]);
  const [loadState, setLoadState] = useState("loading");
  const [updatedAt, setUpdatedAt] = useState(null);

  const loadResults = useCallback(async () => {
    setLoadState("loading");

    try {
      const response = await fetch(
        `/data/comparison_summary.csv?t=${Date.now()}`
      );

      if (!response.ok) {
        throw new Error("Could not load benchmark CSV");
      }

      const csv = await response.text();

      const parsed = Papa.parse(csv, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
      });

      if (parsed.errors.length) {
        console.warn("CSV parsing warnings:", parsed.errors);
      }

      setRows(parsed.data);
      setUpdatedAt(new Date());
      setLoadState("loaded");
    } catch (error) {
      console.error(error);
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const latencyData = useMemo(
    () => makeChartData(rows, "latency", "avg_ms"),
    [rows]
  );

  const p95Data = useMemo(
    () => makeChartData(rows, "latency", "p95_ms"),
    [rows]
  );

  const throughputData = useMemo(
    () => makeChartData(rows, "throughput", "operations_per_sec"),
    [rows]
  );

  const latencyReduction = useMemo(() => {
    const reductions = ["Q1", "Q2", "Q3", "Q4"]
      .map((query) => {
        const baseline = rows.find(
          (r) =>
            r.database === "baseline" &&
            r.query === query &&
            r.mode === "latency"
        );

        const citus = rows.find(
          (r) =>
            r.database === "citus" &&
            r.query === query &&
            r.mode === "latency"
        );

        if (!baseline || !citus || !Number(baseline.avg_ms)) {
          return null;
        }

        return (
          ((Number(baseline.avg_ms) - Number(citus.avg_ms)) /
            Number(baseline.avg_ms)) *
          100
        );
      })
      .filter((value) => value !== null);

    if (!reductions.length) return null;

    return (
      reductions.reduce((sum, value) => sum + value, 0) /
      reductions.length
    );
  }, [rows]);

  const insertRows = useMemo(() => {
    return {
      baseline: rows.find(
        (r) =>
          r.database === "baseline" &&
          r.query === "Q5" &&
          r.mode === "insert"
      ),
      citus: rows.find(
        (r) =>
          r.database === "citus" &&
          r.query === "Q5" &&
          r.mode === "insert"
      ),
    };
  }, [rows]);

  const currentPage =
    navItems.find((item) => item.id === activePage)?.label || "Dashboard";

  const formatMs = (value) =>
    value !== undefined && value !== null && value !== ""
      ? `${Number(value).toFixed(2)} ms`
      : "—";

  const renderOverview = () => (
    <>
      <div className="welcome-row">
        <div>
          <h1>Dashboard Overview</h1>
          <p>Welcome to your IT Asset Management platform.</p>
        </div>

        <div className="status-pill">
          <span className="status-dot" />
          Citus Cluster Online
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          title="Total Records"
          value="1,000,000"
          description="Synthetic benchmark dataset"
          icon={Database}
          color="blue"
        />
        <StatCard
          title="Asset Records"
          value="800,000"
          description="Four asset categories"
          icon={HardDrive}
          color="purple"
        />
        <StatCard
          title="Worker Nodes"
          value="02"
          description="Citus distributed cluster"
          icon={Server}
          color="green"
        />
        <StatCard
          title="Distributed Tables"
          value="07"
          description="Hash-distributed tables"
          icon={Boxes}
          color="orange"
        />
      </div>

      <div className="section-heading">
        <div>
          <h2>Performance Analytics</h2>
          <p>PostgreSQL versus Citus benchmark comparison</p>
        </div>

        <button className="refresh-button" onClick={loadResults}>
          <RefreshCw size={15} />
          Refresh Results
        </button>
      </div>

      {loadState === "loaded" && (
        <div className="data-message success-message">
          <CheckCircle2 size={16} />
          Actual benchmark CSV loaded successfully
        </div>
      )}

      {loadState === "error" && (
        <div className="data-message error-message">
          Could not load the CSV. Check public/data/comparison_summary.csv.
        </div>
      )}

      <div className="charts-grid">
        <ChartPanel
          title="Average Query Latency"
          subtitle="Lower latency indicates faster execution"
          data={latencyData}
          suffix="Latency (ms)"
        />

        <ChartPanel
          title="Query Throughput"
          subtitle="Higher operations per second is better"
          data={throughputData}
          suffix="Operations / sec"
        />
      </div>

      <div className="bottom-grid">
        <div className="panel">
          <h3>Cluster Health</h3>
          <p className="panel-subtitle">Distributed database nodes</p>

          {["Coordinator", "Worker 1", "Worker 2"].map((node) => (
            <div className="node-row" key={node}>
              <div className="node-icon">
                <Server size={18} />
              </div>
              <div className="node-info">
                <strong>{node}</strong>
                <span>PostgreSQL / Citus</span>
              </div>
              <span className="healthy-label">Healthy</span>
            </div>
          ))}
        </div>

        <div className="panel">
          <h3>Benchmark Summary</h3>
          <p className="panel-subtitle">Results from the exported CSV</p>

          <div className="summary-item">
            <span>Average read latency reduction</span>
            <strong>
              {latencyReduction === null
                ? "—"
                : `${latencyReduction.toFixed(2)}%`}
            </strong>
          </div>

          <div className="summary-item">
            <span>Baseline insert latency</span>
            <strong>{formatMs(insertRows.baseline?.avg_ms)}</strong>
          </div>

          <div className="summary-item">
            <span>Citus insert latency</span>
            <strong>{formatMs(insertRows.citus?.avg_ms)}</strong>
          </div>

          <div className="summary-item">
            <span>Benchmark result files</span>
            <strong>{rows.length} rows</strong>
          </div>
        </div>
      </div>
    </>
  );

  const renderAssets = () => (
    <>
      <div className="welcome-row">
        <div>
          <h1>Asset Management</h1>
          <p>Overview of IT hardware and software inventory.</p>
        </div>
        <div className="status-pill">Demonstration Inventory</div>
      </div>

      <div className="stats-grid">
        <StatCard title="Hardware Assets" value="200,000" description="Hardware inventory records" icon={Monitor} color="blue" />
        <StatCard title="Software Assets" value="200,000" description="Software inventory records" icon={Cpu} color="purple" />
        <StatCard title="License Assets" value="200,000" description="License inventory records" icon={Boxes} color="green" />
        <StatCard title="Registered Users" value="100" description="Application users" icon={Users} color="orange" />
      </div>

      <div className="panel inventory-panel">
        <div className="panel-heading">
          <div>
            <h3>Sample Asset Inventory</h3>
            <p>Illustrative records based on the project schema</p>
          </div>
          <span className="demo-label">DEMO DATA</span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Asset ID</th>
                <th>Asset Name</th>
                <th>Type</th>
                <th>Responsible User</th>
                <th>Location</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sampleAssets.map((asset) => (
                <tr key={asset.id}>
                  <td>{asset.id}</td>
                  <td>{asset.name}</td>
                  <td>{asset.type}</td>
                  <td>{asset.owner}</td>
                  <td><MapPin size={13} /> {asset.location}</td>
                  <td>
                    <span className={`asset-status ${asset.status.toLowerCase()}`}>
                      {asset.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="demo-note">
        These are presentation examples, not live database records.
        The original database remains unchanged.
      </p>
    </>
  );

  const renderCluster = () => (
    <>
      <div className="welcome-row">
        <div>
          <h1>Distributed Database Cluster</h1>
          <p>Architecture of our PostgreSQL and Citus implementation.</p>
        </div>
        <div className="status-pill">
          <span className="status-dot" /> Cluster Online
        </div>
      </div>

      <div className="cluster-overview">
        <div className="cluster-node coordinator">
          <Database size={32} />
          <span className="node-type">COORDINATOR</span>
          <h2>Coordinator</h2>
          <p>Query routing and distributed query planning</p>
          <strong>Port 5432</strong>
        </div>

        <div className="cluster-connectors">
          <div className="connector-line" />
          <span>Distributed queries</span>
        </div>

        <div className="workers-grid">
          {["Worker 1", "Worker 2"].map((worker, index) => (
            <div className="cluster-node worker" key={worker}>
              <Server size={27} />
              <span className="node-type">WORKER NODE {index + 1}</span>
              <h2>{worker}</h2>
              <p>Stores distributed data shards</p>
              <strong>Port 5432</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="stats-grid cluster-stats">
        <StatCard title="Coordinator" value="01" description="Central query router" icon={Database} color="blue" />
        <StatCard title="Workers" value="02" description="Distributed storage nodes" icon={Server} color="green" />
        <StatCard title="Distributed Tables" value="07" description="Hash distribution" icon={Boxes} color="purple" />
        <StatCard title="Total Records" value="1M" description="Synthetic dataset" icon={Activity} color="orange" />
      </div>

      <div className="panel">
        <h3>Distribution Strategy</h3>
        <p className="panel-subtitle">
          Small reference tables are replicated. Large operational tables
          are hash-distributed using responsible_user_id and co-located
          with app_user.
        </p>
        <div className="distribution-tags">
          <span>Reference tables: Replicated</span>
          <span>Operational tables: Hash distributed</span>
          <span>Distribution key: responsible_user_id</span>
        </div>
      </div>
    </>
  );

  const renderPerformance = () => (
    <>
      <div className="welcome-row">
        <div>
          <h1>Performance Benchmarking</h1>
          <p>Measured PostgreSQL and Citus performance comparison.</p>
        </div>
        <button className="refresh-button" onClick={loadResults}>
          <RefreshCw size={15} />
          Reload CSV
        </button>
      </div>

      <div className="data-message success-message">
        <Activity size={16} />
        {loadState === "loaded"
          ? `Showing ${rows.length} records from the benchmark CSV`
          : loadState === "loading"
            ? "Loading benchmark results..."
            : "Benchmark CSV could not be loaded"}
      </div>

      <div className="charts-grid">
        <ChartPanel
          title="Average Query Latency"
          subtitle="Q1 to Q4 · Lower is better"
          data={latencyData}
          suffix="Milliseconds"
        />
        <ChartPanel
          title="P95 Query Latency"
          subtitle="95th percentile response time"
          data={p95Data}
          suffix="Milliseconds"
        />
        <ChartPanel
          title="Query Throughput"
          subtitle="Q1 to Q4 · Higher is better"
          data={throughputData}
          suffix="Operations / sec"
        />
      </div>

      <div className="panel insert-panel">
        <h3>Batch Insert Performance (Q5)</h3>
        <p className="panel-subtitle">Average latency from the benchmark results</p>

        <div className="insert-comparison">
          <div>
            <span>PostgreSQL Baseline</span>
            <h2>{formatMs(insertRows.baseline?.avg_ms)}</h2>
          </div>
          <div>
            <span>Citus</span>
            <h2>{formatMs(insertRows.citus?.avg_ms)}</h2>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <Boxes size={25} />
          </div>
          <div>
            <h2>ITAM CLOUD</h2>
            <span>CITUS PLATFORM</span>
          </div>
        </div>

        <div className="nav-caption">WORKSPACE</div>

        <nav className="navigation">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${activePage === id ? "active" : ""}`}
              onClick={() => setActivePage(id)}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-cluster">
            <div className="cluster-icon">
              <Database size={20} />
            </div>
            <div>
              <strong>Database Status</strong>
              <span><i /> All nodes healthy</span>
            </div>
          </div>
          <p>ITAM Distributed System</p>
          <p>PostgreSQL + Citus</p>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>ITAM System</span>
            <span>/</span>
            <strong>{currentPage}</strong>
          </div>

          <div className="topbar-right">
            <div className="search-box">
              <Search size={17} />
              <span>IT Asset Management</span>
            </div>
            <Bell size={19} className="topbar-icon" />
            <div className="profile">
              <div className="avatar">IT</div>
              <div>
                <strong>Administrator</strong>
                <span>Project Demo</span>
              </div>
              <ChevronDown size={15} />
            </div>
          </div>
        </header>

        <div className="page-content">
          {activePage === "overview" && renderOverview()}
          {activePage === "assets" && renderAssets()}
          {activePage === "cluster" && renderCluster()}
          {activePage === "performance" && renderPerformance()}

          <footer className="footer">
            IT Asset Management System · Distributed using PostgreSQL and Citus
            {updatedAt && (
              <span> · Results loaded: {updatedAt.toLocaleTimeString()}</span>
            )}
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;
