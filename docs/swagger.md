# Swagger và OpenAPI của Mya

[Hợp đồng OpenAPI](openapi.yaml) mô tả các thao tác ứng dụng ở `/api/v1`. File này cấp kiểu cho frontend. Controller triển khai một số endpoint đăng nhập và tình trạng chạy ngoài hợp đồng ứng dụng, gồm `/auth/login`, `/auth/callback`, `/auth/logout`, `/health/live` và `/health/ready`.

## Xem Swagger UI local

Từ gốc repo, khởi động trình xem tài liệu bằng Docker Compose:

```powershell
docker compose -f docs/swagger.compose.yaml up -d
```

Mở [127.0.0.1:58081](http://127.0.0.1:58081). Trang đọc trực tiếp file OpenAPI được mount ở chế độ chỉ đọc. Chức năng Try it out và validator online đã tắt trong cấu hình. Trình xem chạy riêng, không cần FE hay BE.

Dừng bằng `docker compose -f docs/swagger.compose.yaml down`. Xem tùy chọn trong [Swagger UI Configuration](https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/).

## Quyền và hành vi hiện tại

| Thao tác | Quyền | Hành vi |
|---|---|---|
| `GET /api/v1/session` | Đã đăng nhập | Trả ID, tên hiển thị và vai trò. |
| `GET /api/v1/products?q=...` | Đã đăng nhập | Tìm SKU hoặc tên, tối đa 100 kết quả. `unitStatus=unassigned` lọc SKU chưa gán trước khi áp giới hạn. Bộ lọc này bao gồm SKU ngừng kinh doanh khi người gọi là ADMIN. Mỗi SKU trả `baseUnit` gồm ID và tên, hoặc `null`. |
| `GET /api/v1/product-catalog` | Đã đăng nhập | Tìm mã SKU, tên SKU/Product và mã vạch. Tìm nâng cao theo `codeName` và `notes`, kết hợp khoảng ngày tạo theo giờ Việt Nam, `starredOnly=true` và bộ lọc tồn. `stock=below-min` lấy tồn ≤ `minStock`, `stock=above-max` lấy tồn > `maxStock`. `stock=range` cần ít nhất một cận nguyên `stockFrom` hoặc `stockTo`, bao gồm giá trị bằng cận. Mọi điều kiện phải khớp cùng SKU trước khi phân trang theo Product. Chỉ ADMIN xem SKU ngừng kinh doanh trong luồng rà đơn vị. |
| Hàng tổng và giá nhóm trong `GET /api/v1/product-catalog` | Đã đăng nhập | `stockSummary` tính tất cả SKU khớp trước khi phân trang. `byUnit[].onHand` là chuỗi số nguyên theo đơn vị cơ bản, `unassignedSkuCount` đếm riêng SKU chưa gán đơn vị. `items[].priceSummary` của nhóm lấy min và max theo SKU con khớp, gồm giá 0. Nếu mọi SKU đều thiếu giá thì trả `null` cho cả hai mốc. |
| `PUT /api/v1/products/{id}/favorite` | Đã đăng nhập | Lưu `{ starred }` cho tài khoản hiện tại và một SKU được phép xem, yêu cầu Origin hợp lệ. Trả 200 với trạng thái đã lưu, 404 khi SKU không tồn tại hoặc nằm ngoài phạm vi được xem. Gửi lại cùng trạng thái giữ nguyên kết quả. |
| `GET /api/v1/product-list-columns` | Đã đăng nhập | Đọc cấu hình cột của tài khoản hiện tại. |
| `PUT /api/v1/product-list-columns` | Đã đăng nhập | Lưu danh sách 1–16 khóa cột khác nhau, giữ thứ tự và kiểm tra Origin. |
| `POST /api/v1/products` | ADMIN, WAREHOUSE | Tạo SKU, trả 201. Bắt buộc `baseUnitId` trỏ đến đơn vị hợp lệ. `minStock` và `maxStock` là số nguyên không âm, mặc định 5 và 999.999.999 khi bỏ qua. Định mức thấp nhất phải nhỏ hơn hoặc bằng định mức cao nhất. SKU được trim và viết hoa. SKU trùng trả 409. |
| `PATCH /api/v1/products/{id}` | ADMIN, WAREHOUSE | Sửa mã, tên hiển thị, mã vạch, giá bán hoặc định mức của SKU đang kinh doanh. Chỉ cập nhật trường được gửi, đối chiếu cặp định mức sau cập nhật và ghi audit khi có thay đổi. Mã vạch rỗng hoặc `null` xóa mã vạch. Mã SKU hoặc mã vạch trùng trả 409. |
| `GET /api/v1/product-attributes` | ADMIN, WAREHOUSE | Đọc ID và tên thuộc tính để tạo biến thể. |
| `POST /api/v1/product-attributes` | ADMIN | Tạo thuộc tính từ `{ name }`, trả 201. Chặn trùng tên sau chuẩn hóa. |
| `PATCH /api/v1/product-attributes/{id}` | ADMIN | Đổi tên và giữ ID. Các SKU giữ nguyên dữ liệu đã lưu. |
| `DELETE /api/v1/product-attributes/{id}` | ADMIN | Trả 204 khi xóa thuộc tính chưa dùng. Trả 409 nếu có SKU tham chiếu. |
| `POST /api/v1/product-groups` | ADMIN, WAREHOUSE | Tạo Product và các SKU được chọn trong cùng giao dịch. Tối đa 100 tổ hợp ứng viên. Trả 201 với ID nhóm, 409 khi trùng mã SKU hoặc barcode, 422 khi sai dữ liệu. |
| `GET /api/v1/product-copies/{kind}/{id}` | ADMIN, WAREHOUSE | Đọc cấu hình của hàng đơn hoặc mọi SKU đang kinh doanh trong nhóm để điền sẵn form sao chép. |
| `POST /api/v1/product-copies/{kind}/{id}` | ADMIN, WAREHOUSE | Lưu bản sao độc lập trong một giao dịch. Nhập tay mã mới cho các dòng được chọn. Trả 201 với ID bản sao. Tồn đầu từng SKU bằng 0. |
| `GET /api/v1/products/{id}/notes` | Đã đăng nhập | Đọc mô tả, ghi chú đặt hàng và ghi chú hóa đơn của SKU. |
| `PATCH /api/v1/products/{id}/notes` | ADMIN, WAREHOUSE | Sửa các trường văn bản đã gửi của SKU đang kinh doanh, trả 200. Chuỗi rỗng xóa nội dung. |
| `GET /api/v1/units` | ADMIN, WAREHOUSE | Trả danh mục đơn vị gồm ID, tên và số SKU đang tham chiếu, kể cả SKU ngừng kinh doanh. |
| `POST /api/v1/units` | ADMIN | Tạo từ `{ name }`, trả 201. Tên trùng sau chuẩn hóa trả 409. |
| `PATCH /api/v1/units/{id}` | ADMIN | Đổi tên từ `{ name }` và giữ ID. Đơn vị không tồn tại trả 404. |
| `DELETE /api/v1/units/{id}` | ADMIN | Xóa đơn vị chưa được dùng, trả 204. Đang được dùng trả 409. |
| `PUT /api/v1/products/{id}/base-unit` | ADMIN | Gán `{ baseUnitId }` cho SKU cũ. Gửi lại cùng ID trả 200. Gửi ID khác sau khi đã gán trả 409. |
| `GET /api/v1/products/{id}/related-skus` | Đã đăng nhập | Trả SKU đang xem và các SKU cùng nhóm đang hoạt động theo mã, gồm giá bán đã lưu, số tồn và đơn vị cơ bản. SKU đơn trả danh sách rỗng. ADMIN có thể dùng SKU ngừng kinh doanh chưa gán đơn vị làm SKU đang xem. |
| `POST /api/v1/products/{id}/related-skus` | ADMIN, WAREHOUSE | Thêm một SKU có tồn 0. Khi gửi `conversion`, lưu tổ hợp đã xác nhận cho SKU gốc và tạo nhóm trong cùng giao dịch. SKU gốc giữ mã, tồn và lịch sử. Trả 201 với `groupId` và `productId`. |
| `GET /api/v1/products/{id}/stock-ledger` | ADMIN, WAREHOUSE, ACCOUNTING | Trả tối đa 100 biến động gần nhất của SKU, gồm thời điểm, lượng thay đổi, tồn trước/sau, loại giao dịch và thông tin phiếu nhập liên quan. |
| `GET /api/v1/purchase-receipts` | ADMIN, WAREHOUSE, ACCOUNTING | Trả tối đa 100 phiếu, gồm trạng thái PDF. |
| `GET /api/v1/purchase-receipts/{id}` | ADMIN, WAREHOUSE, ACCOUNTING | Đọc thông tin và các dòng của phiếu đã hoàn thành từ bản chốt khi nhập kho. Trả ID và trạng thái PDF. Phiếu nháp hoặc thiếu ID tương ứng trả 404. |
| `POST /api/v1/purchase-receipts` | ADMIN, WAREHOUSE | Lưu nháp, trả 201. Tồn kho giữ nguyên. |
| `POST /api/v1/purchase-receipts/{id}/complete` | ADMIN, WAREHOUSE | Trả 200, ghi tăng tồn và xếp việc tạo PDF. Gọi lại phiếu hoàn thành trả cùng document ID. |
| `GET /api/v1/documents/{id}/pdf` | ADMIN, WAREHOUSE, ACCOUNTING | Trả `application/pdf` khi sẵn sàng. Thiếu bản ghi trả 404, tệp chưa sẵn sàng trả 409. |

Đăng nhập qua ứng dụng để trình duyệt nhận cookie phiên `mya_session`. Với lệnh ghi từ trình duyệt, API yêu cầu `Origin` trùng `APP_ORIGIN`. Lỗi nghiệp vụ có kiểu `application/problem+json`, với `status`, `code`, `detail` và `requestId`. Dùng các test local hiện có để kiểm quyền, thao tác ghi và đường tải PDF.

## Dữ liệu mẫu tạo phiếu nhập

```json
{
  "supplier": "Nhà cung cấp mẫu",
  "note": "Phiếu thử local",
  "lines": [
    {
      "productId": "571fb2f1-39ee-4790-a25c-d5888fe23dfd",
      "quantity": 2,
      "unitPriceMinor": "15000"
    }
  ]
}
```

Thay UUID bằng ID của hàng đang hoạt động trong database thử. Mỗi phiếu cần từ 1 đến 100 dòng và mỗi ID hàng chỉ xuất hiện một lần. Số lượng là số nguyên từ 1 đến 1.000.000. Đơn giá VND truyền dưới dạng chuỗi từ 1 đến 12 chữ số. Ghi chú có thể bỏ trống.

## Khi sửa hợp đồng

1. Đọc [controller](../apps/server/src/bootstrap/controller.ts) và schema trong các module nghiệp vụ. Đối chiếu các caller FE đang dùng client.
2. Sửa `docs/openapi.yaml` cùng thay đổi đã được phép ở backend. Endpoint trong roadmap có thể mô tả trong đặc tả nghiệp vụ hoặc thiết kế trước khi có trong hợp đồng đang dùng.
3. Chạy `pnpm api:generate`, rà diff `packages/api-client/src/generated.ts`, rồi chạy `pnpm typecheck` và test phù hợp. CI kiểm tra file sinh lại khớp bản commit.
