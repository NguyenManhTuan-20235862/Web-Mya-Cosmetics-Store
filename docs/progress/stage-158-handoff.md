# Chặng 158 — Store–Origin: handoff TEST-07

Hai nhánh cùng tên feature/stage-158-origin-store-source. Store baseline PR #73 97721b7; Origin baseline f9a6484. DEC-INT-010–016 giữ nguyên. Không bật tích hợp production, không dùng dữ liệu thật, không merge.

## Đã làm

- 158.1: fixture độc lập STORE API/worker + PHP Origin, PostgreSQL/Redis/MinIO riêng và Keycloak thật; credential ngẫu nhiên fixture, container PHP gọi qua host loopback/Docker Desktop, không firewall/public port. Dependency vendor chỉ copy mã package từ cache read-only sau so khớp Composer lock, không copy môi trường/data; cleanup docker project và DB *_test chính xác.
- 158.2: StoreClient machine OAuth2 bearer, cache token, timeout/retry/backoff, opaque cursor, projection/inbox durable, poll 20s, version/hash/dedup, quarantine stale/unknown, resync 410; immutable reconciliation lúc 02:00 VN và on-demand diagnostic chỉ khi comparable watermark. Không sửa tự động.
- 158.3: catalog, cart, wishlist dùng Store-authoritative UUID projection; local FEFO/price không fallback khi cờ on; wishlist giữ saved ID unavailable. Origin giữ content, gallery, slug, presentation group; DATA-02 phải xác minh mapping trước bật. Không fuzzy map SKU/brand/category. Giá không thể biểu diễn an toàn ở legacy UI thì fail closed.
- 158.4: exact address codes, explicit fee per method (unset -> reject, 0 must be configured), prepaid 0. Durable identity/key, PENDING_RESULT internal only, confirmed only Store proof; checkout retry same key, ownership and cancel; coupon hold/consume/release only verified state and cart mutate after proof.
- 158.5: guards service/model/bulk/policy/Filament for legacy inventory and order/Store-owned catalog write, existing web content retained; staff sees mapped order projection read-only and labeled legacy history. Raw SQL requires restricted runtime DB role setup at 160/162, not claimed from application guard alone.
- 158.6: actual HTTP through Origin and Store, synthetic DBs, fault proxy only fixture.

## Verified local runtime

Coherent TEST-07 seven phases PASSED on Origin ced12a9 and Store scenario 988684c, fixture with actual PHP, PostgreSQL, Store API/worker and genuine disposable Keycloak:
1. Catalog stable mapped UUID on rename, new price, tombstone.
2. Concurrent last-item checkout: exactly one acceptance, guest ownership isolated, no duplicate stock/legacy writes.
3. Lost actual accepted response: durable replay with same key, no duplicate.
4. Persistent Store outage: no accepted/local order; only unresolved recovery record awaiting proof.
5. Customer cancel and replay, same identity/version proof.
6. Six Store statuses across actual delivery, COD and posted return.
7. Same-watermark reconciliation match then deliberate drift, report no automatic repair; legacy order and inventory unchanged.

Additional: genuine PHP token/catalog returned six synthetic products, actual poll captured six durable projections; focused catalog/projection smoke passed; guard test 33 denied plus flag-off/web content/history/Filament pass. Official Next 15.5.29 locked install, lint, TypeScript, production build pass. No actual Next browser checkout HTTP was claimed (real PHP/Store REST with storefront CSRF, plus compile/build). Coupon focused fixture PASS exit 0 after test-only fixture resolver correction f64f71f; hold/consume/release once, cart exactly once, cancellation replay. Coherent seven-phase run and separate focused coupon run both verified; not a claim that one invocation had no harness correction.

## Remaining gates

Both repositories are private; fixture runner is local Windows Docker Desktop with exact dependency cache. Cross-repo CI requires owner-configured least-privilege read access to the Origin checkout and portable two-system image/vendor/network setup on CI runner. No CI success or acceptance claimed; do not skip TEST-07 silently. 159 data files and PM19 not provided; no real mapping, no UAT, no production enable. 160 depends on integrated 154/155/158 base (main includes 154/155 but stacked 158 does not), user handles review/merge. 161 requires VPS/domain and 162 explicit Go.
