# Final Review — Sổ quỹ v1.0 giới hạn

**04/12/2026 · SCR-CASH-001 / MOD-CASHBOOK**

| Hạng mục | Kết quả |
|---|---|
| Quyết định | 115/115 confirmed |
| Phương án | 8/8 confirmed |
| Ảnh đã phân tích | 16 |
| Yêu cầu ảnh thiếu | 13 Pending |
| Feature | 12 |
| Business Rules | 17 |
| AC/TC | 56/56 thiết kế, NOT RUN |
| Trạng thái | Functional Baseline v1.0 giới hạn |

Giữ Tiền mặt, Ngân hàng nhiều account, Tổng quỹ; không ví, không API ngân hàng, không khóa sổ tháng. KPI theo quỹ/kỳ, không thay đổi khi lọc list. Transfer hai vế, không làm đổi tổng quỹ. Phiếu số tiền bất biến; hủy ghi nhận sai có lý do/gate; hoàn tiền thực tế ghi phiếu đối ứng. Khoản cọc không thu hai lần, COD chỉ thực nhận, không đếm ship thu hộ thành doanh thu. Công nợ có cap, FIFO/manual; điều chỉnh không tiền không sinh phiếu. Không có thay đổi kho trực tiếp từ Sổ quỹ.

Các nguyên tắc này nối hợp đồng tài chính đã chờ, không thay thế toàn bộ thiết kế kế toán, refund/hàng đổi, COD custody, cutoff/backdate/reversal, API hay nghiệm thu. RET-002 giữ Draft v0.2. Ví điện tử mới EXCLUDED; lịch sử không tự chuyển thành bank/cash. Không đụng nhóm NCC hoặc phục hồi nhóm khách; không phục hồi hai tab Hóa đơn đã loại. Ma trận quyền vẫn sơ bộ. Các điểm UI/technical thêm để diễn giải đều được đánh dấu đề xuất, không phải quan sát từ KiotViet.

## Truy cập

[Đặc tả](../../02-screen-specs/so-quy/SCR-CASH-001.md) · [Quyết định](../decisions/cashbook-decisions-v1.0.md) · [Tích hợp](../integrations/cashbook-integration-register.md) · [AC/TC](../../06-testing/so-quy/cashbook-ac-tc.md) · [Ảnh và Pending](../../01-reference-analysis/so-quy/reference-notes.md).

Bước tiếp theo: Báo cáo, sau đó Bán hàng/Thiết lập. Không sửa code hoặc thư mục máy người dùng, chưa chạy test thực tế, chưa production-ready.
