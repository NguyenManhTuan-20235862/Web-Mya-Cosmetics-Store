# ARC-03 · Quyền theo tài khoản v0.2

**Chủ shop đã duyệt ARC-03** · 13/12/2026. Bổ sung [v0.1](employee-permission-catalog-v0.1.md) theo [ADR 0004](../../docs/adr/0004-rbac-admin-staff.md), ADR 0011–0015 và 0017. Ma trận dưới đây ưu tiên hơn các mã ứng viên v0.1. Chặng 5 đã triển khai DB-05 và BE-03 trên dữ liệu thử. Cột hiện tại trong ma trận ghi lại trạng thái trước khi chuyển. Xem [quyền đang thực thi](../../docs/swagger.md).

## Quy tắc áp dụng

- DB-05 giữ một Admin chủ shop, không cho hạ quyền hoặc ngừng tài khoản này. Chuyển ba vai trò còn lại thành Staff, không sao chép đặc quyền. Quyền mới mặc định tắt. Không cấp cho Staff quyền quản trị, giá vốn hay lợi nhuận.
- BE-03 đọc tài khoản, trạng thái và quyền từ Store ở mỗi yêu cầu. Keycloak xác thực danh tính. Phiên trả danh sách mã có hiệu lực để vẽ UI. Thiếu phiên trả 401, thiếu quyền trả 403, ID ngoài phạm vi trả 404. Kiểm Origin với lệnh ghi từ trình duyệt. Khi quyền đổi, từ chối ngay ở server, làm mới phiên và xóa dữ liệu lưu tạm không còn được xem.
- Mọi quyền thao tác cần quyền xem đối tượng. Chứng từ của mình là do mình tạo hoặc được giao phụ trách. Với chứng từ khác cần thêm `<module>.view.others` để xem và cả `<module>.edit.others` để sửa, hoàn thành hoặc hủy. Không tự đổi người tạo. Áp dụng cùng điều kiện cho danh sách, chi tiết, dòng liên kết, tổng, file và in. Dữ liệu danh mục dùng chung, không lọc theo người tạo.
- Giá bán cần `product.saleprice.view`, doanh thu cần `finance.revenue.view`, công nợ cần quyền theo từng nguồn như `customer.debt.view` hoặc `supplier.debt.view`. Loại trường, khoảng giá, tổng, điều kiện lọc, sắp xếp và file có thể suy ra dữ liệu bị cấm. Chặn cả PDF nếu mẫu cố định chứa trường bị cấm. Giá nhập chứng từ khác giá vốn bình quân của SKU.
- Ẩn màn, cột, bộ lọc và hành động thiếu quyền. Nếu có quyền nhưng sai trạng thái, vô hiệu và nêu lý do. Không mở quyền từ URL, nút ẩn hoặc dữ liệu xem thử. Khi quyền xem SKU ngừng bị thu hồi, bỏ bộ lọc và xóa chi tiết cũ.
- HH10 hiện chỉ Admin xem Tất cả/Ngừng. Đề xuất cho Staff quyền riêng `product.inactive.view` kèm `product.view`. Không cho sửa, mở bán lại hay đưa SKU ngừng vào đơn bán mới bằng quyền xem. HH18 gán đơn vị cũ vẫn chỉ Admin. Bán trực tiếp đọc cờ đơn vị cơ bản. SKU chưa gán không khớp cả Có và Không. Ngoại lệ nhập, trả, kiểm theo ADR 0011 phải có quyền chứng từ tương ứng khi triển khai.

## Ma trận [controller](../../apps/server/src/bootstrap/controller.ts)

A là ADMIN, K là WAREHOUSE, T là ACCOUNTING. Phiên gồm cả ORDERS. Cột cuối là thiết kế sau BE-03. Dấu + yêu cầu đồng thời. Admin vẫn phải theo trạng thái, quy tắc nghiệp vụ và phạm vi cá nhân của cấu hình riêng.

| Phương thức và đường dẫn | Hiện tại | Quyền và phạm vi đích |
|---|---|---|
| GET /health/live | Công khai | Chỉ trạng thái dịch vụ |
| GET /health/ready | Công khai | Chỉ tình trạng sẵn sàng |
| GET /auth/login | Công khai | Khởi tạo đăng nhập |
| GET /auth/callback | OIDC | Kiểm giao dịch đăng nhập, tài khoản hoạt động |
| POST /auth/logout | Phiên hiện tại | Chỉ đăng xuất chính mình |
| GET /api/v1/session | Phiên | Chính mình, quyền hiệu lực |
| GET /api/v1/products | Phiên | product.view hoặc purchase.create cho bộ chọn giới hạn trường, chỉ hàng đang bán. HH18 chỉ Admin |
| GET /api/v1/product-catalog | Phiên, lọc nâng cao A/K, xem ngừng A | product.view, thêm product.inactive.view khi lấy cả SKU ngừng. Áp dụng quyền nguồn với bộ lọc NCC |
| GET /api/v1/product-list-columns | Phiên | product.view, chỉ của mình |
| PUT /api/v1/product-list-columns | Phiên | product.view, chỉ của mình, loại cột bị cấm |
| POST /api/v1/products | A/K | product.create |
| PATCH /api/v1/products/:id | A/K | product.edit, đổi giá cần price.edit, SKU hoạt động |
| GET /api/v1/products/:id/notes | Phiên | product.view, kiểm trạng thái như HH10 |
| PUT /api/v1/products/:id/favorite | Phiên | product.view, kiểm HH10, chỉ của mình |
| PATCH /api/v1/products/:id/notes | A/K | product.edit, SKU hoạt động |
| POST /api/v1/product-groups | A/K | product.create cho toàn bộ tổ hợp |
| GET /api/v1/product-copies/:kind/:id | A/K | product.view + product.create, nguồn hoạt động |
| POST /api/v1/product-copies/:kind/:id | A/K | product.create, kiểm lại nguồn và quyền trường |
| GET /api/v1/product-attributes | A/K | product.view, chỉ danh mục tên |
| POST /api/v1/product-attributes | A | Admin |
| PATCH /api/v1/product-attributes/:id | A | Admin |
| DELETE /api/v1/product-attributes/:id | A | Admin, chưa dùng |
| GET /api/v1/units | A/K | product.view, giới hạn trường theo mục đích |
| POST /api/v1/units | A | Admin |
| PATCH /api/v1/units/:id | A | Admin |
| DELETE /api/v1/units/:id | A | Admin, chưa dùng |
| PUT /api/v1/products/:id/base-unit | A | Admin, chỉ gán thiếu hoặc gửi lại cùng ID |
| GET /api/v1/products/:id/related-skus | Phiên | product.view, kiểm HH10 cho SKU gốc và từng SKU trả về |
| POST /api/v1/products/:id/related-skus | A/K | product.create, thêm product.edit nếu chuyển hàng đơn thành nhóm |
| GET /api/v1/products/:id/stock-ledger | A/K/T | product.ledger.view + product.view, kiểm riêng quyền mở chứng từ và ẩn thông tin nguồn ngoài phạm vi |
| GET /api/v1/purchase-receipts | A/K/T | purchase.view, lọc của mình hoặc thêm purchase.view.others |
| POST /api/v1/purchase-receipts | A/K | purchase.create, người tạo từ phiên |
| GET /api/v1/purchase-receipts/:id | A/K/T | purchase.view, cùng phạm vi danh sách, chỉ phiếu hoàn thành |
| POST /api/v1/purchase-receipts/:id/complete | A/K | purchase.complete, nháp của mình hoặc thêm purchase.view.others + purchase.edit.others, gửi lặp không ghi thêm |
| GET /api/v1/documents/:id/pdf | A/K/T | purchase.view + purchase.print, kiểm phạm vi phiếu gốc và trạng thái READY |

## Phần bổ sung cho danh mục v0.1

| Nhóm | Quyền khả dụng khi module được bật |
|---|---|
| REPORT-001 Cuối ngày | report.daily.view, chỉ giao dịch do mình tạo. Thêm report.daily.all_employees.view để xem tất cả. Bán hàng, Hàng hóa, Thu chi chịu quyền dữ liệu nguồn. Tách report.daily.export.pdf, report.daily.export.xlsx, report.daily.print |
| REPORT-002 Bán hàng | Admin. Thời gian, lợi nhuận gộp, trả hàng |
| REPORT-004 Hàng hóa | Admin. Chỉ mối quan tâm Bán hàng |
| REPORT-003 Đặt hàng, 005 Khách hàng, 006 Nhà cung cấp, 007 Nhân viên | Hoãn, không sinh quyền, API hay ô chọn |
| Sổ quỹ | cashbook.view, balance.view, receipt.create, expense.create, edit, cancel, adjust, transfer, print, export, audit.view đều mang tiền tố cashbook. Tách xem số dư, thao tác và phạm vi người khác. Chuyển quỹ hai vế nguyên tử. Phiếu tự động theo quyền nguồn |
| Thiết lập Hàng hóa, Người dùng, Cửa hàng, Tiền tệ | Admin. settings.products.manage, employee.manage, settings.store.manage, settings.currency.view (VND chỉ đọc). Staff chỉ tự xem tài khoản mình |
| Thiết lập Đơn hàng, Giao hàng, Khách hàng, Mua hàng | Admin. settings.orders.manage, settings.shipping.manage, settings.customers.manage, settings.purchases.manage |
| Thiết lập Sổ quỹ | Admin. cashbook.bank.manage, cashbook.category.manage, cashbook.opening.manage |
| Lịch sử thao tác, Mẫu in | Admin. audit.view, settings.print.view. Chỉ xem, không xuất lịch sử, không sửa mẫu |

Giữ mã tạo nhanh theo nghiệp vụ được duyệt, không suy ra quyền quản trị từ quyền tạo chứng từ. Hủy phải kiểm tra trạng thái và chứng từ phụ thuộc theo ADR 0014. In và xuất giới hạn theo dữ liệu được xem, ghi audit theo ADR 0012. Mã sự kiện hiện có như `receipt.draft`, `receipt.complete`, `unit.create`, `unit.rename` giữ nguyên. BE-39 bổ sung sự kiện thay đổi quyền, in, xuất và hủy kèm người thực hiện, thời điểm, đối tượng, lý do phù hợp. Không ghi mật khẩu hoặc token.

## Ca nghiệm thu khi chuyển quyền

Kiểm tra Staff mới, Staff chỉ được xem của mình, Staff được xem nhưng không sửa của người khác, Staff được sửa có đủ quyền thao tác và Admin. Thử trực tiếp URL, ID người khác, PDF, bộ lọc SKU ngừng, trường giá vốn, tổng và tệp xuất. Rút quyền khi phiên đang mở rồi gửi lại yêu cầu và kiểm UI. Đây là ca cần chạy ở DB-05/BE-03.


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Nhóm Giao hàng và trả hàng bổ sung shipment.view (invoice.view), shipment.view.others (shipment.view), shipment.create (shipment.view + invoice.create + customer.sensitive.view), shipment.process (shipment.view), sales_return.view (invoice.view), sales_return.create (sales_return.view). Sáu quyền mặc định tắt. Phạm vi và ngoại lệ quyền sửa/nhận trả theo ADR 0022, không suy ra quyền quản trị, xuất file, COD hoặc hoàn tiền. In thêm invoice.print.
