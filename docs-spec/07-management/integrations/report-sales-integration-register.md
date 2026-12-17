# Integration Register — Báo cáo bán hàng

Không thay đổi hợp đồng nguồn. [Daily dependencies](report-daily-integration-register.md) tiếp tục có hiệu lực. Báo cáo bán hàng không phải Báo cáo tài chính.

| Nguồn | Hợp đồng |
|---|---|
| [BR-REV](../../04-business-rules/revenue-rules.md) | Canonical tiền hàng thực thu đủ điều kiện, cọc phân bổ, COD thực nhận, ship thu hộ loại, hoàn tiền thực tế |
| [BR-REPORT](../../04-business-rules/report-daily-rules.md) | Cơ sở ngày rõ, shared viewer/snapshot; không nhân payment |
| [Hóa đơn](../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md) | Seller, giá, giảm lịch sử, sự kiện bán, payment |
| [BR-BOOK](../../04-business-rules/booking-rules.md) | Cọc và phân bổ không thu trùng |
| [BR-SRET](../../04-business-rules/sales-return-rules.md) | Trả, cấn nợ, refund; RET-002 Draft không tự mở |
| [BR-DEL](../../04-business-rules/delivery-rules.md) | Xuất khi Đã lấy hàng, không xuất lại khi giao thành công; hoàn nhận hợp lệ; COD độc lập |
| [Kho](../../04-business-rules/inventory-rules.md) | Cost lịch sử, hoàn nhập, đơn vị; giá vốn không phải tiền chi |
| [Sổ quỹ](../../04-business-rules/cashbook-rules.md) | Actual cash, không đồng nhất thu chi với doanh thu hoặc giá vốn |
| [Nhân viên](../../04-business-rules/employee-rules.md) | ID, seller khác creator/collector/receiver, inactive history, quyền |
| [Khách hàng](../../04-business-rules/customer-rules.md) | Khách lẻ/hồ sơ; không nhóm khách và chiết khấu thanh toán |
| [Thiết lập giá](../../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) | Filter Bảng giá Pending; snapshot giá ưu đãi không mặc nhiên là giảm giá |

| ID | Điều kiện đóng / Gate |
|---|---|
| DEP-RSALES-001 | Bảng giá: dropdown, mapping price list theo chứng từ lịch sử, scope, null; chưa bật |
| DEP-RSALES-002 | Basis sự kiện sale/payment, cutoff, time grouping threshold, date label, cancellation as-of; BR-REV/DEP-REPORT-001,003; không đoán |
| DEP-RSALES-003 | Lợi nhuận: mốc giao dịch matched cost khác ngày xuất, âm/thiếu cost, hoàn nhập hàng hỏng, chuyển hoàn, đồng bộ inventory; không gán 0 |
| DEP-RSALES-004 | Giảm giá snapshot, phân bổ, rounding và quy tắc hợp lệ; không cộng trùng |
| DEP-RSALES-005 | Trả hàng/hàng đổi/refund, phí, cấn nợ, trả không hóa đơn, COD custody/fee, quantity mapping, cancellation; RET-002 Draft giữ nguyên |
| DEP-RSALES-006 | Staff attribution khi thiếu seller gốc, đếm invoice theo basis, scope và lịch sử đổi người bán; không gán tùy tiện |
| DEP-RSALES-007 | Xuất tất cả, mẫu PDF/Excel, drill-down thật, quyền chi tiết, audit, snapshot/version, API, hiệu năng, accessibility |
| DEP-RSALES-008 | 13 ảnh thiếu và bốn mối quan tâm chưa quan sát UI; Technical Design và kiểm thử thật |

Không đóng DEP-REPORT-001–007 hoặc gate CASH/DEL/RET do baseline này. DEP-REPORT-008 cập nhật tiến độ: 5 màn hình còn chờ, không phải đóng toàn bộ. [Reference](../../01-reference-analysis/bao-cao/ban-hang/reference-notes.md).
