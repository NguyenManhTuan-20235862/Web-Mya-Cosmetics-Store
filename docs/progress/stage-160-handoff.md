# Stage 160 handoff (customer trial)

Base: Store `2463b7a`, Origin `ffd8c4d`. Scope: sample-only local trial; no production deployment, real customer data or screen redesign. No owner acceptance recorded.

| Work | Result | Evidence |
| --- | --- | --- |
| 160.1 explicit runtime module switches and production UI | PASS locally | `stage-160-module-flags.test.ts` actual production bundle on/off, PostgreSQL, API and Chromium. Initial route/security matrix 9/9; final targeted integration 11/11 (overlap one module test); invoice POS/customer debt 25/25; 66 distinct UI tests passed across initial run and isolated retry of one Vite-restart failure. Strict production bundle guard, typecheck, lint, module-flags unit test. CI builds the production web before integration. |
| 160.2 isolated sample trial HTTPS | PASS locally | `run-trial-compose-browser.mjs`, `run-trial-https-proxy.mjs`, `trusted-proxy.test.ts`, `stage-160-2-trial.md`: actual Docker images and fresh project; migration 103, provision/seed, HTTPS Admin and Staff browser sessions/banner, authenticated REST receipt/POS/delivery/COD/return/refund and exact reconciliation. Health verified using exported public CA, XFF spoof requests limited on 31st, reseed refused. Not all workflow UI buttons individually exercised. |
| 160.3 real browser checkout and price convergence | PARTIAL, not passed | Origin `frontend/tools/e2e/store-origin-browser-scenario.mjs` and Store `run-origin-two-system.mjs`. In actual isolated first run, Store price 100k → 120k observed on storefront 33.299s after committed change; checkout HTTP 201 returned 140k total incl. 20k shipping. Cold Next dev navigation assertion then failed. Harness prewarm/actual navigation wait added; final merged fixture and cancel/outage cases not verified because Windows connection interrupted twice. |
| 160.3 10,000 SKU and Stock Ledger | NOT VERIFIED | `run-origin-scale-scenario.mjs`: actual full/delta/public requests and delivered/returned order reconciliation fixture added. Exact Composer lock verified; both startup attempts interrupted/stalled, second exited 1 in PHP setup without scenario output. No timings or ledger PASS claimed. |
| 160.4 modal/Origin logo | PARTIAL, Store PASS | Stock ledger/copy/variants 30/30 repeated Chromium tests, nested receipt/booking E2E readiness changes not separately rerun. Original Origin logo test 10/10 with production standalone and pinned Chromium, issue not reproduced; no speculative timeout or production change. |

Combined Store local unit: 33 files / 113 tests PASS. Integrated typecheck/lint pass prior to fixture/doc follow-ups; OpenAPI generator output unchanged. See individual proof documents and exact commit history. No production flag enabled. GitHub CI independent from local evidence.

## Remaining
- Run the three unverified 160.3 assertions against the final combined source: full checkout/navigation/cancel + mid-submit outage, complete first sync and three-row delta of 10,000 SKUs with measured public list/search timings, ledger reconstruction after delivered/returned web order. Do not claim end-to-end SLO from one price observation.
- Store and Origin try-out scripts require a disposable named database and exact locked vendor/frontend dependencies. Keep prior dev stack untouched; no credentials in logs or Git.
- User reviews/fixes/merges the PRs. Stage 163 depends on merge of 160 into main; no 163 changes in these branches. 159, 161, 162, 164 remain out of scope.
