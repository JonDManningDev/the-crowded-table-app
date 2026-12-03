# Audit latency comparison — issue #27

**Reproduction after the API route reorganization (2026-12-03):** Use the historical benchmark at `1bb8725` and its pinned baseline `4935def`, with the recorded schema and experiment sources. The workload below uses the pre-reorganization interface; "current code/migrations" means the measured revision, not the subsequent API. No measurements or experiment scripts have been changed.

## Scope and method

The baseline is `4935def` with migrations through `20261118000100`. Candidate A uses the shared synchronous audit service and migration `20261130000100`. Candidate B uses the same feature logic and schema, with its audit batch destination replaced in a separate experimental source copy and a durable PostgreSQL outbox with two independently pooled processors. The worker role and relations exist only in disposable local replay databases. They are removed after each run. No experimental persistence interface is registered by the application's permanent runtime.

Initial local-stack screens captured the original six/two/four audit submissions and verified one submission for both candidates. The final comparison replayed each schema into its own local database, used real local Auth tokens and mirrored their corresponding eligibility facts in the disposable database, and sent real HTTP requests using the real `ct_api` login. Runs followed baseline → synchronous → asynchronous → asynchronous → synchronous → baseline. Each run includes a warmup and identical fixture cycles at concurrency 1 and 4, with isolated and contended communities, genuine mutations, no-ops, denials and owner and category-filtered history reads. Each workload has 20 measured requests per variant (16 for the contended details workload). Fixture creation, setup and probing are outside the measured individual request times. The worker is active in async timing runs; before history reads, wait for delivery so the read has equivalent visible history. This changes the surrounding workload schedule for async and is included in its overall comparison window.

Raw diagnostic requests count actual `pg` client submissions, including `BEGIN`, `COMMIT` and authorization/setup. Their durations include driver transport, execution and waits. PostgreSQL `pg_stat_statements` supplies aggregate server execution data separately, including initialization and warmup. Explicit lock-window durations run from submission of the first explicit lock statement through commit/rollback and include possible acquisition wait; they do not isolate lock hold time. Synthetic non-local RTT projections assume warmed serial submissions and consistent execution costs; they are planning estimates, not hosted measurements.

## Measured round trips and transport impact

| Operation | Baseline total / audit | Sync total / audit | Async total / audit | Avoided sequential submissions | Transport savings at 15 / 25 / 35 ms RTT |
| --- | ---: | ---: | ---: | ---: | ---: |
| Community creation | 18 / 6 | 13 / 1 | 13 / 1 | 5 | 75 / 125 / 175 ms |
| Membership approval | 10 / 2 | 9 / 1 | 9 / 1 | 1 | 15 / 25 / 35 ms |
| Staff suspension | 13 / 4 | 10 / 1 | 10 / 1 | 3 | 45 / 75 / 105 ms |
| Settings change | 8 / 1 | 8 / 1 | 8 / 1 | 0 | 0 / 0 / 0 ms |
| Settings no-op | 7 / 0 | 7 / 0 | 7 / 0 | 0 | 0 / 0 / 0 ms |
| Denied settings write | 5 / 0 | 5 / 0 | 5 / 0 | 0 | 0 / 0 / 0 ms |
| Owner, filtered and denied history | 4 / 0 | 4 / 0 | 4 / 0 | 0 | 0 / 0 / 0 ms |
| Contended details changes | 8 / 1 | 8 / 1 | 8 / 1 | 0 | 0 / 0 / 0 ms |

The counts are invariant across both alternating comparison passes. At each non-local RTT, candidates A and B have exactly the same network contribution. The serial projection below adds `N × (RTT − 0.5 ms)` to observed local HTTP means, using the prior regional model's approximate local transport allowance. It excludes an additional user-to-API network RTT, pool changes and nonlinear network-induced contention. The percentage is relative to the projected request time of the baseline. The central 25 ms rows show the difference between candidates directly; the 15 and 35 ms rows show sensitivity.

| Operation | RTT | Baseline (ms) | Sync (ms) | Async (ms) | Sync savings | Async savings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Creation | 15 | 304.6 | 231.6 | 226.9 | 73.0 (24.0%) | 77.7 (25.5%) |
| Creation | 25 | 484.6 | 361.6 | 356.9 | 123.0 (25.4%) | 127.7 (26.3%) |
| Creation | 35 | 664.6 | 491.6 | 486.9 | 173.0 (26.0%) | 177.7 (26.7%) |
| Approval | 15 | 156.0 | 140.6 | 141.1 | 15.4 (9.8%) | 14.9 (9.6%) |
| Approval | 25 | 256.0 | 230.6 | 231.1 | 25.4 (9.9%) | 24.9 (9.7%) |
| Approval | 35 | 356.0 | 320.6 | 321.1 | 35.4 (9.9%) | 34.9 (9.8%) |
| Suspension | 15 | 202.4 | 156.1 | 155.6 | 46.4 (22.9%) | 46.8 (23.1%) |
| Suspension | 25 | 332.4 | 256.1 | 255.6 | 76.4 (23.0%) | 76.8 (23.1%) |
| Suspension | 35 | 462.4 | 356.1 | 355.6 | 106.4 (23.0%) | 106.8 (23.1%) |
| Settings | 15 | 125.8 | 124.8 | 125.0 | 1.0 (0.8%) | 0.8 (0.6%) |
| Settings | 25 | 205.8 | 204.8 | 205.0 | 1.0 (0.5%) | 0.8 (0.4%) |
| Settings | 35 | 285.8 | 284.8 | 285.0 | 1.0 (0.4%) | 0.8 (0.3%) |

## Local timing and load observations

Values are milliseconds, shown as observed p50 / p95 / p99. Small samples and pooled concurrency cells make tails descriptive; no statistically precise tail or saturation capacity claim is made.

| Operation | Baseline | Sync | Async |
| --- | ---: | ---: | ---: |
| Creation | 39.79 / 54.00 / 55.20 | 43.79 / 51.74 / 52.18 | 35.80 / 46.51 / 48.49 |
| Approval | 11.11 / 12.27 / 13.57 | 10.22 / 11.41 / 11.98 | 10.69 / 11.46 / 12.58 |
| Suspension | 13.22 / 16.96 / 17.96 | 11.07 / 12.07 / 12.11 | 10.65 / 11.54 / 11.63 |
| Settings | 8.87 / 13.95 / 15.39 | 8.78 / 9.80 / 10.15 | 8.71 / 10.96 / 10.97 |
| No-op | 8.58 / 9.89 / 10.07 | 7.62 / 8.47 / 9.17 | 7.59 / 9.06 / 9.12 |
| Denial | 5.80 / 10.14 / 11.24 | 5.52 / 7.94 / 8.51 | 5.36 / 6.46 / 7.12 |
| Owner history | 5.79 / 7.12 / 7.28 | 6.15 / 6.62 / 7.07 | 6.45 / 7.97 / 8.29 |
| Filtered history | 5.45 / 6.03 / 6.16 | 5.28 / 6.02 / 6.54 | 6.20 / 7.78 / 7.86 |
| Denied history | 6.48 / 10.04 / 11.11 | 5.62 / 8.48 / 8.70 | 5.23 / 6.07 / 6.68 |
| Contended details | 58.57 / 109.27 / 109.27 | 63.24 / 135.32 / 135.32 | 65.00 / 117.01 / 117.01 |

Mean observed transaction spans (baseline / sync / async) were 39.03 / 38.38 / 34.39 ms for creation, 9.48 / 8.65 / 9.03 ms for approval and 12.44 / 9.68 / 9.23 ms for suspension. Explicit lock windows for approval were 8.03 / 7.20 / 7.43 ms, and for suspension 11.06 / 8.27 / 7.79 ms. Contended details showed a variable tail even though counts and the one-row audit submission did not change. Mean explicit lock windows were 65.09 / 67.89 / 68.42 ms; the observations do not establish a reproducible change in server lock hold time. Mean application pool acquisition was at most 1.73 ms for creation and approximately 0.01–0.02 ms across other sampled workloads.

Each pass completed 98 measured requests, with intervening setup and seed writes. The full measured scheduling window was 3.17–3.24 s for baseline, 3.16–3.26 s for sync and 3.39–3.50 s for async, equivalent to approximately 30–31, 30–31 and 28–29 measured outcomes per second respectively in this fixture cycle. This is mixed-workload throughput including setup and async drain waits, not the maximum HTTP service capacity. All expected outcomes succeeded.

PostgreSQL aggregate request-path audit INSERT execution (including warmup/seed operations) was approximately 105–109 ms for baseline and 104–105 ms for sync. Async queue inserts were approximately 110–111 ms, plus 126–137 ms aggregate publication function execution. This experimental setup also includes the extra delivery correctness fixtures; those aggregated totals are directional and should not be treated as a strictly paired per-event comparison. The async worker made 1,002 and 1,015 calls (696 and 709 idle), with about 1.13 and 1.17 s cumulative client query time across two connections. Both runs published 305 normal-workload batches with zero delivery failures, maximum observed queue depth four events and maximum observed publication-lag upper approximations of 26.53 and 27.58 ms (source timestamp to pre-commit measurement plus client call duration). Sampling may miss short-lived backlog peaks.

## Correctness and selection

### Larger-history and contention follow-up

Repeat the comparison in both variant orders with 1,000 additional historical events per fixture, split equally between owner-only configuration and community-account history. The same real requests and authorization filters are exercised, including authorized category-filtered history and denied history. The measured submission counts remain identical to the preceding table. Observed p50 / p95 / p99 (ms), pooled across both 1,000-row passes:

| Operation | Baseline | Sync | Async |
| --- | ---: | ---: | ---: |
| Owner history | 9.48 / 10.42 / 11.35 | 9.35 / 10.41 / 10.69 | 9.55 / 11.40 / 11.74 |
| Filtered history | 11.09 / 14.39 / 15.26 | 10.46 / 12.42 / 13.84 | 10.13 / 13.27 / 13.31 |
| Denied history | 5.20 / 8.22 / 8.81 | 5.44 / 8.45 / 8.51 | 5.74 / 7.10 / 7.45 |
| Contended details | 62.24 / 113.59 / 113.59 | 54.63 / 106.07 / 106.07 | 57.04 / 108.55 / 108.55 |
| Creation | 40.90 / 64.13 / 64.75 | 37.56 / 51.85 / 53.26 | 37.13 / 49.48 / 50.09 |
| Approval | 10.76 / 16.63 / 18.46 | 9.66 / 12.00 / 12.05 | 10.45 / 11.86 / 12.02 |
| Suspension | 13.65 / 16.28 / 16.30 | 10.94 / 13.05 / 14.25 | 11.21 / 15.39 / 15.64 |
| Settings | 9.19 / 12.68 / 13.65 | 9.59 / 13.88 / 15.44 | 9.43 / 12.57 / 12.75 |

The larger-history results show no material history-read penalty for the selected candidate and no repeat of the small-fixture contended-details tail difference. The synchronous settings p95 is 1.2 ms higher at 1,000 rows with identical critical-path submission counts and a small sample; the smaller-history runs favor sync. These are variable local observations rather than a demonstrated regression. Normal async publication lag upper approximations remain below 27 ms, with zero delivery failures in each workload pass. A supplementary worker privilege probe initially stalled because the diagnostic pool was called using the callback-style `pool.query` interface; the interrupted disposable database and its eight mirrored fixtures were removed, the probe was corrected to use a checked-out connection, and the reverse-order pass completed including both direct worker/request denial checks.

The durable outbox experiment verified separately that an actual source API child process terminated after commit, an actual worker child process terminated before its publication commit, manual delivery rollback, concurrent independent processors, original provenance after the actor became ineligible and the community was archived, durable persistent-delivery failure with progress for an independent batch, and successful recovery. Full synchronous runtime verification is recorded in document 12. The worker experiment is kept as a test-only comparison; no worker credential, queue table, worker role or alternate production API is retained.

The additional async benefit is not established by these measurements. Both candidates have identical network-sensitive request-path submission counts, and the observed local differences are small relative to run variability. Sync has immediate history visibility and lower total work and operational complexity. Adopt synchronous transaction-level batching as recorded in ADR 0002.

Raw samples and query/worker diagnostics are under the ignored `server/test-results/audit-latency/` directory. The alternating run reports are `baseline-1796055548254.json`, `synchronous-1796055560255.json`, `asynchronous-1796055575556.json`, `asynchronous-1796055590901.json`, `synchronous-1796055603199.json` and `baseline-1796055615873.json`. The 1,000-row reports are `baseline-1796055674167.json`, `synchronous-1796055686567.json`, `asynchronous-1796055702084.json`, `asynchronous-1796055860452.json`, `synchronous-1796055872804.json` and `baseline-1796055885562.json`. Each records migration hashes and has 98 observations, for 1,176 measured outcomes across the twelve final passes. Reproduce via `node --env-file=.env.local tests/audit-latency-benchmark.mjs <variant> [1000]` from the server workspace with the local Supabase stack running. Use the pinned baseline revision and current code/migrations for the two candidates. No remote service or hosted data is used.
