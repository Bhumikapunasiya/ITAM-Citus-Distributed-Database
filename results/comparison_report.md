# PostgreSQL vs Citus Benchmark Results

Performance comparison of baseline PostgreSQL and distributed Citus database.

Latency values are in milliseconds. Operations/sec is extracted from the K6 custom counter.

## 1. Complete Results

| Database | Query | Mode | Avg(ms) | Median(ms) | P90(ms) | P95(ms) | Ops/sec |
|---|---|---|---:|---:|---:|---:|---:|
| baseline | Q1 | latency | 25.80 | 12.00 | 57.00 | 68.00 | 0.96 |
| baseline | Q1 | throughput | 9.79 | 7.00 | 19.00 | 24.00 | 506.00 |
| baseline | Q2 | latency | 100.60 | 46.00 | 202.40 | 219.20 | 0.90 |
| baseline | Q2 | throughput | 26.20 | 22.00 | 44.00 | 54.00 | 189.71 |
| baseline | Q3 | latency | 39.00 | 39.00 | 47.80 | 49.40 | 0.96 |
| baseline | Q3 | throughput | 30.17 | 25.50 | 50.00 | 62.00 | 164.77 |
| baseline | Q4 | latency | 44.00 | 41.00 | 55.60 | 59.80 | 0.95 |
| baseline | Q4 | throughput | 56.63 | 48.00 | 90.90 | 118.95 | 87.95 |
| baseline | Q5 | insert | 508.80 | 445.00 | 638.80 | 644.40 | 0.66 |
| citus | Q1 | latency | 16.80 | 10.00 | 31.20 | 36.60 | 0.95 |
| citus | Q1 | throughput | 13.37 | 11.00 | 22.00 | 30.00 | 368.48 |
| citus | Q2 | latency | 28.60 | 14.00 | 62.00 | 78.00 | 0.94 |
| citus | Q2 | throughput | 9.82 | 9.00 | 14.00 | 18.00 | 500.89 |
| citus | Q3 | latency | 16.00 | 11.00 | 25.80 | 29.40 | 0.97 |
| citus | Q3 | throughput | 10.41 | 10.00 | 15.00 | 17.00 | 472.56 |
| citus | Q4 | latency | 12.80 | 7.00 | 24.00 | 29.00 | 0.97 |
| citus | Q4 | throughput | 4.45 | 4.00 | 7.00 | 8.00 | 1098.45 |
| citus | Q5 | insert | 242.20 | 234.00 | 305.80 | 321.40 | 0.80 |

## 2. Latency Comparison

- Q1: Baseline = 25.80 ms, Citus = 16.80 ms, latency reduction = 34.88%.
- Q2: Baseline = 100.60 ms, Citus = 28.60 ms, latency reduction = 71.57%.
- Q3: Baseline = 39.00 ms, Citus = 16.00 ms, latency reduction = 58.97%.
- Q4: Baseline = 44.00 ms, Citus = 12.80 ms, latency reduction = 70.91%.

## 3. Throughput Comparison

- Q1: Baseline = 506.00 ops/sec, Citus = 368.48 ops/sec, Citus/Baseline = 0.73x.
- Q2: Baseline = 189.71 ops/sec, Citus = 500.89 ops/sec, Citus/Baseline = 2.64x.
- Q3: Baseline = 164.77 ops/sec, Citus = 472.56 ops/sec, Citus/Baseline = 2.87x.
- Q4: Baseline = 87.95 ops/sec, Citus = 1098.45 ops/sec, Citus/Baseline = 12.49x.

## 4. Batch Insert Comparison

Baseline insert latency: 508.80 ms.
Citus insert latency: 242.20 ms.
Latency reduction: 52.40%.

## 5. Experimental Notes

- Results are extracted from the canonical 18 JSON files.
- Latency and throughput are reported separately.
- Lower average latency indicates faster execution.
- Higher operations/sec indicates greater measured throughput.
- Performance comparisons should use identical workloads and test configurations.
