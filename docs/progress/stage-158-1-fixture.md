# 158.1 — Disposable Store–Origin test fixture

Store runtime is built from this checkout, not a stale container image. Origin backend is an archive of the explicitly selected test checkout's committed HEAD (not a live app volume or working tree). No Origin .env, DB, uploads, storage, session or cache from the default project is copied. Vendor-only cache may be read-only mounted after exact production Composer lock version/source/dist reference/shasum comparison; only dependency code is copied to a new isolated app volume. Mismatch fails closed (restore pinned dependencies separately, no network install in runner). Pinned cached PHP dev, PostgreSQL 16.10, Redis 7.4.6, MinIO, Keycloak 26.8.2 images; new Compose project, fresh volumes and random runtime secrets. Store uses only a newly created named *_test DB and disposable bucket. Origin uses new mya_158_<random>_test database.

Windows PowerShell from Store stage-158 root, after frozen dependency restore:

```powershell
$env:TEST_DATABASE_URL='postgresql://mya_dev:<local-test-password>@127.0.0.1:55432/mya_158fixture_test'
$env:ORIGIN_FIXTURE_ROOT='<separate-test-Origin-checkout>'
$env:ORIGIN_FIXTURE_FOCUSED='1'
$env:ORIGIN_FIXTURE_SCENARIO='tests/fixtures/run-origin-system-scenario.mjs'
node --import ./apps/server/node_modules/tsx/dist/loader.mjs tests/fixtures/run-origin-two-system.mjs
```

Without scenario, runner performs real PHP machine token/catalog proof and durable Origin StoreClient polling. Focused flag runs tracked catalog/projection/guard smoke tools before seeding and checkout coupon fixture after scenario. Do not run concurrently with another process on fixture ports. Origin PHP/fixture PostgreSQL/Keycloak/storage publish only host loopback 8088/55442/58024/59023; Store API 3098 and test fault proxy 3097 bind loopback. Origin PHP reaches host loopback via host.docker.internal (tested from disposable container); no firewall modification. Keycloak issuer fixed to loopback, service credentials generated per run; worker and API flags on only for test. No browser frontend process required for PHP REST scenarios: test Origin header http://localhost:5188; actual Next frontend remains a separate check.

Scenario callback exposes only fresh fixture identity, synthetic product IDs, admin session, Store query and Origin query restricted to SELECT in read-only transactions, and explicit fault/drift actions limited to seeded fixture product IDs. Proxy can disconnect after a successful actual POST /orders, or simulate outage; never publishes tokens or payload. Poll waits for pending Store outbox publication before actual Origin poll. Reconciliation uses on-demand immutable result at matching watermark and rejects previous/stale run. No data writes are repaired by reconciliation.

Cleanup stops only child API/worker, removes the unique Compose project and its volumes and source archive, drops only Store DB created successfully by runner, and removes its temporary generated fixture configuration. Existing dependency cache remains read-only and is not removed. Failed setup emits redacted diagnostics, not generated secrets. If killed externally before finally, identify the exact printed/test-owned project and DB before cleaning; never run a generic prune or default compose down.

158.1 is local integration infrastructure, not production rollout. Full TEST-07 evidence depends on successful 158.6 scenario and focused checks; actual acceptance remains user review.

Verified 158.1: real disposable Keycloak token from the PHP container, actual Store catalog returned six synthetic products; Origin StoreClient poll captured six durable projections. Real focused catalog and pure projection checks passed. Initial integrated scenario stopped on hydrate response shape assertion; guard smoke initially required unavailable PHPUnit runtime, fixed separately and requires retest. These are not TEST-07 pass evidence.
