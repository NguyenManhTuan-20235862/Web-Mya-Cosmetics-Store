# Đặc tả Mya Cosmetics Store

Tra [quyết định kiến trúc và nghiệp vụ (ADR)](../docs/adr/) trước khi dùng đặc tả. Nếu màn hình còn ghi **Pending**, xem [đối chiếu với ADR](08-system-review/System_Pending_Resolution_v1.0.md). Khi tài liệu mâu thuẫn, ADR được ưu tiên.

**Danh sách hàng hóa** · [Đặc tả](02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) · [Tính năng](03-feature-specs/hang-hoa/danh-sach-hang-hoa/product-features.md) · [Quy tắc](04-business-rules/product-rules.md) · [Ca kiểm](06-testing/hang-hoa/danh-sach-hang-hoa/product-ac-tc.md) · [Tiến độ HH01–HH44](../docs/progress/product-list-checklist.md)

## Tra cứu theo công việc

| Thư mục | Tài liệu nên mở trước |
|---|---|
| [00 · Tổng quan](00-overview/) | [Phân hệ](00-overview/module-inventory.md) · [Màn hình](00-overview/screen-inventory.md) · [Tính năng](00-overview/feature-inventory.md) |
| [01 · Nguồn tham khảo](01-reference-analysis/) | Đối chiếu ảnh, ghi chú khảo sát và [nguồn Thiết lập](01-reference-analysis/thiet-lap/) |
| [02 · Đặc tả màn hình](02-screen-specs/) | Chọn màn trong bảng bên dưới |
| [03 · Đặc tả tính năng](03-feature-specs/) | Tra theo phân hệ và mã tính năng FT |
| [04 · Quy tắc nghiệp vụ](04-business-rules/) | Tra điều kiện xử lý và mã quy tắc BR |
| [05 · Luồng thao tác](05-user-flows/) | Theo dõi các bước người dùng thực hiện |
| [06 · Kiểm thử](06-testing/) | [Nghiệm thu hệ thống](06-testing/system-acceptance-v1.0.md) · [Kiểm thử Thiết lập](06-testing/settings-final-review-ac-tc-v1.9.md) |
| [07 · Quản lý](07-management/README.md) | [Nhật ký quyết định](07-management/decision-log.md) · [Phụ thuộc](07-management/dependency-register.md) · [Ma trận quyền](07-management/employee-permission-catalog-v0.2.md) |
| [08 · Rà soát hệ thống](08-system-review/README.md) | [Phạm vi chức năng](08-system-review/System_Functional_Baseline_v1.0.md) · [Quy ước liên phân hệ](08-system-review/System_Cross_Module_Contracts_v1.1.md) |
| [09 · Lưu trữ](09-archive/README.md) | [Mục lục chi tiết trước khi sắp xếp](09-archive/spec-index-before-cleanup-04.md) · [Các phiên bản trước](09-archive/previous-versions/) |

## 44 màn hình theo phạm vi phát hành

[ADR 0006](../docs/adr/0006-go-live-scope.md) chia phạm vi thành 32 màn ghi thật, 5 màn tối thiểu và 7 màn hoãn. Để xác nhận phần đã triển khai, xem [tiến độ và kết quả kiểm tra](../docs/progress/).

| Phân hệ | Ghi thật | Tối thiểu | Hoãn |
|---|---|---|---|
| Tổng quan | [Dashboard](02-screen-specs/dashboard/SCR-DASHBOARD-001.md) | — | — |
| Hàng hóa | [Danh sách hàng hóa](02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) · [Thiết lập giá](02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) · [Kiểm kho](02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md) · [Lập phiếu kiểm](02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md) | — | — |
| Mua hàng | [Nhà cung cấp](02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md) · [Tạo và sửa nhà cung cấp](02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md) · [Phiếu nhập](02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md) · [Lập phiếu nhập](02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md) · [Trả hàng nhập](02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md) · [Lập phiếu trả nhập](02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md) | — | — |
| Đơn hàng | [Phiếu đặt](02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md) · [Tạo phiếu đặt](02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md) · [Xử lý đơn](02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md) · [Hóa đơn](02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md) · [Tạo hóa đơn](02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) · [Vận đơn](02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md) · [Giao hàng](02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-001.md) · [Chi tiết giao hàng](02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-002.md) · [Trả hàng bán](02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) | — | [Tạo phiếu trả theo hóa đơn](02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md) |
| Khách hàng | [Khách hàng](02-screen-specs/khach-hang/SCR-CUS-001.md) | — | — |
| Nhân viên | [Quản lý nhân viên](02-screen-specs/nhan-vien/SCR-EMP-001.md) | — | — |
| Sổ quỹ | [Sổ quỹ](02-screen-specs/so-quy/SCR-CASH-001.md) | — | — |
| Báo cáo | — | [Cuối ngày](02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md) · [Bán hàng](02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md) · [Hàng hóa](02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md) | [Đặt hàng](02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) · [Khách hàng](02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.md) · [Nhà cung cấp](02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.md) · [Nhân viên](02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md) |
| Thiết lập | [Hàng hóa](02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) · [Người dùng](02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) · [Cửa hàng](02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) · [Tiền tệ](02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) · [Đơn hàng](02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) · [Giao hàng](02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) · [Khách hàng](02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) · [Mua hàng](02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) · [Sổ quỹ](02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | [Lịch sử thao tác](02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) · [Mẫu in](02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) | [Bảo mật](02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) · [Khóa sổ](02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |

## Đối chiếu tài liệu Thiết lập

Bản v1.8 có [955 quyết định](07-management/traceability/settings-decision-trace-v1.8.md) và [sổ kiểm kê Pending](07-management/pending-settings-register-v1.8.md). Bản v1.9 bổ sung [báo cáo rà soát](08-system-review/Mya_Final_Review_v1.9.md), [đề xuất phân loại Pending](07-management/pending-settings-review-v1.9.md) và [ma trận yêu cầu, quy tắc và ca kiểm thử](07-management/traceability/settings-requirement-br-ac-tc-v1.9.tsv).
