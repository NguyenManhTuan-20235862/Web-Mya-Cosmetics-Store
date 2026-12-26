# Chặng 171 — Đối chiếu FR-AC Thiết lập khách hàng và giao hàng

Phạm vi theo plan 171.3, đọc đúng cột Then của [AC/TC nhóm](../../docs-spec/06-testing/settings-final-review-ac-tc-v1.9.md). Không ghi đạt chi tiết Screen Spec ngoài điều kiện kiểm; không tự nghiệm thu. Các kết quả chặng 170 được giữ và chỉ thay đổi nơi DEC-171-001 hoặc đối chiếu câu chữ nhóm đã đủ.

| Mã | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| FR-AC-CUS-01 | Đạt | Xem 170.7, không nhóm/loyalty/coupon khách, giảm giá và hồ sơ NCC độc lập. CUS-AC047 kiểm riêng ở 171.1. |
| FR-AC-CUS-02 | Đạt | customer-directory-http.test.ts: validation tên, điện thoại, địa giới, trường tùy chọn; test UI Customer settings. |
| FR-AC-CUS-03 | Hoãn | DEC-171-001 phần import khách từ file, kế hoạch 163.5 CUS-AC043/044. Giữ bằng chứng đã có ở 170.7: stage-165-quick-customer và actual legacy/guest sale không bắt sửa hồ sơ; chưa xác minh mọi popup/mode, không gọi toàn tiêu chí Đạt. |
| FR-AC-CUS-04 | Hoãn | Pending P01–P04 cảnh báo nợ, không chặn bán/tự đổi nợ. |
| FR-AC-CUS-05 | Đạt | customer-directory-http.test.ts: Staff 403/anonymous 401, audit actor/version/before/after, không ledger; UI rollback/retry. |
| FR-AC-DEL-01 | Đạt theo AC nhóm | Then: luôn bật, chỉ chủ shop, không cổng ngoài. tests/integration/stage170-dashboard.test.ts “170.7 FR-AC-DEL-01/03/05 settings are Admin-only, reject disabling delivery and conflict, audit exact before/after without writes to business ledgers”; tests/ui/stage170-dashboard.spec.ts “FR-AC-DEL-01/03/05 failed setting restores saved value, discard warns and no hidden integration options”. SCR câu 06 mô tả popup riêng; hiện inline, không phải điều kiện Then nhóm, không tuyên bố đã làm popup. |
| FR-AC-DEL-02 | Đạt theo AC nhóm | Then: chỉ giao dịch mới, tôn trọng lựa chọn chủ động; đặt hàng không trừ tồn. tests/ui/stage170-dashboard.spec.ts “FR-AC-DEL-02 POS default updates only new carts and respects a manual choice”; tests/e2e/booking-demand.spec.ts “a local draft becomes demand only when opened, then cancellation removes demand”, “the isolated cash confirmation reduces demand and on-hand exactly once”; 170.8 ca 03 mở phiếu thực chỉ bookings +1, tồn/quỹ 0. SCR câu 13 nói áp dụng mặc định khi tạo phiếu đặt; chưa có mode riêng trên phiếu đặt, không phải điều kiện Then nhóm, không ghi đã triển khai chi tiết này. |
| FR-AC-DEL-03 | Đạt | Hai ca FR-AC-DEL-01/03/05 trên; không cổng/OTP/HĐĐT, COD thủ công. |
| FR-AC-DEL-04 | Đạt | tests/integration/stage170-dashboard.test.ts “170.6 AC-DASH-035/044/046 and FR-AC-DEL-04: carrier out 3, good return 2 once, gap 1; inventory/report share ledger”. |
| FR-AC-DEL-05 | Đạt | Hai ca FR-AC-DEL-01/03/05 trên; rollback, audit, CAS, không business writes. |

Tổng AC nhóm: **8 Đạt / 0 Chưa đạt / 2 Hoãn**. FR-AC-CUS-03 hoãn phần import; giữ hạn chế kiểm popup/mode, không mở chức năng mới. Chi tiết SCR còn khác nội dung nhóm đã nêu cụ thể, không che bằng thống kê.
