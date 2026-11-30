
import csv
import os
import matplotlib.pyplot as plt

CSV_FILE = "results/comparison_summary.csv"
OUTPUT_DIR = "results/figures"

os.makedirs(OUTPUT_DIR, exist_ok=True)

# Read benchmark results
data = {}

with open(CSV_FILE, newline="") as file:
    reader = csv.DictReader(file)

    for row in reader:
        key = (
            row["database"],
            row["query"],
            row["mode"]
        )
        data[key] = row


def get_value(database, query, mode, column):
    row = data.get((database, query, mode))

    if row is None or not row[column]:
        return None

    return float(row[column])


def create_comparison(mode, column, title, ylabel, filename, queries):

    baseline = [
        get_value("baseline", q, mode, column)
        for q in queries
    ]

    citus = [
        get_value("citus", q, mode, column)
        for q in queries
    ]

    if any(v is None for v in baseline + citus):
        raise ValueError(f"Missing values for {title}")

    x = list(range(len(queries)))
    width = 0.35

    fig, ax = plt.subplots(figsize=(10, 6))

    bars1 = ax.bar(
        [i - width / 2 for i in x],
        baseline,
        width,
        label="PostgreSQL Baseline"
    )

    bars2 = ax.bar(
        [i + width / 2 for i in x],
        citus,
        width,
        label="Citus"
    )

    ax.bar_label(bars1, fmt="%.2f", padding=3)
    ax.bar_label(bars2, fmt="%.2f", padding=3)

    ax.set_title(title)
    ax.set_xlabel("Query")
    ax.set_ylabel(ylabel)
    ax.set_xticks(x)
    ax.set_xticklabels(queries)
    ax.legend()
    ax.grid(axis="y", alpha=0.3)

    plt.tight_layout()

    path = os.path.join(OUTPUT_DIR, filename)
    plt.savefig(path, dpi=200)
    plt.close()

    print("Generated:", path)


# 1. Average query latency
create_comparison(
    "latency",
    "avg_ms",
    "Average Query Latency Comparison",
    "Latency (ms)",
    "average_latency.png",
    ["Q1", "Q2", "Q3", "Q4"]
)

# 2. P95 query latency
create_comparison(
    "latency",
    "p95_ms",
    "P95 Query Latency Comparison",
    "P95 Latency (ms)",
    "p95_latency.png",
    ["Q1", "Q2", "Q3", "Q4"]
)

# 3. Query throughput
create_comparison(
    "throughput",
    "operations_per_sec",
    "Query Throughput Comparison",
    "Operations per second",
    "throughput.png",
    ["Q1", "Q2", "Q3", "Q4"]
)

# 4. Batch insert latency
create_comparison(
    "insert",
    "avg_ms",
    "Batch Insert Latency Comparison",
    "Latency (ms)",
    "insert_latency.png",
    ["Q5"]
)

print("\nALL PERFORMANCE GRAPHS GENERATED SUCCESSFULLY!")
