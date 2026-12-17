# Rà soát Hóa đơn chính — 02/12/2026

60 quyết định xác nhận, 16 ảnh, 9 feature, 26 cặp AC/TC thiết kế; baseline chức năng giới hạn. Không chốt toàn module, không production-ready.

## Nhắc lại

| ID | Nội dung nhắc lại |
|---|---|
| REM-ORD-001 | Đặt hàng: BOOK-001 đã phân tích; BOOK-002/003 chờ ảnh, quay lại trước Final Review Đơn hàng. |
| REM-ORD-002 | Đóng — Lịch sử thanh toán ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
| REM-ORD-003 | Đóng — Lịch sử chiết khấu ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
| REM-ORD-004 | + Tạo mới: đã phân tích cả ba mode; checkout UI và posting chi tiết Pending. |
| REM-ORD-005 | Menu ba chấm toolbar chưa có ảnh. |
| REM-ORD-006 | Khối giao hàng mở rộng chưa có ảnh. |

## Rà soát liên module

Đối chiếu BR-REV (tiền thực thu khác giá trị hóa đơn), FT-COMMON-001/002/003 (ngày bán, cột, xuất), BR-PRICE (snapshot). Không tự chốt hủy, giao hàng, thanh toán, phí, trả hàng, mã đặt hàng hoặc RBAC. Xuất XLSX/CSV là tái sử dụng đề xuất, chưa xác nhận mẫu/menu. Không sửa file screen baseline cũ.

[Đặc tả](../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md).
