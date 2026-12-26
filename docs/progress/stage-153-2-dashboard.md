# 153.2 — Tổng quan (fixture)

**Nghiệm thu local, chưa production.** Công thức tách tiền hàng/phí giao là convention phân bổ (không khẳng định thu thực tế theo hai khoản riêng): chủ dự án đã chốt DEC-153-002. Dùng proportional tích lũy: tiền hàng ở mỗi lần thu = làm tròn half-up theo tỷ lệ nghĩa vụ tiền hàng còn lại / tổng còn lại; số tiền còn lại là phí giao; cấn nợ hàng trước lần thu giảm nghĩa vụ hàng, không phải thu/chi. Lần thanh toán đủ khép phần còn lại. Shipping-first cũng có helper để đánh giá: hàng100k + phí20k, nhận60k → proportional50k hàng, shipping-first40k hàng. Không dùng phí hãng để suy phí khách. Nợ hãng 092/093 không làm sinh doanh thu khi chỉ ghi nợ; PT thực nhận mới được đưa vào, hoàn tiền hàng thực chi giảm đúng một lần, kể cả nguồn hãng còn nợ. Không sửa chứng từ gốc.

Tiền hàng ghi nhận phân bổ theo net line snapshot (trừ giảm giá) bằng hiệu hai mốc tích lũy làm tròn, tổng từng event khớp nguồn. Hoàn từ dòng hàng trả phân bổ theo net dòng trả. Báo cáo xếp hạng số lượng sử dụng đơn vị cơ sở; giao căn cứ bàn giao thực tế và trừ thực nhận hàng trả/chuyển hoàn, không tính đơn chưa xuất. Kho tính số lượng có dấu, ngừng bán còn tồn tính nếu quyền cho phép; cảnh báo nhập chỉ SKU đang bán. Giá trị tồn từ avg_cost của Inventory, thiếu cost cho tồn khác 0 → N/A; Staff không hiện giá trị.

| AC-DASH | Kết luận | Bằng chứng local (không phải owner acceptance) |
|---|---|---|
| AC-DASH-001 | Đạt local | UI có bốn nhóm kết quả, Chromium 16/16 (kể cả responsive/retry). |
| AC-DASH-002 | Đạt local | HTTP invoice-pos xác nhận distinct hóa đơn thu cùng ngày, không đếm nợ chưa thu. |
| AC-DASH-003 | Đạt local | HTTP tổng 3 nhóm day/hour/weekday cùng net; Chromium đổi biểu đồ mẫu. |
| AC-DASH-004 | Đạt local | 170.6 — PG stage170-dashboard.test.ts “170.6 AC-DASH-004/011/026 actual default day-to-date chart and customer periods include walk-in once”; UI stage170-dashboard.spec.ts mặc định và kỳ độc lập. |
| AC-DASH-005 | Đạt local | Live PeriodSelect dùng danh mục 5 kỳ, HTTP period unit 2 test. |
| AC-DASH-006 | Đạt local | Chromium đổi kỳ và giữ filter khi retry; HTTP cả 3 nhóm. |
| AC-DASH-007 | Đạt local | 170.6 — UI stage170-dashboard.spec.ts “AC-DASH-004/007/010/011/012/034 chart and ranking detail opens by hover, keyboard and touch”, 390/768/1440. |
| AC-DASH-008 | Đạt local | SQL LIMIT 10; UI mẫu mở 10; cross-source HTTP 2 SKU. |
| AC-DASH-009 | Đạt local | HTTP sku-revenue và sku-quantity; UI mẫu đổi tiêu chí. |
| AC-DASH-010 | Đạt local | 170.6 — Cùng UI 170.6: tooltip tên SKU dài và giá trị đầy đủ, hover/tap/keyboard. |
| AC-DASH-011 | Đạt local | 170.6 — PG stage170-dashboard.test.ts “170.6 AC-DASH-026/044 delivered customer return changes value and net quantity exactly once” và khách lẻ/period; UI kỳ khách độc lập. |
| AC-DASH-012 | Đạt local | 170.6 — Cùng UI 170.6: tên khách dài, giá trị mua đầy đủ, mở tooltip bằng hover/tap/keyboard. |
| AC-DASH-013 | Đạt local | Chromium empty state 2 bảng xếp hạng. |
| AC-DASH-014 | Đạt local | Chromium kiểm đúng 18 bản ghi. |
| AC-DASH-015 | Đạt local | Chromium desktop thấy đủ 14 bản ghi. |
| AC-DASH-016 | Đạt local | Chromium focus/scroll đến bản ghi cuối. |
| AC-DASH-017 | Đạt local | HTTP activity có định danh nhân viên liên kết; UI tên/hành động đã hiển thị. |
| AC-DASH-018 | Đạt local | Chromium panel tồn kho và giá vốn theo quyền. |
| AC-DASH-019 | Đạt local | HTTP so số lượng và giá trị trực tiếp stock_balances. |
| AC-DASH-020 | Đạt local | HTTP 401/403, Staff product.view không thấy giá vốn; Admin thấy. |
| AC-DASH-021 | Đạt local | Chromium lỗi sales không làm mất chart/rank; lỗi kho độc lập. |
| AC-DASH-022 | Đạt local | Chromium responsive layout; kho nằm sau sales trong code. |
| AC-DASH-023 | Đạt local | KPI số lượng, SKU còn/thấp/hết/âm, giá trị Admin; UI list cảnh báo. |
| AC-DASH-024 | Đạt local | HTTP ngưỡng tồn riêng từ p.min_stock; test cũ low-stock với threshold riêng. |
| AC-DASH-025 | Đạt local | HTTP ranking 2 SKU khác nhau, mỗi SKU 15k rồi 30k. |
| AC-DASH-026 | Đạt local | 170.6 — PG stage170-dashboard.test.ts “170.6 AC-DASH-004/011/026 actual default day-to-date chart and customer periods include walk-in once” và “counter return reduces walk-in purchases and net sold quantity while refund remains separate”. |
| AC-DASH-027 | Đạt local | HTTP cùng fixture day/hour/weekday bằng salesSummary net. |
| AC-DASH-028 | Đạt local | HTTP actual COD, prepay, deposit, POS thu nợ và hoàn; không cộng khi chỉ ghi nợ. |
| AC-DASH-029 | Đạt local | Logic cả ngày hôm qua được giữ; test invoice-pos biên giờ VN. |
| AC-DASH-030 | Đạt local | Chromium cập nhật thời gian hoạt động và giữ danh sách với đồng hồ giả lập. |
| AC-DASH-031 | Đạt local | Nguồn POS theo code, delivery theo shipment ID. Quyền Admin của endpoint; HTTP shipment ID chính xác, Chromium href trực tiếp đã xác nhận. |
| AC-DASH-032 | Hoãn | Ngoài phạm vi QR ting ting. |
| AC-DASH-033 | Đạt local | Chromium viewport desktop/tablet/mobile. |
| AC-DASH-034 | Đạt local | 170.6 — UI Chromium stage170-dashboard.spec.ts tap mô phỏng thiết bị cảm ứng, 390/768/1440; chưa UAT thiết bị vật lý. |
| AC-DASH-035 | Đạt local | 170.6 — PG stage170-dashboard.test.ts “170.6 AC-DASH-035/044/046 and FR-AC-DEL-04: carrier out 3, good return 2 once, gap 1; inventory/report share ledger”: tồn = stock ledger, qty bán = Daily Goods, không tạo báo cáo mới. |
| AC-DASH-036 | Đạt local | HTTP 100k+20k, 60k hai lần -> 50k + 50k; ba khoản lệch 37.001 -> 30k chính xác. |
| AC-DASH-037 | Đạt local | HTTP trước COD không có doanh thu; 092 ghi thiếu không sinh PT. |
| AC-DASH-038 | Đạt local | HTTP cọc 5k chưa phân bổ không sinh revenue; khi phân bổ+prepay 9k/36k -> 7.500. |
| AC-DASH-039 | Đạt local | HTTP report-basis thu nợ, đảo thu một lần; đối chiếu ledger và quỹ. |
| AC-DASH-040 | Đạt local | HTTP hoàn 30k hàng đủ phí giao; carrier refund 093 cả khi hãng chưa nộp; replay không trùng. RET-002 vẫn Hoãn. |
| AC-DASH-041 | Đạt local | 170.6 — PG stage170-dashboard.test.ts “170.6 AC-DASH-041 clamped comparison reads real sales through exact Vietnam cutoff”: 31/03 so hết 28/02 = 100%, cùng ngày 07/03 = 200%; unit dashboard-periods.test.ts biên ngày/nhuận. |
| AC-DASH-042 | Đạt local | DEC-153-002, HTTP COD gross và fee PC; phần thu 300k/330k -> 272.727 tiền hàng, báo cáo ghi 27.273 còn phải thu. |
| AC-DASH-043 | Hoãn | DEC-170-001: nguồn cấn nợ cấp hóa đơn chưa có phân bổ cấp SKU; giữ N/A, không đoán số. |
| AC-DASH-044 | Đạt local | 170.6 — PG stage170-dashboard.test.ts: delivered return, counter return, carrier out3/return2 usable/1 hỏng; bán thuần đúng, retry một lần, đối chiếu Daily Goods. |
| AC-DASH-045 | Đạt local | HTTP min_stock mặc định 5. |
| AC-DASH-046 | Đạt local | 170.6 — PG stage170-dashboard.test.ts nguồn tồn âm -3, đếm và lọc cảnh báo nhất quán với ledger. |
| AC-DASH-047 | Đạt local | HTTP giá tồn chính xác 6 số thập phân từ avg_cost, Admin; thiếu cost khác 0 -> N/A. |
| AC-DASH-048 | Đạt local | HTTP hàng ngừng kinh doanh còn 2 tồn vẫn tính Admin; Staff scope không gồm tới khi cấp quyền. |
| AC-DASH-049 | Đạt local | HTTP hàng ngừng kinh doanh tồn 2 không làm tăng lowStock. |
| AC-DASH-050 | Đạt local | Chromium 7 SKU nhưng tối đa 5 dòng. |
| AC-DASH-051 | Đạt local | Chromium View all và filter cảnh báo. |
| AC-DASH-052 | Đạt local | Drilldown scope gồm inactive khi có quyền, low-stock active-only. Chromium rerun xác nhận Admin link all và Staff active, cảnh báo sắp hết filter low-stock. |
| AC-DASH-053 | Đạt local | HTTP actor user liên kết employees.id, UI href chính xác; user chưa liên kết hiển thị chữ, không giả hồ sơ. |
| AC-DASH-054 | Đạt local | Chromium Vừa xong, 2 phút trước qua refresh. |
| AC-DASH-055 | Đạt local | HTTP role Admin sales, product.view kho; Staff không giá vốn, 401/403; Chromium quyền độc lập. |
| AC-DASH-056 | Đạt local | Chromium auto-refresh cảnh báo và thời gian; sales/rank/chart refetch 60s. |
| AC-DASH-057 | Đạt local | Chromium giữ kỳ chart khi sales retry; các panel có state riêng. |
| AC-DASH-058 | Đạt local | HTTP giả mất PT trong transaction rollback: summary/chart 409 N/A, rank available=false; UI retry riêng với giá trị 0. |

**Tổng kết:** 56 Đạt local, 0 Chưa đạt, 2 Hoãn (QR ting ting; AC-DASH-043 DEC-170-001). Đạt local chỉ trong fixture và ca kiểm chứng đã nêu, không phải nghiệm thu của chủ dự án. Chưa đạt gồm thiếu bằng chứng đủ điều kiện hoặc thiếu nguồn; không tự suy thành lỗi toàn bộ màn hình.

**Tên bộ kiểm:** HTTP = `tests/integration/delivery-workspace.test.ts`, `report-basis.test.ts`, `invoice-pos.test.ts`; Chromium = `tests/ui/dashboard.spec.ts`; unit = `tests/unit/dashboard-shipping-allocation.test.ts`, `dashboard-periods.test.ts`.

## Nhật ký kiểm chứng

- 46/46 integration (delivery-workspace, report-basis, invoice-pos) trên DB fixture tạo mới và dọn sạch; 2/2 targeted sau thêm tồn inactive (19 case lọc có chủ đích); follow-up 2/2 (23 case lọc có chủ đích) xác nhận cấn nợ nhiều SKU và định danh vận đơn.
- 16/16 Chromium dashboard.spec.ts trước scope drilldown cuối; targeted rerun 3/3 với kho theo quyền, drilldown và href hồ sơ/vận đơn. Frontend với API fixture/mocks; đây không phải E2E production.
- 3/3 unit shipping-allocation + dashboard-periods; typecheck 3 packages, lint file phạm vi.
- Khi chứng từ COD nguồn khuyết PT, không hiển thị số 0/thu một phần sai: API sales/chart trả 409 DASHBOARD_UNVERIFIED, UI N/A; xếp hạng tiền available=false; Daily kiểm tổng gross đúng nguồn, thu/còn thu N/A. Không sửa sổ quỹ và nghiệp vụ tạo chứng từ.
- Chưa nghiệm thu owner; không bật production, không dữ liệu thật, không coi RET-002 hoàn tất.
