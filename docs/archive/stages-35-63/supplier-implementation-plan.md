# Nhà cung cấp · Kế hoạch triển khai Mya Store

Trạng thái 17/12/2026: [Chặng 40](stage-40-verification.md), [Chặng 41](stage-41-verification.md) và [Chặng 42–43](stage-42-43-verification.md) đã triển khai trên bản local. Trả hàng nhập và công nợ còn phụ thuộc nghiệp vụ nguồn; chưa nghiệm thu hay phát hành.

## Nền tảng hiện có

- Lịch Store: BE-07 và FE-05 chưa bắt đầu. REPORT-006 hoãn sau go-live theo ADR 0006.
- Đã có bảng suppliers, liên kết product_suppliers và purchase_receipts.supplier_id ở migration 011. Endpoint GET /api/v1/product-suppliers hiện là bộ chọn tên/ID cho Hàng hóa, không thay thế màn quản lý.
- Giữ UUID hiện có và snapshot tên NCC trên phiếu cũ. ADR 0009 quy định mã mới dạng NCC000001 từ bộ đếm dùng chung; dữ liệu cũ cần phương án đối soát và khởi tạo bộ đếm, không cấp lại ID hay mã đã có.
- Nguồn: [Danh sách và chi tiết](../../../docs-spec/02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md), [Form tạo/sửa](../../../docs-spec/02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md), [AC/TC](../../../docs-spec/06-testing/mua-hang/nha-cung-cap/supplier-ac-tc.md), [quyền](../../../docs-spec/07-management/employee-permission-catalog-v0.2.md), [phạm vi go-live](../../adr/0006-go-live-scope.md), [ADR 0018](../../adr/0018-pending-resolution.md).

## Chặng đề xuất

| Chặng | Làm | Điều kiện chốt cục bộ |
|---|---|---|
| 40 · Dữ liệu và API danh mục | Rà quyền xem/tạo/sửa và quyền dữ liệu nhạy cảm; mở rộng bảng NCC hiện có, nhóm phẳng, tên chuẩn hóa và mã tự sinh. API danh sách/tìm kiếm/phân trang/chi tiết/tạo/sửa, audit không chứa dữ liệu nhạy cảm không cần thiết. | Tạo đồng thời không trùng tên/mã; giữ UUID, mã và liên kết khi sửa; dữ liệu cũ và bộ chọn hiện tại không hỏng; API kiểm quyền. |
| 41 · Danh sách và form NCC | Mua hàng → Nhà cung cấp; tìm theo mã/tên/điện thoại, tìm nâng cao theo ghi chú, phân trang, nhóm NCC, một chi tiết inline mở, form tạo/sửa dùng chung. Chỉ hiển thị trường và thao tác có dữ liệu, quyền và hành vi đã chốt. | Admin/Staff đúng quyền; chặn tên trùng, giữ số 0 đầu, giữ bản nháp khi lỗi, bỏ thay đổi có xác nhận. |
| 42 · Gắn với Nhập hàng | Nối form dùng chung: tạo NCC từ phiếu rồi chọn NCC mới, không mất dòng hoặc dữ liệu phiếu đang lập. Hiện lịch sử từ phiếu thật; phần trả hàng nối khi nguồn sẵn sàng. | Tạo NCC từ phiếu, lưu phiếu, đổi tên NCC rồi mở lại để chứng minh phiếu cũ vẫn giữ tên; lịch sử mở đúng chứng từ và theo quyền. |
| 43 · Cột, bộ lọc và xuất | Lưu cột theo tài khoản, giữ lựa chọn qua trang, bỏ khi đổi lọc/tìm, xuất Excel/CSV theo mục chọn hoặc toàn kết quả lọc. Chỉ bật cột, tổng và lọc tài chính khi có đủ nguồn, không hiện số 0 thay cho dữ liệu chưa có. | Hai tài khoản lưu cột độc lập; file giữ số 0 đầu, không lộ trường thiếu quyền và không thực thi công thức CSV. |
| Sau khi đủ nguồn · Công nợ | Nối phiếu nhập/trả, số dư đầu kỳ và Sổ quỹ; tách quyền xem/xuất/ghi. Chỉ bật thanh toán, điều chỉnh hoặc chiết khấu sau khi chốt đối soát, chống ghi trùng và quy tắc đảo. | Đối chiếu tổng mua theo kỳ và nợ hiện tại độc lập; thanh toán sinh đúng một phiếu chi liên kết; thất bại rollback đồng bộ. |

## Không mở rộng ở đợt đầu

- Import NCC ẩn theo ADR 0018; Báo cáo NCC hoãn theo ADR 0006.
- Không bật xóa, ngừng/kích hoạt lại nếu chưa có quy tắc được duyệt; không tự đặt nguồn số dư, quy tắc ứng trước, điều chỉnh hoặc ghi lùi ngày.
- Không chạm dữ liệu thật hay phát hành trong các lượt local. Các mục thiếu nguồn hoặc quyền ghi rõ là chờ, không tính là nghiệm thu.

Các mốc 40–43 là cách chia đề xuất, không phải lịch cam kết.
