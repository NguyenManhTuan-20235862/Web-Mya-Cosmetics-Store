---
paths:
  - "apps/server/src/**/*"
  - "packages/api-client/src/**/*"
---

# Ranh giới module backend

- Mỗi module sở hữu dữ liệu và quy tắc của nó. Truy cập bằng interface/use case được công bố. Khi nghiệp vụ cần atomicity, các module dùng cùng transaction đã truyền vào.
- Catalog quản lý sản phẩm, receiving quản lý phiếu, inventory sở hữu ghi tồn, documents/worker xử lý tài liệu. Frontend chỉ thấy client OpenAPI.
- Giữ API và worker có điểm khởi động riêng. Khi thêm module, ưu tiên tách theo nghiệp vụ và tránh vòng phụ thuộc.
