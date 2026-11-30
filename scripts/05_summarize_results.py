
import json
import csv
from pathlib import Path

# Project directories
ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "results"

CSV_FILE = RESULTS / "comparison_summary.csv"
REPORT_FILE = RESULTS / "comparison_report.md"

COLUMNS = [
    "database",
    "query",
    "mode",
    "avg_ms",
    "median_ms",
    "p90_ms",
    "p95_ms",
    "min_ms",
    "max_ms",
    "operations",
    "operations_per_sec"
]


def get_value(metric, *keys):
    """Extract a metric value safely."""
    for key in keys:
        value = metric.get(key)
        if value is not None:
            try:
                return round(float(value), 3)
            except (ValueError, TypeError):
                return ""
    return ""


def load_result(database, query, mode, filename):

    filepath = RESULTS / filename

    row = {
        "database": database,
        "query": query,
        "mode": mode
    }

    for col in COLUMNS[3:]:
        row[col] = ""

    if not filepath.exists():
        print("MISSING:", filename)
        return row

    try:
        with open(filepath, "r") as f:
            data = json.load(f)

        metrics = data.get("metrics", {})

        latency = metrics.get("sql_latency_ms", {})
        operations = metrics.get("sql_operations", {})

        row["avg_ms"] = get_value(latency, "avg")
        row["median_ms"] = get_value(latency, "med")
        row["p90_ms"] = get_value(latency, "p(90)")
        row["p95_ms"] = get_value(latency, "p(95)")
        row["min_ms"] = get_value(latency, "min")
        row["max_ms"] = get_value(latency, "max")

        row["operations"] = get_value(
            operations, "count", "value"
        )

        row["operations_per_sec"] = get_value(
            operations, "rate"
        )

        if not latency:
            print("WARNING: No latency metric in", filename)

    except Exception as e:
        print("ERROR reading", filename, e)

    return row


# Build the exact 18-file comparison set
specifications = []

for database in ["baseline", "citus"]:

    for q in range(1, 5):

        specifications.append(
            (database, f"Q{q}", "latency",
             f"{database}_q{q}_latency.json")
        )

        specifications.append(
            (database, f"Q{q}", "throughput",
             f"{database}_q{q}_throughput.json")
        )

    specifications.append(
        (database, "Q5", "insert",
         f"{database}_q5_insert.json")
    )


# Extract all results
rows = []

for database, query, mode, filename in specifications:

    row = load_result(
        database, query, mode, filename
    )

    rows.append(row)


# Save CSV
RESULTS.mkdir(exist_ok=True)

with open(CSV_FILE, "w", newline="") as f:

    writer = csv.DictWriter(
        f,
        fieldnames=COLUMNS
    )

    writer.writeheader()
    writer.writerows(rows)


# Helper functions for comparison
def find_row(database, query, mode):

    for row in rows:
        if (
            row["database"] == database
            and row["query"] == query
            and row["mode"] == mode
        ):
            return row

    return {}


def numeric(value):

    try:
        return float(value)
    except (ValueError, TypeError):
        return None


def fmt(value):

    number = numeric(value)

    if number is None:
        return "N/A"

    return f"{number:.2f}"


# Generate Markdown report
report = []

report.append("# PostgreSQL vs Citus Benchmark Results\n")

report.append(
    "Performance comparison of baseline PostgreSQL "
    "and distributed Citus database.\n"
)

report.append(
    "Latency values are in milliseconds. "
    "Operations/sec is extracted from the K6 custom counter.\n"
)

report.append("## 1. Complete Results\n")

report.append(
    "| Database | Query | Mode | Avg(ms) | Median(ms) "
    "| P90(ms) | P95(ms) | Ops/sec |"
)

report.append(
    "|---|---|---|---:|---:|---:|---:|---:|"
)

for r in rows:

    report.append(
        f"| {r['database']} "
        f"| {r['query']} "
        f"| {r['mode']} "
        f"| {fmt(r['avg_ms'])} "
        f"| {fmt(r['median_ms'])} "
        f"| {fmt(r['p90_ms'])} "
        f"| {fmt(r['p95_ms'])} "
        f"| {fmt(r['operations_per_sec'])} |"
    )


report.append("\n## 2. Latency Comparison\n")

for q in range(1, 5):

    b = find_row("baseline", f"Q{q}", "latency")
    c = find_row("citus", f"Q{q}", "latency")

    base = numeric(b.get("avg_ms"))
    citus = numeric(c.get("avg_ms"))

    if base is not None and citus is not None and base > 0:

        improvement = (base - citus) / base * 100

        report.append(
            f"- Q{q}: Baseline = {base:.2f} ms, "
            f"Citus = {citus:.2f} ms, "
            f"latency reduction = {improvement:.2f}%."
        )


report.append("\n## 3. Throughput Comparison\n")

for q in range(1, 5):

    b = find_row("baseline", f"Q{q}", "throughput")
    c = find_row("citus", f"Q{q}", "throughput")

    base = numeric(b.get("operations_per_sec"))
    citus = numeric(c.get("operations_per_sec"))

    if base is not None and citus is not None and base > 0:

        ratio = citus / base

        report.append(
            f"- Q{q}: Baseline = {base:.2f} ops/sec, "
            f"Citus = {citus:.2f} ops/sec, "
            f"Citus/Baseline = {ratio:.2f}x."
        )


report.append("\n## 4. Batch Insert Comparison\n")

b = find_row("baseline", "Q5", "insert")
c = find_row("citus", "Q5", "insert")

base = numeric(b.get("avg_ms"))
citus = numeric(c.get("avg_ms"))

if base is not None and citus is not None and base > 0:

    improvement = (base - citus) / base * 100

    report.append(
        f"Baseline insert latency: {base:.2f} ms."
    )

    report.append(
        f"Citus insert latency: {citus:.2f} ms."
    )

    report.append(
        f"Latency reduction: {improvement:.2f}%."
    )


report.append("\n## 5. Experimental Notes\n")

report.append(
    "- Results are extracted from the canonical 18 JSON files."
)

report.append(
    "- Latency and throughput are reported separately."
)

report.append(
    "- Lower average latency indicates faster execution."
)

report.append(
    "- Higher operations/sec indicates greater measured throughput."
)

report.append(
    "- Performance comparisons should use identical workloads "
    "and test configurations."
)


with open(REPORT_FILE, "w") as f:
    f.write("\n".join(report) + "\n")


# Print final summary
existing = sum(
    (RESULTS / item[3]).exists()
    for item in specifications
)

print("\n" + "=" * 65)
print("POSTGRESQL VS CITUS BENCHMARK SUMMARY")
print("=" * 65)

for r in rows:

    print(
        f"{r['database']:10} "
        f"{r['query']:4} "
        f"{r['mode']:12} "
        f"AVG: {fmt(r['avg_ms']):>8} ms "
        f"P95: {fmt(r['p95_ms']):>8} ms "
        f"OPS/SEC: {fmt(r['operations_per_sec'])}"
    )

print("\nExpected JSON files:", len(specifications))
print("Existing JSON files:", existing)
print("Missing JSON files:", len(specifications) - existing)

print("\nGenerated successfully:")
print(CSV_FILE)
print(REPORT_FILE)

print("=" * 65)
