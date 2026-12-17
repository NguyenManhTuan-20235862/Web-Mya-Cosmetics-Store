# Final Review — Hóa đơn v1.0 (03/12/2026)

**Kết luận:** Functional Baseline giới hạn cho mục Hóa đơn, không phải toàn module Đơn hàng. Chưa triển khai hoặc nghiệm thu production.

| Màn | Phiên bản | Ảnh | Quyết định | Feature | AC/TC thiết kế |
|---|---|---:|---:|---:|---:|
| SCR-ORD-INV-001 | v1.0.1 | 16 | 60 | 9 | 26 |
| SCR-ORD-INV-002 | v1.0 | 31 | 131 | 19 | 45 |
| Tổng | | 47 | 191 | 28 | 71 |

60 quyết định danh sách gồm quyết định được cập nhật bởi yêu cầu bỏ hai tab; 131 quyết định tạo hóa đơn gồm các quyết định hoãn. Không hiểu tỷ lệ xác nhận là tỷ lệ triển khai/test.

## Rà soát liên module

| Nguồn | Kết quả và giới hạn |
|---|---|
| Hóa đơn danh sách | 2 tab Thông tin/Lịch sử giao hàng; hai tab tài chính đã loại UI, dữ liệu nghiệp vụ còn. Trạng thái trực tiếp Hoàn thành/giao hàng Đang xử lý; không thay phép lọc. Hàng tổng không đồng nghĩa doanh thu. |
| Product/Inventory | SKU vật lý, quy đổi, lượng tổng; oversell cảnh báo, tồn âm vẫn giữ dấu; giá vốn và posting giao hàng chưa đủ hợp đồng. |
| Thiết lập giá | Bảng chung mặc định, bảng phụ có hiệu lực/phạm vi, preview đổi giá và snapshot. Không sửa giá lịch sử. |
| Dashboard BR-REV | Chỉ phần tiền hàng thực thu đủ điều kiện; COD chưa thu không doanh thu; phí thu hộ loại trừ; phân bổ ship/tiền hàng còn mở. |
| Customer / Sổ quỹ | Khách lẻ trả đủ ở Nhanh/Thường; nợ gắn khách cụ thể; tiền mặt/chuyển khoản; tài khoản ngân hàng và nguồn giao dịch thực, phiếu thu, hủy/hoàn tiền cần hợp đồng. |
| Vận đơn / Quản lý giao hàng | Giữ giao nội bộ; không tích hợp ĐTGH; mốc xuất kho, COD, chuyển hoàn và giao thất bại Pending. |
| Trả hàng | Phải liên kết hóa đơn gốc, giá/giảm giá snapshot; cap, hoàn tiền/hoàn tồn chờ module. Không áp dụng quy tắc trả hàng nhập sang trả hàng bán. |

## Kiểm tra ví dụ

1. Hàng 1.000.000, giảm 100.000, ship 30.000, cần trả 930.000; đã trả 500.000, còn 430.000. Không mặc định 500.000 là doanh thu hàng nếu chưa phân bổ phí.
2. Tồn 92, KH đặt 12, có thể bán 92 vì không giữ hàng theo BOOK-D43–45; nếu KH đặt chưa có nguồn chỉ đánh dấu nhu cầu chưa có dữ liệu. Khả dụng tính từ tồn đã biết. Tổng kho một kho không cộng hai lần.
3. Một SKU có hai dòng 2 và 3 đơn vị, một hộp hệ số 6: tổng cơ bản 11; tồn 10 cảnh báo. Draft không ghi tồn.

## Release gates và nhắc lại

- Đặt hàng (REM-ORD-001): BOOK-001 đã phân tích; tạo/xử lý chờ ảnh trước Final Review Đơn hàng. REM-ORD-002/003 đã đóng vì ngoài UI; không yêu cầu ảnh. REM-ORD-004 ba mode đã phân tích; checkout chi tiết chuyển dependency. REM-ORD-005/006 chưa đủ ảnh.
- Checkout popup, nhiều phương thức, tiền thừa, ngân hàng/QR, hủy/sửa, giao hàng, phân bổ thực thu phí, công nợ/COD, tồn âm, trả hàng, phân quyền và kiểm thử tích hợp còn mở. Không tự bật các luồng Pending.
- Bán tại shop và giao hàng dùng chung engine; sự kiện posting giao hàng chưa chốt. Atomicity/idempotency là yêu cầu chức năng, chưa kiểm chứng triển khai.
- Quyết định kỹ thuật như tie-break phân bổ, giới hạn số, chọn dòng tương đương, mô hình persistence và API không tự chốt; đề xuất bảo vệ dữ liệu ghi rõ trong spec.

[Danh sách](../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md) · [Tạo hóa đơn](../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) · [Dependency Register](../dependency-register.md) · [BR-REV](../../04-business-rules/revenue-rules.md) · [Inventory](../../04-business-rules/inventory-rules.md) · [Pricing](../../04-business-rules/pricing-rules.md).

## Bổ sung liên module Đặt hàng (03/12/2026)
BOOK-001/002/003 đã có baseline giới hạn; phiếu đặt không giữ hàng, tiền cọc phân bổ một lần khi hóa đơn đủ điều kiện. Nguồn [Final Review Đặt hàng](booking-final-review-v1.0.md). Các ghi chú chờ ảnh trước đây là lịch sử; chưa đóng giao hàng, Sổ quỹ, partial, hoàn cọc.
