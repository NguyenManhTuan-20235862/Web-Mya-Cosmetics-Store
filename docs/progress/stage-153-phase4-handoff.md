# Chặng 153.4 — Bàn giao giai đoạn 4 (bản nháp trước review)

**Nguồn:** Schedule Store.xlsx, sheet Chi tiết A:L, dòng 99–138 (ngày 15–22); DB-09 dòng 97 giao với giai đoạn 4, REV-02 dòng 98 thuộc giai đoạn 3. Kế hoạch plan-chang-152-153.md, mục 153.1–153.4. Baseline branch `feature/stage-153-seller-dashboard-forecast` tại `a949898` (bản #67 được chủ dự án cập nhật). Chỉ đọc workbook, không thay đổi trạng thái nghiệm thu.

**Caveat:** `docs/progress/stage-152-close-evidence.md` ghi kết quả local tới `b01fd19`: api generate, typecheck, lint, 98/98 unit và build đạt; fixture CI cục bộ; chưa tự suy ra CI GitHub hoặc 153 đạt. `a949898` thêm migration 093, đổi hoàn trả đủ tiền khi hãng còn nợ COD, reconciliation/ledger/dashboard và các test liên quan; cần kiểm chính SHA này và stack 153. Migration 093 đã dùng cho carrier debt refund, 153 phải cấp số migration kế tiếp không đè. Không sửa lịch sử.

**Trạng thái trong Schedule:** 40 dòng = 34 Đang làm, 3 Chờ nghiệm thu, 2 Đã nghiệm thu, 1 Chưa bắt đầu. Status giữ nguyên nguồn; bằng chứng ở đây là triển khai/kiểm cục bộ, không phải lời duyệt của owner.

| Dòng | Mã | Người phụ trách | Tên việc | Trạng thái hiện tại | Bằng chứng đã có | Việc mở / bước tiếp theo |
|---:|---|---|---|---|---|---|
| 99 | ARC-06 | agent-architect | Thiết kế engine báo cáo dùng chung | Đang làm | PR #35–36: engine Cuối ngày, dữ liệu, ngày ghi nhận và quyền trước tổng hợp. | Chưa có bằng chứng dùng chung cả bảy màn và Dashboard; phần báo cáo 154+ riêng. |
| 100 | BE-13 | agent-be | Khách hàng | Đang làm | customer-directory-http, customer-debt, customer-debt-reversal, customer-delivery-debt; CUS-AC001 HTTP 8/8, UI 1/1 (152). | Ma trận khách 14/50 đạt; 10 thiếu chức năng, 25 thiếu bằng chứng, 1 hoãn. |
| 101 | BE-14 | agent-be | Đặt hàng | Đang làm | booking-demand, local-pos-source, cashbook-workspace, booking-editor; 152 booking/cash/POS E2E 5/5. | 153.1 người bán; ma trận đặt hàng 8/54 đạt, 13 thiếu chức năng, 31 thiếu bằng chứng, 2 hoãn; Origin INT-02 chưa bật. |
| 102 | BE-34 | agent-be | Thiết lập Đơn hàng (SET-ORDER-001) (SETTINGS-ORDER-001) — API | Chờ nghiệm thu | Trang chỉ đọc ADR 0015, 152 kiểm liên kết thiết lập và RBAC. | Giữ Chờ nghiệm thu của chủ dự án; không mở ghi ngoài quyết định. |
| 103 | BE-35 | agent-be | Thiết lập Khách hàng (SETTINGS-CUSTOMER-001) — API | Đang làm | customer-directory-http: trường bắt buộc, hồ sơ và quyền. | Chưa đối chiếu hết settings-final-review-ac-tc-v1.9; quick-add khi bán/đặt còn thiếu. |
| 104 | FE-11 | agent-fe | Khách hàng | Đang làm | customers UI, customer-debt, CUS-AC001 initial/reset active và phân trang. | Còn tìm hóa đơn/email/nợ, ảnh/nhập, quick-add và doanh số theo kỳ; không nghiệm thu cả màn từ ca cục bộ. |
| 105 | API-04 | agent-api | Hợp đồng: Đơn hàng, Khách, Sổ quỹ, NV | Đang làm | OpenAPI/codegen/typecheck tại b01fd19; a949898 đã đổi contract refund COD. | 153.1 phải sinh lại API, chạy contract/typecheck trên SHA cuối; scope API-04 rộng hơn thay đổi người bán. |
| 106 | DB-11 | agent-db | Bảng Sổ quỹ | Chờ nghiệm thu | Idempotency và cashOperation, bó buộc 071/082/090; category091, carrier092/093. | Giữ Chờ nghiệm thu; kiểm lại 093, nguồn số dư đầu kỳ thật DATA-02. |
| 107 | BE-15 | agent-be | Hóa đơn | Đang làm | invoice-pos: giảm giá, thanh toán nhiều phương thức, nợ, rollback, trả hàng; print-snapshots. | 153.1 người bán; toàn bộ invoice-list/create AC chưa đạt (INV 1/26, INV2 2/45 trong ma trận 152). |
| 108 | BE-19 | agent-be | Nhân viên & tài khoản | Đang làm | employee-workflow, staff-lifecycle, user-settings; fixture Keycloak 6/6 tại 152. | 153.1 AC-EMP-31/34/37: snapshot, mặc định, quyền sửa, lọc nhân viên lịch sử, trả theo người bán gốc. |
| 109 | BE-36 | agent-be | Thiết lập Sổ quỹ (tài khoản ngân hàng) (SETTINGS-CASH-001) — API | Đang làm | VietQR V1 và DEC-152-003; supplier-debt, print-snapshots, order-settings-links. | Danh mục đã được chủ dự án chốt 23/12; kiểm contract/gate QR, chưa kết luận tất cả settings AC. |
| 110 | FE-12 | agent-fe | Đặt hàng | Đang làm | booking-editor, booking-demand, booking-customer, booking-pos-version; E2E 152. | 153.1 chọn người bán; thiếu sao, cột/lựa chọn/xuất, sao chép và luồng tab nguồn theo ma trận. |
| 111 | FE-13 | agent-fe | Hóa đơn & POS | Đang làm | pos-consent nhiều giỏ, giảm giá Admin, counter permissions; invoice-pos-workspace. | 153.1 người bán; picker nâng cao, nhóm/thuộc tính, quick-add, lọc/cột/lựa chọn/xuất còn thiếu. |
| 112 | FE-32 | agent-fe | Thiết lập Khách hàng (SETTINGS-CUSTOMER-001) — UI | Đang làm | customer-directory.spec, customer-retry, required fields. | Còn quick-add tại POS/phiếu đặt, kiểm toàn bộ trang thiết lập. |
| 113 | BE-16 | agent-be | Vận đơn & giao hàng | Đang làm | delivery-workspace: phân công/selection export/COD/cọc/trả trước, 092 khoản hãng nợ. | a949898 thêm 093 hoàn đủ khi hãng còn nợ; kiểm lại cùng SHA cuối. Chưa đủ toàn bộ shipment/delivery AC, Admin-only. |
| 114 | BE-18 | agent-be | Sổ quỹ | Đang làm | cashbook-category-export, customer-debt-reversal, supplier-debt, cashbook-workspace, reconciliation. | 16/56 đạt, 10 thiếu chức năng, 29 thiếu bằng chứng, 1 hoãn trong ma trận 152; kiểm lại 093. |
| 115 | BE-40 | agent-be | Thiết lập Mẫu in (SETTINGS-PRINT-001) — API | Chờ nghiệm thu | print-snapshots: PDF bất biến, K80/A4, QR, quyền tải. | Giữ Chờ nghiệm thu; không đồng nhất browser PDF với máy in thật; kiểm lại 093 và 153. |
| 116 | FE-16 | agent-fe | Sổ quỹ | Đang làm | cashbook-category-export.spec selection/xuất 1/1, cashbook-workspace E2E 152. | Bộ lọc actor chưa có; thiếu hạch toán, sao/cột/note và bằng chứng đầy đủ. |
| 117 | FE-17 | agent-fe | Nhân viên | Đang làm | employee-workflow, user-settings, staff-lifecycle; E2E Keycloak. | 153.1 chọn người bán, history/lọc ID cũ; không đánh dấu toàn bộ EMP đã nghiệm thu. |
| 118 | FE-31 | agent-fe | Thiết lập Đơn hàng (SET-ORDER-001) (SETTINGS-ORDER-001) — UI | Đang làm | order-settings-links.spec: liên kết từ Đặt hàng/Hóa đơn/POS cho Admin, ẩn Staff. | 152 local đạt phần thay đổi; chủ dự án cần đối chiếu nghiệm thu UI settings. |
| 119 | FE-33 | agent-fe | Thiết lập Sổ quỹ (tài khoản ngân hàng) (SETTINGS-CASH-001) — UI | Đang làm | order-settings-links, VietQR V1 catalogue; ngân hàng chỉ hiển thị theo nguồn hỗ trợ. | Kiểm quyền và hợp đồng UI trên stack cuối, không mở QR chưa hỗ trợ. |
| 120 | TEST-04 | agent-test | Test Đơn hàng, Khách, Sổ quỹ, NV | Đang làm | run-goods 9/9, booking 5/5, employee 6/6; verify-e2e-coverage so 49 định danh. | Chạy CI đầy đủ trên đúng SHA 153, không skip/flaky; chưa quan sát CI a949898. |
| 121 | PM-22 | pm | Chốt mối quan tâm của 3 báo cáo | Đã nghiệm thu | ADR 0017, DEC-RPT-001–003; phạm vi 3 báo cáo đã được chủ dự án duyệt. | Giữ Đã nghiệm thu; các báo cáo 154+ thực hiện riêng. |
| 122 | BE-17 | agent-be | Trả hàng bán (RET-001) | Đang làm | invoice-pos, delivery-workspace, customer-debt: trả theo nguồn, cấn nợ trước, hoàn quỹ. | 093 hoàn đủ dù hãng còn nợ; kiểm lại cùng stack. Ma trận trả bán 7/57 đạt, 14 thiếu chức năng, 33 thiếu bằng chứng, 3 hoãn. |
| 123 | BE-37 | agent-be | Thiết lập Giao hàng (SETTINGS-DELIVERY-001) — API | Đang làm | delivery-workspace: thiết lập mode mặc định, nhập lại chỉ hàng tốt, quyền Admin. | Chưa chứng minh toàn bộ settings AC. |
| 124 | FE-14 | agent-fe | Vận đơn & giao hàng | Đang làm | delivery-workspace, delivery-financial-returns; giao vận phân công, xuất. | DEL 10/36, SHIP 5/38 đạt trong ma trận 152; lọc vùng/COD/nhân viên/cột/biểu đồ/export còn thiếu. |
| 125 | TEST-05 | agent-test | E2E xuyên module | Đang làm | system-flow.spec 1/1 baseline; số tồn 9, nợ NCC 150000, quỹ 25000; SYS-AC20 15/15 tại 152. | 093 đã đổi hoàn COD, 153 đổi seller/dashboard/forecast; chạy lại fixture trên đúng SHA cuối và đối soát số liệu. |
| 126 | BE-20 | agent-be | Dashboard API | Đang làm | dashboard baseline PR #33–34; dashboard-periods, invoice-pos, report basis; a949898 đổi revenue. | 153.2 chia tiền hàng COD có phí theo từng lần thu, ranking giao hàng, tồn quantity/value/reorder, N/A và RBAC; test AC-DASH toàn bộ. |
| 127 | BE-21 | agent-be | Khách đặt & dự kiến hết hàng | Đang làm | booking-demand; product-forecast.test.ts công thức, product-forecast-pos test nguồn POS. | 153.3 bán ròng 30 ngày đã kết thúc gồm giao/hoàn, cột/lọc/detail, p95 10k SKU <500ms và PRD-AC-51/52. |
| 128 | BE-22 | agent-be | Engine báo cáo dùng chung | Đã nghiệm thu | Báo cáo mẫu/Cuối ngày đã nghiệm thu qua engine, quyền/export an toàn. | Giữ Đã nghiệm thu. Chưa bật production, REPORT-002/004 thực hiện sau. |
| 129 | FE-15 | agent-fe | Trả hàng bán (RET-001) | Đang làm | sales-return-workspace E2E; delivery-financial-returns, print-snapshots. | Danh sách nâng cao, selection/export/note còn thiếu; RET-002 đổi hàng/trả nhanh hoãn. |
| 130 | FE-34 | agent-fe | Thiết lập Giao hàng (SETTINGS-DELIVERY-001) — UI | Đang làm | delivery settings UI, delivery-workspace; role gate. | Chưa có đối chiếu UI settings AC đầy đủ. |
| 131 | API-05 | agent-api | Hợp đồng: Báo cáo, Lịch sử thao tác, Mẫu in | Đang làm | OpenAPI, client cho report snapshot đọc/tạo/xuất/in; print endpoints. | REPORT-002/004, Lịch sử thao tác, Mẫu in hợp đồng hoàn chỉnh 154+; không gộp vào 153. |
| 132 | ARC-07 | agent-architect | Thiết kế tích hợp Store–Origin | Đang làm | docs/progress/arc-07-origin-draft.md chỉ là bản nháp. | PM-18 chưa duyệt, INT-02 chưa bật; ngoài đợt 153. |
| 133 | FE-18 | agent-fe | Dashboard dữ liệu thật | Đang làm | Dashboard live UI baseline 15 ca trước đó. | 153.2 kiểm dữ liệu ngoài POS, quyền Staff/PII, N/A và đủ KPI tồn; không dùng preview để nghiệm thu. |
| 134 | FE-19 | agent-fe | Report Viewer + Report Chart dùng chung | Đang làm | Báo cáo Cuối ngày/Report Viewer + export/PDF trước đó. | Top 10 và chế độ báo cáo tiếp theo 154+; vẫn Đang làm. |
| 135 | FE-37 | agent-fe | Thiết lập Mẫu in (SETTINGS-PRINT-001) — UI | Chưa bắt đầu | PDF snapshot và các nút tải/in đã có ở workspace. | Schedule ghi Chưa bắt đầu, UI thiết lập Mẫu in độc lập chưa có bằng chứng; đối chiếu BE-40, không tự đổi trạng thái. |
| 136 | SEC-04 | agent-security | Dữ liệu tài chính nhạy cảm | Đang làm | SYS-AC20: 401/403/expired, PDF source scope, Staff revoke; 15/15 tại 152. | Thêm đường dẫn 153 vào route guard, kiểm leak giá vốn/giá trị tồn, dữ liệu tài chính và aggregate. |
| 137 | PM-17 | pm | Nghiệm thu chặng 4 | Đang làm | Bảng kết luận từng mã; 152 ma trận 73 đạt/298 chưa đạt/13 hoãn (384 dòng). | PM-17 do chủ dự án nghiệm thu, không tự đóng; owner duyệt phạm vi, gap còn lại và trạng thái cuối sau REV-03. |
| 138 | REV-03 | agent-review | Review chặng 4 | Đang làm | Review từng cụm trước đó; chưa có bằng chứng review cuối 153. | Agent-review/root kiểm diff cuối, migrations, source scope, tests/CI, ghi Đạt/Cần sửa; không xác nhận Không còn Blocker nếu chưa review. |

## 13 mã còn Chờ nghiệm thu từ kế hoạch 152–153

Để chủ dự án quyết định, giữ nguyên toàn bộ 13 mã; không mặc định nghiệm thu khi test xanh. Các mã đã xuất hiện ở bảng giai đoạn 4 vẫn được liệt kê ở đây để đối chiếu, không cộng hai lần.

| Dòng | Mã | Người phụ trách | Tiêu chí nghiệm thu trong Schedule | Trạng thái hiện tại |
|---:|---|---|---|---|
| 60 | DB-07 | agent-db | Constraint cấm hủy phiếu đã cân bằng. | Chờ nghiệm thu |
| 65 | DB-08 | agent-db | Migrate phiếu nhập cũ không đổi số liệu. | Chờ nghiệm thu |
| 97 | DB-09 | agent-db | Không có cột Kênh bán (SFB-08). | Chờ nghiệm thu |
| 91 | DB-10 | agent-db | Constraint tổng phân bổ ≤ giá trị nguồn. | Chờ nghiệm thu |
| 106 | DB-11 | agent-db | Unique theo event id chống ghi trùng. | Chờ nghiệm thu |
| 66 | DB-12 | agent-db | Migration và rollback đã thử. | Chờ nghiệm thu |
| 61 | BE-05 | agent-be | PRD-AC-04/31/32/41 đạt; OR trong nhóm, AND giữa nhóm trên cùng SKU. | Chờ nghiệm thu |
| 70 | BE-30 | agent-be | settings-final-review-ac-tc-v1.9 phần backend của trang đạt; mục Hoãn theo PM-16 không có endpoint ghi. | Chờ nghiệm thu |
| 92 | BE-33 | agent-be | settings-final-review-ac-tc-v1.9 phần backend của trang đạt; mục Hoãn theo PM-16 không có endpoint ghi. | Chờ nghiệm thu |
| 102 | BE-34 | agent-be | settings-final-review-ac-tc-v1.9 phần backend của trang đạt; mục Hoãn theo PM-16 không có endpoint ghi. | Chờ nghiệm thu |
| 115 | BE-40 | agent-be | settings-final-review-ac-tc-v1.9 phần backend của trang đạt; mục Hoãn theo PM-16 không có endpoint ghi. | Chờ nghiệm thu |
| 78 | API-03 | agent-api | Spec + client sinh; typecheck caller đạt. | Chờ nghiệm thu |
| 89 | SEC-03 | agent-security | Ca kiểm thử độc hại bị chặn. | Chờ nghiệm thu |

## Các mã giao nhau giai đoạn 3–4 cần giữ khi bàn giao

| Dòng | Mã | Hiện trạng | Hành động |
|---:|---|---|---|
| 50 | FE-02 | Đang làm | 153.3 bổ sung cột/lọc dự kiến hết hàng; cần p95 và AC-51/52. |
| 87 | FE-10 | Đang làm | 153.3 bổ sung chi tiết dự báo; website/Origin còn ngoài phạm vi. |
| 96 | PM-15 | Đang làm | PM-15 người dùng nghiệm thu giai đoạn 3; matrix còn gap, không tự đóng. |
| 97 | DB-09 | Chờ nghiệm thu | Người bán theo 153.1; giữ Chờ nghiệm thu DB-09. |
| 98 | REV-02 | Đã nghiệm thu | Giữ Đã nghiệm thu theo Schedule, không sửa kết quả cũ. |

## Cổng quyết định trước kết luận REV-03 và PM-17

1. 153.1 BE-19/FE-17/API-04: AC-EMP-31/34/37, người bán ID + tên snapshot trên phiếu đặt/hóa đơn/trả, Staff chọn lúc tạo, Admin sửa sau có audit, hồ sơ cũ chưa ghi nhận, lọc ID và lịch sử. Test cụ thể, codegen/typecheck final.
2. 153.2 BE-20/FE-18: đối chiếu Dashboard và Sổ quỹ/chứng từ cùng fixture, tiền hàng COD có phí, xếp hạng gồm delivery, KPI tồn, N/A và quyền Staff; liệt kê từng AC-DASH theo kết quả thật.
3. 153.3 BE-21/FE-02/FE-10: bán ròng 30 ngày đã kết thúc, gồm POS/delivery/returns/chuyển hoàn; cột/lọc/detail, benchmark p95 dưới 500ms trên 10.000 SKU, AC-51/52.
4. REV-03: review đúng final SHA và CI, xem migration, idempotency/rollback, permissions/cost/aggregate/PII, API/client, browser E2E đủ định danh; ghi Đạt hoặc Cần sửa và từng blocker. Không merge trước kết luận review Đạt.
5. PM-17: chủ dự án nhận bản bàn giao, quyết định chấp nhận/hoãn/xử lý từng gap lớn và 13 mã Chờ nghiệm thu. Không tuyên bố cả giai đoạn đạt hoặc thay đổi Schedule thay chủ dự án.

**Ngoài phạm vi đợt này:** DATA-01 (dữ liệu và số dư đầu kỳ thật), DATA-02 theo Schedule, Origin/website, máy in thật, production, RET-002 đổi hàng/trả nhanh. Báo cáo sau 153 theo plan-chang-154-162.md.

**Lưu ý mapping:** Schedule là nguồn chính cho mã việc: BE-14/FE-12 = Đặt hàng; BE-35/FE-32 = Thiết lập Khách; BE-15/FE-13 = Hóa đơn/POS; BE-16/FE-14 = Vận đơn/Giao hàng; BE-37/FE-34 = Thiết lập Giao hàng. Không dùng nhầm nhóm tiêu đề của matrix 152 làm mã việc Schedule.

**Bằng chứng nguồn:** docs/progress/stage-152-close-evidence.md, stage-152-1-ci-e2e.md, stage-152-sales-acceptance-matrix.md, stage-150-acceptance-matrix.md, stage-149-ret-ac-matrix.md; ADR 0021 quyết định 152–153; ghi chú từng dòng Schedule. Kết quả trước 153 phải được bổ sung bằng kết quả final SHA/CI trong review cuối; bản này mở để cập nhật sau khi các agent xong.

## Kết quả hợp nhất local trước mở PR (23/12/2026)

Theo quyết định mới của chủ dự án, nhánh 153 kế thừa `a949898` (#67 chưa merge), không thay đổi nhánh 152 hay main. CI #67 chính commit `a949898` đã thành công lúc 12:02 VN. Thêm 095 dự báo và 096 người bán; 093 của chủ dự án giữ nguyên, 094 không cần. Không ghi dữ liệu thật hoặc bật production.

| Việc | Kết quả kiểm local | Còn mở |
|---|---|---|
| 153.1 BE-19/FE-17/API-04 | `seller-snapshots.test.ts` 3/3, `seller-workspace.spec.ts` 1/1 trong booking E2E; snapshot ID/tên, lịch sử, quyền, audit và race với phiếu trả đã kiểm. | AC-EMP-34 phần báo cáo tổng hợp người bán và lọc nhiều người bán chưa đủ; chuyển phạm vi báo cáo sau. Optimistic check theo ID hiện tại không phát hiện ABA, UI tải lại khi 409. |
| 153.2 BE-20/FE-18 | DEC-153-002 tại ADR 0021; cùng công thức Tổng quan/Cuối ngày, 100k+20k thu 60k hai lần = 50k+50k; test chia lẻ, cọc, hoàn và nợ hãng. 58 AC có kết luận: 45 Đạt local, 12 Chưa đạt, 1 Hoãn. | AC-DASH-043 xếp hạng tiền hàng nhiều SKU có cấn nợ cấp hóa đơn thiếu phân bổ cấp dòng: trả N/A; không bịa số. Các tooltip/ca thiếu chứng minh ghi tại matrix. |
| 153.3 BE-21/FE-02/FE-10 | `product-forecast-http.test.ts` 3/3, UI `product-forecast.spec.ts`; PRD-AC-51/52 các ca công thức và dữ liệu nguồn được kiểm. Benchmark 10.000 SKU 20 request/path (app.inject) p95 49,50 ms danh sách; 42,72 ms lọc ngày. | Coverage được xác minh rõ ràng mới tính; thực tế chưa nhập DATA-01, lịch sử chưa đủ hiển thị N/A. Không suy từ benchmark synthetic thành thông lượng production. |
| 153.4 REV-03/PM-17 | Bảng 40 dòng và 13 mã chờ nghiệm thu ở trên. Review nội bộ đã phát hiện và sửa race/quyền người bán, proof thu COD và phân bổ khi thiếu nguồn, thiếu event/return link dự báo, vòng module booking–sales. | Review chính thức trên PR và CI chuẩn còn chờ; không đổi Schedule hoặc tự nghiệm thu owner. |

**Cổng hợp nhất:** OpenAPI/client sinh lại khớp, typecheck 3 workspace, lint, build đạt (cảnh báo Vite bundle >500 kB). Unit **99/99** (27 file). Integration **60/60** (7 file: seller-snapshots, product-forecast-http, delivery-workspace, report-basis, invoice-pos, carrier-shortfall-migration, print-snapshots). Chromium UI mock **22/22** (dashboard, product-forecast, product-list-columns). E2E live booking/POS/cashbook/seller **6/6**, TEST-05 **1/1**, không skip; system fixture SQL tồn 9, nợ NCC 150.000, quỹ 25.000, COD trả/hoàn 27.000 VND. Chưa chạy hết 50 E2E trên local (CI có cổng phủ định danh toàn bộ). Mọi DB kiểm thử này được tạo mới localhost và dọn đúng tên sau khi chạy.

**Bàn giao:** PR riêng kế thừa 152 để diff review chỉ gồm 153. Không merge #67 hoặc PR 153; sau khi 152 được chủ dự án review/merge, review lại cơ sở PR 153 và CI. PM-17 chủ dự án quyết định nghiệm thu dựa trên bằng chứng và các mục còn mở.
