# 164.5 — Đối chiếu mã việc giai đoạn 5 (mốc nguồn trước 164)

**Nguồn:** `Schedule Store.xlsx`, sheet **Chi tiết**, dòng 139–190; đọc cột A/F/I/K, giữ nguyên trạng thái nguồn. Không sửa workbook. Bản code so với main `854a10d` (24/12/2026), trước các thay đổi 164. Đây là bảng trạng thái và chứng cứ đã ghi trước đó, không tái ký nghiệm thu; cột cuối dẫn đến chứng cứ mới ở bàn giao 164 nếu có.

| Dòng | Mã việc — tên | Trạng thái workbook | Căn cứ/điều kiện còn lại (đối chiếu 164) | Kết luận phạm vi 164 |
|---:|---|---|---|---|
| 139 | PM-18 — Chốt hợp đồng tích hợp Store–Origin | Chờ nghiệm thu | ADR 0016 DEC-INT-006–016; [hợp đồng](arc-07-origin-draft.md), PR Store #69. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 140 | PM-19 — Chốt kế hoạch chuyển dữ liệu | Chưa bắt đầu | 159: cần export thật và DATA-01; không thuộc 164. | Chưa làm — chờ 159/export. |
| 141 | BE-23 — Báo cáo Cuối ngày (REPORT-001) — API | Chờ nghiệm thu | [154.2](stage-154-2-daily.md), test report-common và report-basis. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 142 | BE-24 — Báo cáo Bán hàng (REPORT-002) — API | Chờ nghiệm thu | [154](stage-154-handoff.md), tests/integration/sales-reports.test.ts; ADR 0017 giữ bộ lọc ngoài phạm vi. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 143 | BE-38 — Thiết lập Bảo mật (SETTINGS-SECURITY-001) — API | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 144 | BE-39 — Thiết lập Lịch sử thao tác (SETTINGS-AUDIT-001) — API | Chờ nghiệm thu | [155.1](stage-155-1-audit.md), tests/integration/audit-history.test.ts; IP IdP/staging còn phải đối chiếu. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 145 | ORG-01 — Khảo sát thay đổi Origin | Chờ nghiệm thu | [156 khảo sát](arc-07-origin-draft.md), ADR 0016. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 146 | BE-26 — Báo cáo Hàng hóa (REPORT-004) — API | Chờ nghiệm thu | [154](stage-154-handoff.md), tests/integration/goods-sales-report.test.ts; nhóm hiện tại, không suy snapshot. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 147 | FE-20 — Báo cáo Cuối ngày (REPORT-001) — UI | Chờ nghiệm thu | [154](stage-154-handoff.md), tests/e2e/report-workspace.spec.ts. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 148 | FE-35 — Thiết lập Bảo mật (SETTINGS-SECURITY-001) — UI | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 149 | DB-13 — Bảng tích hợp | Chờ nghiệm thu | [156.3](stage-156-3-origin-infrastructure.md), tests/integration/origin-infrastructure.test.ts; [157](stage-157-handoff.md). | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 150 | BE-25 — Báo cáo Đặt hàng (REPORT-003) — API | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 151 | BE-41 — Thiết lập Khóa sổ (SETTINGS-LOCK-001) — API | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 152 | FE-21 — Báo cáo Bán hàng (REPORT-002) — UI | Chờ nghiệm thu | [154](stage-154-handoff.md), tests/e2e/report-workspace.spec.ts; UI #79 cập nhật tự lập. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 153 | FE-36 — Thiết lập Lịch sử thao tác (SETTINGS-AUDIT-001) — UI | Chờ nghiệm thu | [155](stage-155-handoff.md), tests/ui/audit-history.spec.ts; #79/#81 chỉnh UI, không mở export. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 154 | API-06 — Hợp đồng API tích hợp Origin | Chờ nghiệm thu | [156](arc-07-origin-draft.md), docs/openapi.yaml; tests/integration/origin-infrastructure.test.ts. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 155 | TEST-06 — Test 3 báo cáo nhóm B | Chờ nghiệm thu | [154.5](stage-154-5-reconciliation.md), tests/integration/report-reconciliation154.test.ts. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 156 | OPS-04 — Môi trường tích hợp Store + Origin | Đang làm | [158](stage-158-6-two-system.md), [160](stage-160-handoff.md); staging 161. | Đạt local TEST-07 164; staging chưa. |
| 157 | DATA-02 — Script chuyển dữ liệu | Chưa bắt đầu | 159: cần ánh xạ thật sau PM-19; không thuộc 164. | Chưa làm — chờ 159/PM-19. |
| 158 | INT-01 — API catalog cho Origin | Chờ nghiệm thu | [157.1](stage-157-1-catalog.md), tests/integration/origin-catalog.test.ts. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 159 | BE-27 — Báo cáo Khách hàng (REPORT-005) — API | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 160 | BE-28 — Báo cáo Nhà cung cấp (REPORT-006) — API | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 161 | FE-22 — Báo cáo Đặt hàng (REPORT-003) — UI | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 162 | FE-23 — Báo cáo Hàng hóa (REPORT-004) — UI | Chờ nghiệm thu | [154](stage-154-handoff.md), tests/e2e/report-workspace.spec.ts; lọc nhóm cha/con. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 163 | SEC-05 — Bảo mật API tích hợp | Chờ nghiệm thu | [156.3](stage-156-3-origin-infrastructure.md), [157](stage-157-handoff.md); test Keycloak/auth/rate/permission. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 164 | INT-02 — API nhận đơn từ Origin | Chờ nghiệm thu | [157](stage-157-handoff.md), tests/integration/origin-orders.test.ts. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 165 | ORG-02 — Client Store API trong Laravel | Đang làm | [158](stage-158-handoff.md), Origin PR #68; staging ở 161. | Đạt local TEST-07 trên pin; staging chưa. |
| 166 | BE-29 — Báo cáo Nhân viên (REPORT-007) — API | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 167 | FE-24 — Báo cáo Khách hàng (REPORT-005) — UI | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 168 | FE-25 — Báo cáo Nhà cung cấp (REPORT-006) — UI | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 169 | FE-38 — Thiết lập Khóa sổ (SETTINGS-LOCK-001) — UI | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 170 | FE-39 — Rà soát UI toàn hệ thống | Chờ nghiệm thu | [ma trận 155](stage-155-settings-route-matrix.md), tests/ui/stage-155-route-smoke.spec.ts; #81 có phone-cards.spec.ts, chưa thay UAT. | Có smoke 155; 164.5 còn 20 tiêu chí UI chưa đạt, chờ review. |
| 171 | INT-03 — Sự kiện thay đổi tồn/giá/trạng thái đơn | Chờ nghiệm thu | [157.3](stage-157-3-events.md), tests/integration/origin-events.test.ts. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 172 | FE-26 — Báo cáo Nhân viên (REPORT-007) — UI | Hoãn | Hoãn sau go-live theo DEC-SCOPE-001, [ADR 0006](../adr/0006-go-live-scope.md); không làm 164. | Hoãn theo ADR 0006. |
| 173 | ORG-03 — Checkout đẩy đơn sang Store | Chờ nghiệm thu | [158.6](stage-158-6-two-system.md), Origin PR #68. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 174 | DOC-03 — Tài liệu API tích hợp | Chờ nghiệm thu | [156](arc-07-origin-draft.md) và OpenAPI; PR Store #69. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 175 | PM-20 — Nghiệm thu chặng 5 | Chưa bắt đầu | Chờ REV-04 và quyết định chủ dự án; không tự nghiệm thu. | Chưa nghiệm thu — chờ chủ dự án sau REV-04. |
| 176 | REV-04 — Review chặng 5 | Đang làm | PR #78 (163), #79 và #81 UI đã merge; chủ review toàn giai đoạn sau 164. | Chờ chủ dự án review 164. |
| 177 | DATA-03 — Chạy thử chuyển dữ liệu | Chưa bắt đầu | 159: cần dữ liệu được phép; không thuộc 164. | Chưa làm — chờ 159 rồi 161. |
| 178 | TEST-07 — Test tích hợp Store–Origin | Đang làm | [158.6](stage-158-6-two-system.md), [160](stage-160-handoff.md); xem bằng chứng 164.3 tại stage-164-handoff.md. | Đạt local 7/7 và Chromium với SQL lock; chờ CI Store. |
| 179 | INT-04 — Job đối soát Store–Origin | Chờ nghiệm thu | [157.4](stage-157-4-reconciliation.md), tests/integration/origin-reconciliation.test.ts. | Đã có bằng chứng triển khai trước 164; chờ nghiệm thu. |
| 180 | ORG-04 — Ngừng ghi kho và xử lý đơn trên Filament | Đang làm | [158](stage-158-handoff.md), guard service chưa đủ bảo vệ SQL; xem 164.2a tại stage-164-handoff.md. | Đạt khóa SQL + TEST-07 local và bước CI Origin, chờ nghiệm thu. |
| 181 | OPS-05 — Chuẩn bị production | Đang làm | [160.2](stage-160-2-trial.md); xem 164.2b–f tại stage-164-handoff.md; VPS server 161. | Đạt các phần thử local 164.2; VPS/TLS thật 161. |
| 182 | ORG-05 — Storefront Next.js dùng nguồn mới | Chờ nghiệm thu | [160](stage-160-handoff.md), Store #77, Origin #69; evidence kết nối mẫu. | Đạt Chromium paired 164 local; CI Origin #70 live browser đỏ, chờ review. |
| 183 | SEC-06 — Kiểm tra trước go-live | Chưa bắt đầu | Xem chứng cứ 164.2 tại stage-164-handoff.md; phần server 161. | Chưa đạt toàn bộ — advisory HIGH & kiểm server còn mở. |
| 184 | TEST-08 — Test hiệu năng | Chưa bắt đầu | Mốc cũ [146](stage-146-catalog-search-performance.md) chỉ danh mục; xem 164.1 tại stage-164-handoff.md. | Chưa đạt toàn bộ: 44/46 p95 đạt; 7 báo cáo đo được, POS chồng tải p95 2.145ms >1s, API năm ngoài contract. Xem 164.1. |
| 185 | TEST-09 — Hồi quy toàn bộ trước UAT | Chưa bắt đầu | Kiểm hồi quy trước UAT theo staging 161, không tự đánh dấu đạt. | Chưa làm — 161. |
| 186 | PM-21 — UAT và quyết định go-live | Chưa bắt đầu | 161/162: UAT/Go của chủ dự án; không tự quyết. | Chưa làm — UAT/Go 161–162. |
| 187 | REV-05 — Review triển khai | Chưa bắt đầu | Review triển khai sau đủ gate 161–162; không thuộc 164. | Chưa làm — review triển khai. |
| 188 | OPS-06 — Runbook go-live & rollback | Đang làm | [runbook cục bộ](../runbooks/local-and-release.md); xem 164.4b tại stage-164-handoff.md, staging 161. | Đạt runbook và bật/tắt module mẫu; rollback ảnh cũ/staging chưa kiểm. |
| 189 | DOC-04 — Hướng dẫn chủ shop & runbook | Đang làm | [Hướng dẫn shop](../huong-dan/README.md); ảnh mẫu và test không thay kiểm người mới; duyệt chủ shop chờ. | Đạt tài liệu/14 ảnh mẫu; người mới 5 việc chưa UAT. |
| 190 | DATA-04 — Cutover dữ liệu thật | Chưa bắt đầu | 162: cutover thật cần PM-21 và số cuối các mã; không thuộc 164. | Chưa làm — 162/Go. |

**Quy tắc:** Chờ nghiệm thu không phải Đã nghiệm thu. Đang làm/Chưa bắt đầu giữ nguyên đến khi có bằng chứng mới; 159, 161, 162 không thuộc chặng 164. Kết luận REV-04 do chủ dự án review, PM-20 chỉ đóng khi chủ chốt và có đủ chứng cứ; không suy từ CI xanh.
