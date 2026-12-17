---
paths:
  - "apps/server/src/**/*"
  - "packages/api-client/src/**/*"
---

# Ranh giới module backend

- Mỗi module sở hữu dữ liệu và quy tắc của nó. Truy cập bằng interface/use case được công bố. Khi nghiệp vụ cần atomicity, các module dùng cùng transaction đã truyền vào.
- Module đang có:
  - `catalog`: sản phẩm, đơn vị, thuộc tính.
  - `receiving`: phiếu nhập.
  - `inventory`: ghi tồn, giá vốn, thẻ kho.
  - `documents`/worker: PDF.
  - `identity`: phiên đăng nhập.
- Module đích theo lịch (tên có thể chỉnh khi tạo, giữ đúng chủ sở hữu dữ liệu):
  - `sales`: phiếu đặt, hóa đơn/POS, trả hàng bán.
  - `fulfillment`: vận đơn, giao hàng, COD.
  - `cashbook`: phiếu thu/chi, quỹ.
  - `parties`: khách hàng, nhà cung cấp, công nợ.
  - `stocktake`: kiểm kho.
  - `reports`: chỉ đọc.
  - `integrations`: API cho Origin, nhận đơn web, outbox.
  - `numbering`: bộ đếm mã.
- Chỉ `inventory` ghi tồn và giá vốn. Chỉ `cashbook` ghi phiếu thu/chi. Module khác gọi các module này trong cùng transaction. `reports` không ghi. `integrations` gọi lệnh của `sales`, không thao tác tồn hay tiền trực tiếp.
- Frontend chỉ thấy client OpenAPI.
- Giữ API và worker có điểm khởi động riêng. Khi thêm module, ưu tiên tách theo nghiệp vụ và tránh vòng phụ thuộc.
