# Swagger và OpenAPI của Mya

[Hợp đồng OpenAPI](openapi.yaml) mô tả các thao tác ở `/api/v1`, đăng nhập, tài khoản, callback và đăng xuất ở `/auth`, cùng hai đường dẫn `/health/live` và `/health/ready`. Frontend dùng kiểu sinh từ hợp đồng này.

## Xem Swagger UI local

Từ gốc repo, khởi động trình xem tài liệu bằng Docker Compose:

```powershell
docker compose -f docs/swagger.compose.yaml up -d
```

Mở [127.0.0.1:58081](http://127.0.0.1:58081). Trang đọc trực tiếp file OpenAPI được mount ở chế độ chỉ đọc. Chức năng Try it out và validator online đã tắt trong cấu hình. Trình xem chạy riêng, không cần FE hay BE.

Dừng bằng `docker compose -f docs/swagger.compose.yaml down`. Xem tùy chọn trong [Swagger UI Configuration](https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/).

## Quyền và hành vi hiện tại

Theo [ARC-03](../docs-spec/07-management/employee-permission-catalog-v0.2.md), ADMIN có toàn quyền và STAFF chỉ nhận quyền cấp riêng. Server đọc lại quyền ở từng yêu cầu. Thiếu phiên trả 401, thiếu quyền trả 403, chứng từ ngoài phạm vi trả 404. Các lệnh ghi từ trình duyệt kiểm tra Origin.

- Mặc định chỉ xem phiếu do mình tạo hoặc được giao. Xem phiếu khác cần thêm `purchase.view.others`, hoàn thành phiếu khác cần cả `purchase.edit.others`. Danh sách trả `canComplete` cho từng dòng. Thẻ kho ẩn liên kết và thông tin nguồn ngoài phạm vi. PDF kiểm lại quyền trên phiếu gốc.
- Xem giá bán và khoảng giá cần `product.saleprice.view`. Ghi giá cần `price.edit`. Chuyển SKU đơn thành nhóm cần thêm `product.edit` và quyền xem giá. Lọc nhà cung cấp cần `supplier.view`. Xem SKU ngừng cần `product.inactive.view`. Rà đơn vị chưa gán chỉ dành cho ADMIN.
- Tài khoản chỉ có quyền tạo phiếu dùng bộ chọn giới hạn ở mã, tên, ID và đơn vị. Không trả tồn hoặc giá. Giá nhập trên chứng từ khác giá vốn bình quân của SKU.


| Thao tác | Quyền | Hành vi |
|---|---|---|
| `GET /api/v1/session` | Đã đăng nhập | Trả ID, tên hiển thị, vai trò ADMIN hoặc STAFF và danh sách mã quyền `permissions`. |
| `GET /api/v1/products?q=...` | product.view hoặc purchase.create | Tìm SKU hoặc tên, tối đa 100 kết quả. `unitStatus=unassigned` lọc SKU chưa gán trước khi áp giới hạn. Bộ lọc này bao gồm SKU ngừng kinh doanh khi người gọi là ADMIN. Mỗi SKU trả `baseUnit` gồm ID và tên, hoặc `null`. |
| `GET /api/v1/product-catalog` | product.view | Tìm mã SKU, tên SKU/Product và mã vạch. Tìm nâng cao theo `codeName` và `notes`, kết hợp khoảng ngày tạo theo giờ Việt Nam, `starredOnly=true` và bộ lọc tồn. `stock=below-min` lấy tồn ≤ `minStock`; `stock=low-stock` chỉ lấy SKU đang kinh doanh có 0 < tồn ≤ `minStock`; `stock=above-max` lấy tồn > `maxStock`. `stock=range` cần ít nhất một cận nguyên `stockFrom` hoặc `stockTo`, bao gồm giá trị bằng cận. Mọi điều kiện phải khớp cùng SKU trước khi phân trang theo Product. `businessStatus=active` mặc định. Cần quyền xem SKU ngừng để yêu cầu `inactive` hoặc `all`, ngoài quyền trả 403. Với ADMIN và `unitStatus=unassigned`, bỏ trạng thái tương đương `all`, chọn `active` vẫn chỉ lấy SKU đang kinh doanh. `directSale=yes` hoặc `no` đọc đơn vị cơ bản, SKU chưa gán không khớp cả hai. |
| Hàng tổng và giá nhóm trong `GET /api/v1/product-catalog` | product.view | `stockSummary` tính tất cả SKU khớp trước khi phân trang. `byUnit[].onHand` là chuỗi số nguyên theo đơn vị cơ bản, `unassignedSkuCount` đếm riêng SKU chưa gán đơn vị. `items[].priceSummary` của nhóm lấy min và max theo SKU con khớp, gồm giá 0. Nếu mọi SKU đều thiếu giá thì trả `null` cho cả hai mốc. |
| `PUT /api/v1/products/{id}/favorite` | product.view | Lưu `{ starred }` cho tài khoản hiện tại và một SKU được phép xem, yêu cầu Origin hợp lệ. Trả 200 với trạng thái đã lưu, 404 khi SKU không tồn tại hoặc nằm ngoài phạm vi được xem. Gửi lại cùng trạng thái giữ nguyên kết quả. |
| `GET /api/v1/product-list-columns` | product.view | Đọc cấu hình cột của tài khoản hiện tại. |
| `PUT /api/v1/product-list-columns` | product.view | Lưu 1–15 khóa cột khác nhau, giữ thứ tự và kiểm tra Origin. Khi đọc cấu hình cũ, bỏ `productType` và dùng mặc định nếu danh sách còn lại rỗng. |
| Bộ lọc danh mục trong `GET /api/v1/product-catalog` | product.view | `includeFilters=true` trả lựa chọn và số SKU theo cây sau các bộ lọc khác. Lặp `categoryId`, `brandId`, `supplierId`, `locationId` hoặc `attributeValue=UUID:giá trị` để chọn nhiều. OR trong cùng loại, AND giữa các loại trên cùng SKU. Trường SKU tùy dữ liệu gồm `category`, `brand`, `locations`. |
| `POST /api/v1/products` | product.view + product.create | Tạo SKU, trả 201. Bắt buộc `baseUnitId` trỏ đến đơn vị hợp lệ. `minStock` và `maxStock` là số nguyên không âm, mặc định 5 và 999.999.999 khi bỏ qua. Định mức thấp nhất phải nhỏ hơn hoặc bằng định mức cao nhất. SKU được trim và viết hoa. SKU trùng trả 409. |
| `PATCH /api/v1/products/{id}` | product.view + product.edit | Sửa mã, tên hiển thị, mã vạch, giá bán hoặc định mức của SKU đang kinh doanh. Chỉ cập nhật trường được gửi, đối chiếu cặp định mức sau cập nhật và ghi audit khi có thay đổi. Mã vạch rỗng hoặc `null` xóa mã vạch. Mã SKU hoặc mã vạch trùng trả 409. |
| `GET /api/v1/product-attributes` | product.view | Đọc ID và tên thuộc tính để tạo biến thể. |
| `POST /api/v1/product-attributes` | ADMIN | Tạo thuộc tính từ `{ name }`, trả 201. Chặn trùng tên sau chuẩn hóa. |
| `PATCH /api/v1/product-attributes/{id}` | ADMIN | Đổi tên và giữ ID. Các SKU giữ nguyên dữ liệu đã lưu. |
| `DELETE /api/v1/product-attributes/{id}` | ADMIN | Trả 204 khi xóa thuộc tính chưa dùng. Trả 409 nếu có SKU tham chiếu. |
| `POST /api/v1/product-groups` | product.view + product.create + price.edit | Tạo Product và các SKU được chọn trong cùng giao dịch. Tối đa 100 tổ hợp ứng viên. Trả 201 với ID nhóm, 409 khi trùng mã SKU hoặc barcode, 422 khi sai dữ liệu. |
| `GET /api/v1/product-copies/{kind}/{id}` | product.view + product.create | Đọc cấu hình của hàng đơn hoặc mọi SKU đang kinh doanh trong nhóm để điền sẵn form sao chép. |
| `POST /api/v1/product-copies/{kind}/{id}` | product.view + product.create | Lưu bản sao độc lập trong một giao dịch. Nhập tay mã mới cho các dòng được chọn. Trả 201 với ID bản sao. Tồn đầu từng SKU bằng 0. |
| `GET /api/v1/products/{id}/notes` | product.view | Đọc mô tả, ghi chú đặt hàng và ghi chú hóa đơn của SKU. Kiểm quyền xem SKU ngừng. |
| `PATCH /api/v1/products/{id}/notes` | product.view + product.edit | Sửa các trường văn bản đã gửi của SKU đang kinh doanh, trả 200. Chuỗi rỗng xóa nội dung. |
| `GET /api/v1/catalog-settings/{kind}` | product.view | Nhóm hàng, thương hiệu, vị trí (`categories`, `brands`, `locations`). Tìm theo `q`; `skuCount` chỉ tính SKU gán trực tiếp mà tài khoản được xem. |
| `POST /api/v1/catalog-settings/{kind}` | ADMIN hoặc product.create hoặc product.edit | Tạo từ `{ name }`; nhóm có thể gửi thêm `parentId`. Tên trùng trả 409. Vị trí thuộc kho đang hoạt động. |
| `PATCH /api/v1/catalog-settings/{kind}/{id}` | ADMIN | Đổi tên hoặc chuyển nhóm cha, giữ ID. Bỏ `parentId` thì giữ cha; đặt `null` để đưa nhóm về gốc. Không tạo vòng. |
| `DELETE /api/v1/catalog-settings/{kind}/{id}` | ADMIN | Trả 204 khi xóa mục chưa dùng; trả 409 khi còn liên kết SKU hoặc nhóm con. |
| `PUT /api/v1/catalog-settings/categories/order` | ADMIN | Nhận `{ parentId, ids }` với danh sách đầy đủ nhóm cùng cấp. Chỉ đổi thứ tự. Trả 409 nếu danh sách đã thay đổi. |
| `GET /api/v1/units` | product.view | Trả danh mục đơn vị gồm ID, tên và số SKU đang tham chiếu qua đơn vị cơ bản hoặc quy đổi, kể cả SKU ngừng kinh doanh. |
| `POST /api/v1/units` | ADMIN | Tạo từ `{ name }`, trả 201. Tên trùng sau chuẩn hóa trả 409. |
| `PATCH /api/v1/units/{id}` | ADMIN | Đổi tên từ `{ name }` và giữ ID. Đơn vị không tồn tại trả 404. |
| `DELETE /api/v1/units/{id}` | ADMIN | Xóa đơn vị chưa được dùng, trả 204. Đang được dùng trả 409. |
| `PUT /api/v1/products/{id}/base-unit` | ADMIN | Gán `{ baseUnitId }` cho SKU cũ. Gửi lại cùng ID trả 200. Gửi ID khác sau khi đã gán trả 409. |
| `GET /api/v1/products/{id}/related-skus` | product.view | Trả SKU đang xem và các SKU cùng nhóm đang hoạt động theo mã, gồm giá bán đã lưu, số tồn và đơn vị cơ bản. SKU đơn trả danh sách rỗng. Mở được SKU ngừng nếu có quyền xem tương ứng. |
| `POST /api/v1/products/{id}/related-skus` | product.view + product.create + price.edit | Thêm một SKU có tồn 0. Khi gửi `conversion`, lưu tổ hợp đã xác nhận cho SKU gốc và tạo nhóm trong cùng giao dịch. SKU gốc giữ mã, tồn và lịch sử. Trả 201 với `groupId` và `productId`. |
| `GET /api/v1/products/{id}/stock-ledger` | product.view + product.ledger.view | Trả tối đa 100 dòng nhập gần nhất theo phiên bản tồn giảm dần, gồm thời điểm, lượng thay đổi, tồn trước/sau và phiếu nhập. Chưa bật nguồn xuất, trả và kiểm kho. |
| `GET /api/v1/purchase-receipts` | purchase.view | Trả tối đa 100 phiếu, gồm trạng thái PDF. |
| `GET /api/v1/purchase-receipts/{id}` | purchase.view | Đọc thông tin và các dòng của phiếu đã hoàn thành từ bản chốt khi nhập kho. Dòng mới có đơn vị trả thêm `unitName`, `unitFactor` và `quantityBase`. Phiếu cũ giữ nguyên. Trả ID và trạng thái PDF. Phiếu nháp hoặc thiếu ID tương ứng trả 404. |
| `POST /api/v1/purchase-receipts` | purchase.view + purchase.create | Lưu nháp, trả 201. Tồn kho giữ nguyên. Mỗi dòng nhận `unitId` tùy chọn, mặc định đơn vị cơ bản. `quantity` và `unitPriceMinor` theo đơn vị nhập. Server chốt tên và hệ số từ SKU, từ chối đơn vị không hợp lệ hoặc số lượng quy đổi tràn bằng 422. |
| `POST /api/v1/purchase-receipts/{id}/complete` | purchase.view + purchase.complete | Trả 200, ghi tăng tồn theo `quantityBase` và xếp việc tạo PDF. Nếu đơn vị ngừng dùng hoặc hệ số đã đổi, trả 409 `UNIT_CHANGED`, cần lập lại nháp. Gọi lại phiếu hoàn thành trả cùng document ID. |
| `GET /api/v1/documents/{id}/pdf` | purchase.view + purchase.print | Trả `application/pdf` khi sẵn sàng. Thiếu bản ghi trả 404, tệp chưa sẵn sàng trả 409. |

Đăng nhập qua ứng dụng để trình duyệt nhận cookie phiên `mya_session`. Với lệnh ghi từ trình duyệt, API yêu cầu `Origin` trùng `APP_ORIGIN`. Lỗi nghiệp vụ có kiểu `application/problem+json`, với `status`, `code`, `detail` và `requestId`. Dùng các test local hiện có để kiểm quyền, thao tác ghi và đường tải PDF.

## Thông tin danh mục trên form hàng hóa

- Tạo SKU qua bốn đường API (hàng đơn, biến thể, thêm SKU cùng loại và sao chép) đều yêu cầu `categoryId` tồn tại. Không bắt buộc bổ sung nhóm khi chỉ sửa hàng cũ chưa phân loại.
- `POST /api/v1/products` và `POST /api/v1/product-groups` nhận `categoryId`, `brandId`, `locationIds` và `weightGrams`. Với Product nhiều biến thể, các trường danh mục nhập chung được ghi cho từng SKU mới. Vị trí phải cùng thuộc một kho đang hoạt động.
- `GET /api/v1/product-suppliers?q=...` trả tối đa 100 ID và tên NCC, cần `product.view` + `supplier.view`. `supplierIds` trên lệnh tạo hàng đơn/biến thể và sửa SKU cần `supplier.view` ngoài quyền ghi hàng sẵn có. Bỏ trường thì giữ nguyên khi sửa; gửi `[]` để bỏ liên kết thủ công. Phiếu nhập hoàn thành vẫn tự gắn NCC theo nghiệp vụ cũ; phiếu đã chốt không đổi.
- `PATCH /api/v1/products/{id}` chỉ sửa SKU được chọn. Gửi `brandId: null`, `weightGrams: null` hoặc `locationIds: []` để bỏ dữ liệu tương ứng. Không gửi trường thì giữ nguyên.
- `GET /api/v1/product-catalog` trả các ID đã gán cùng `weightGrams` để hiển thị và điền lại form. Mảng `suppliers` chỉ trả khi người đọc có `supplier.view`. Nhóm hàng dùng UUID, không suy ra theo tên.

## Trạng thái kinh doanh hàng hóa

- `GET /api/v1/product-business-status/{scope}/{id}?active=false` xem chính xác SKU sẽ ngừng; dùng `active=true` khi mở bán lại. Scope `sku` tác động một SKU, scope `group` xét toàn bộ SKU trong nhóm, không phụ thuộc bộ lọc trên màn hình. Cần `product.view` và `product.edit`; mở bán lại còn cần `product.inactive.view`.
- `PATCH` cùng đường dẫn cần Origin hợp lệ, `active`, `confirmed: true` và `version` từ lần xem trước. Nếu tập SKU/trạng thái đã đổi thì trả 409, không ghi một phần. Ghi audit trước/sau mỗi SKU; không sửa tồn, giá vốn hay chứng từ. Luồng này bật ở local/thử, tắt trên production.
- Danh sách hàng dùng mặc định vẫn không có SKU ngừng. `GET /api/v1/products?usage=receiving` chỉ dành cho người có quyền xem và lập phiếu nhập, trả mã, tên, đơn vị và trạng thái; cho phép chọn SKU ngừng với cảnh báo. Không thay đổi quyền xem hàng ngừng ở Danh sách hàng hóa.

### Đổi trạng thái theo lô

- `POST /api/v1/product-business-status/bulk/preview` nhận `ids` (1–100 SKU duy nhất), `active` và `pageQuery` (trang, cỡ trang và bộ lọc danh mục ở dạng chuỗi). API lấy lại trang theo quyền của phiên và từ chối cả tập nếu bất kỳ SKU nào không thuộc trang đó.
- `PATCH /api/v1/product-business-status/bulk` nhận thêm `confirmed: true` và `version`. Nếu trang hoặc dữ liệu khác lần xem trước, API trả 409 và không đổi dòng nào. Kết quả gồm `updatedSkus` và `skippedSkus`; dòng đã đúng trạng thái không bị ghi lại và không có audit đổi trạng thái.
- Hai lệnh kiểm quyền xem/sửa hàng và Origin; mở bán lại còn cần quyền xem hàng ngừng. Chỉ bật local/thử. Không hỗ trợ xóa hay in tem hàng loạt.

## Xóa SKU tạo nhầm

- Admin gọi `GET /api/v1/products/{id}/delete-check` để xem tên, mã, lý do chặn và dấu phiên xác nhận. Chỉ SKU tồn bằng 0 ở mọi kho, không có dòng chứng từ và không có lịch sử biến động mới nhận dấu xác nhận. Không lọc dòng chứng từ theo trạng thái.
- Admin gọi `DELETE /api/v1/products/{id}` với Origin hợp lệ, `confirmed: true`, `typedSku` đúng mã và `version` từ lần kiểm. Lệnh kiểm lại trong giao dịch và trả 409 nếu SKU đổi hoặc không còn đủ điều kiện. Không có xóa nhóm/hàng loạt; khi xóa SKU cuối cùng thì tự dọn Product rỗng.
- Ghi lại snapshot SKU trước khi xóa; lên lịch dọn ảnh qua worker sau commit. Không xóa lịch sử, SKU khác, cùng nhóm còn SKU, hay sửa tồn. Chỉ bật local/thử.

## Xuất danh sách hàng hóa

- `POST /api/v1/product-catalog/export` nhận `format` (`xlsx` hoặc `csv`) và `filters` theo bộ lọc danh mục. Cần phiên có quyền `product.view` và Origin hợp lệ. Không nhận danh sách cột tùy ý từ yêu cầu; API lấy cấu hình cột đã lưu và lọc tiếp theo quyền hiện tại. Bộ lọc hàng ngừng/NCC giữ quyền như danh mục.
- Xuất một dòng/SKU trên toàn bộ kết quả; không phụ thuộc số trang, cỡ trang hay vùng chọn. CSV UTF-8 BOM, XLSX một sheet với tiêu đề cố định, số và ngày đúng kiểu (giờ Việt Nam). Cột Hình ảnh ghi có/không có ảnh, không nhúng ảnh hay lộ URL lưu trữ; mã vạch giữ dạng văn bản trong XLSX.
- Không có kết quả hoặc vượt 50.000 SKU trả 422, không tải tệp rỗng hoặc tệp cắt bớt. Mỗi tệp tạo thành công ghi audit người xuất, loại tệp, bộ lọc, cột và số dòng. Chỉ bật local/thử, không thay đổi SKU hay tồn kho.

## Tồn kho và Thẻ kho

- `GET /api/v1/products/{id}/stock-balance-cost` chỉ dành cho Admin. Đọc giá vốn bình quân chính xác theo đơn vị cơ bản của kho đang hoạt động, không tính giá gộp nếu cấu hình kho không rõ. `null` là chưa biết, khác `0.000000`. Phản hồi không được lưu cache.
- `GET /api/v1/products/{id}/stock-ledger` trả tối đa 100 biến động đã ghi sổ của một SKU theo phiên bản số dư mới nhất trước, ID để phân xử. Nguồn phiếu nhập, kiểm kho và phiếu trả hàng nhập chỉ trả khi có quyền theo chứng từ; nguồn POS đã đối soát chỉ trên fixture và chỉ Admin. Dòng không đủ nguồn vẫn trả loại biến động, thời điểm và số lượng, không tạo liên kết giả. Chỉ Admin nhận trường giá vốn; phản hồi không được lưu cache.
- Migration 018 thêm chỉ mục tra cứu lịch sử đầy đủ; không ghi lại biến động hoặc số dư. Không mở giao dịch điều chỉnh giá vốn độc lập.

## Xuất Thẻ kho

- `POST /api/v1/products/{id}/stock-ledger/export` nhận `format` (`xlsx` hoặc `csv`), yêu cầu Origin hợp lệ và quyền `product.view` + `product.ledger.view`. SKU ngừng chỉ tải được khi có quyền xem SKU ngừng.
- Xuất toàn bộ biến động đã ghi sổ của một SKU, tối đa 50.000 dòng, cùng thứ tự và phạm vi quyền như Thẻ kho (màn hình vẫn chỉ trả 100 dòng mới nhất). Vượt giới hạn trả 422 EXPORT_ROW_LIMIT, không cắt dữ liệu. Mã phiếu và nhà cung cấp ngoài phạm vi chứng từ để trống. Chỉ Admin có cột giá vốn; trong XLSX, số vượt 15 chữ số có nghĩa được lưu dạng văn bản để không làm tròn. Thẻ kho chưa có biến động trả 422, không tạo tệp trắng.
- CSV UTF-8 BOM và Excel dùng chung bộ tạo tệp; tệp không lưu cache. Mỗi lượt xuất thành công có audit. Chỉ bật local/thử.

## Bảng giá phụ

- `GET /api/v1/price-lists?activeOnly=true` đọc bảng đang áp dụng và còn trong thời gian hiệu lực. Chỉ người có quyền xem hàng và giá bán mới đọc được. Admin tạo bảng bằng `POST /api/v1/price-lists`: tên không trùng, thời gian theo ISO có múi giờ, kết thúc sau bắt đầu. Bảng mới chưa áp dụng nếu không chọn. Công thức khởi tạo tùy chọn không tự thêm thành viên; chỉ Admin được xem cấu hình công thức.
- `GET /api/v1/products/{id}/special-prices` đọc giá riêng của SKU theo quyền. Khi lưu hàng hóa, `specialPrices` ghi giá theo cặp bảng + đơn vị đang dùng và Bán trực tiếp. Giá riêng `0` hợp lệ; ô trống không gửi và không gỡ giá đã lưu. Form **Xong** chỉ giữ nháp; chỉ **Lưu hàng hóa** mới gọi lệnh ghi.
- Ghi giá riêng cần cả quyền xem/sửa giá và quyền ghi hàng. API kiểm `expectedPriceVnd` đối với giá đã tải để tránh ghi đè thay đổi của người khác. Không cập nhật Giá bán chung, tồn, giá vốn hay chứng từ cũ. Chưa nối bảng phụ vào POS hoặc website.
- Admin dùng `POST /api/v1/price-lists/{id}/operations/preview` để xem số dòng và tối đa 25 dòng giá trước/sau của tập một SKU × đơn vị hoặc mọi trang theo bộ lọc. `action: add` chỉ thêm dòng chưa thuộc bảng theo công thức khởi tạo (hoặc giá chung mặc định); `action: formula` chỉ sửa giá thành viên hiện hữu, với bốn nguồn CURRENT/COST/LAST_RECEIPT/COMMON. Giá theo VND hoặc phần trăm, tính chính xác đến đồng (half-up). SKU ngừng kinh doanh không thuộc tập cập nhật.
- Gửi cùng `operation` và `token` ở `POST /api/v1/price-lists/{id}/operations/apply`. Máy chủ đọc lại nguồn giá, tập đích; thay đổi kể từ preview sẽ trả lỗi thay vì ghi giá sai. Cập nhật toàn bộ và audit trong một transaction, không ghi khi bất kỳ dòng nào lỗi. Không gỡ thành viên (D54).

- `GET /api/v1/price-list-matrix` chỉ Admin: danh sách theo SKU × đơn vị bán, mặc định 20 dòng, `pageSize` 10/20/50/100. `listId`/`categoryId` lặp lại để chọn nhiều; nhóm cha gồm nhóm con. `source=COST|LAST_RECEIPT` và `comparison=LT|LTE|EQ|GTE|GT` áp vào giá chung theo đơn vị bán; thiếu nguồn không khớp. Không trả giá vốn. `stock` dùng tồn cơ bản; giá riêng không tồn tại không được điền giá chung. `GET/PUT /api/v1/price-list-matrix/columns` chỉ Admin, lưu theo ID tài khoản; PUT kiểm Origin, không thay đổi giá hoặc tồn.

## Đơn vị quy đổi

- `GET /api/v1/products/{id}/units` đọc hệ số, trạng thái, Bán trực tiếp và dấu đã giao dịch. Chỉ trả giá bán khi có quyền xem giá.
- `unitSetup` đi cùng lệnh tạo hoặc sửa SKU. `baseDirectSale` chỉ đổi cờ của đơn vị cơ bản; không ngừng đơn vị cơ bản và không ghi đè giá chung từ đơn vị quy đổi. Mỗi dòng quy đổi có `unitId`, hệ số nguyên ≥ 2 khi thêm, và các thay đổi tùy chọn `salePriceVnd`, `active`, `directSale`. Bỏ trường thì giữ nguyên; `salePriceVnd: null` bỏ giá riêng, `0` là giá 0. Nhập giá riêng cần quyền sửa giá. Form có giá gợi ý bằng giá cơ bản nhân hệ số.
- Hệ số đã giao dịch trả 409 `UNIT_FACTOR_LOCKED` nếu đổi. Ngừng dùng đơn vị cũ rồi thêm đơn vị khác khi cần hệ số khác; phiếu cũ vẫn dùng bản chốt. Thay đổi đơn vị không ghi tồn.
- `GET /api/v1/products/{id}/receiving-units` cần quyền xem và tạo phiếu nhập. Trả đơn vị đang dùng cùng hệ số, không trả giá bán; **không** lọc theo Bán trực tiếp. Phiếu mới gửi `unitId` khi chọn đơn vị khác cơ bản, và tồn ghi theo số lượng đã quy về cơ bản.

## Ảnh hàng hóa

- `GET /api/v1/product-catalog?includePrimaryImage=true` kèm `primaryImageId` nếu SKU trên trang có ảnh đầu đã gắn. Bỏ tham số hoặc SKU không có ảnh thì không trả trường này. Không trả khóa kho tệp hoặc URL công khai. Cột **Hình ảnh** dùng tùy chọn của tài khoản; khi tắt cột, không yêu cầu trường này hay tải ảnh trong bảng.
- Danh mục và tệp ảnh đều cần quyền `product.view`. SKU ngừng kinh doanh và ảnh của SKU đó giữ nguyên kiểm tra `product.inactive.view`.

1. `POST /api/v1/product-image-uploads` nhận nội dung nhị phân (`application/octet-stream`) tối đa 2.097.152 byte. Server nhận biết PNG/JPEG/WebP tĩnh theo nội dung, không tin phần mở rộng. Cần `product.view` và quyền tạo hoặc sửa hàng; lệnh ghi kiểm Origin.
2. Gửi các ID ảnh đã tải theo thứ tự ở `imageIds` khi tạo/sửa SKU. Khi tạo nhiều biến thể, gửi ở từng dòng SKU; mỗi ID ảnh nháp chỉ được dùng một lần. Bỏ trường khi sửa thì giữ ảnh cũ; gửi mảng rỗng để bỏ toàn bộ liên kết ảnh. Một SKU tối đa 5 ảnh. Sao chép hàng không sao chép ảnh mặc định.
3. `GET /api/v1/products/{id}/images` đọc metadata; `GET /api/v1/product-images/{id}` đọc dữ liệu ảnh qua quyền xem hàng tương ứng. Không trả khóa S3. `DELETE /api/v1/product-image-uploads/{id}` chỉ bỏ ảnh nháp của tài khoản hiện tại.
4. Worker dọn ảnh bỏ hoặc ảnh nháp hết hạn sau một giờ; ghi DB thất bại không tạo liên kết ảnh. Kho đối tượng dùng chung adapter với PDF nhưng quyền S3 cần `PutObject`, `GetObject`, `DeleteObject` giới hạn vào prefix `product-images/*` cho ảnh. Không bật đọc công khai. Khi quay về phiên bản trước, giữ bảng cộng thêm của migration 016 nếu đã có metadata.

## Kiểm kho nháp (local/thử)

- `GET /api/v1/stocktake-products?q=...` chỉ dành cho phiên có cả `stocktake.view` và `stocktake.create`. Tìm mã/tên hoặc mã vạch, tối đa 30 SKU đã gán đơn vị cơ bản; SKU ngừng có cờ cảnh báo. Phản hồi gồm tồn đối chiếu và phiên bản kho, không trả giá vốn.
- `POST /api/v1/stocktakes` cần hai quyền trên và Origin hợp lệ. Nhận `requestId` dạng UUID, ghi chú và 1–100 SKU không trùng. `actual: null` là chưa kiểm; `actual: 0` là đã kiểm và không còn hàng. Chụp SKU/ĐVT/tồn/phiên bản ở kho đang hoạt động. Phiên bản không khớp trả 409, không lưu dở. Gửi lại cùng khóa và nội dung trả về cùng phiếu; không sinh mã, dòng hoặc audit thứ hai. Không ghi số dư hay thẻ kho.
- `GET /api/v1/stocktakes` và `GET /api/v1/stocktakes/{id}` cần `stocktake.view`, chỉ thấy phiếu do mình tạo/được giao nếu không có `stocktake.view.others`. SKU đã nằm trong phiếu không được xóa. Tạo SKU từ phiếu sử dụng form/API Hàng hóa và quyền tạo riêng; SKU đã lưu là độc lập với phiếu.
- Migration 019 thêm bảng và quyền. Giữ nguyên bản đã lưu khi quay về executable cũ; chỉ đảo migration khi không có phiếu. Không có sửa phiếu đã lưu, cân bằng, hủy, nhập Excel, in hoặc xuất phiếu trong đợt này.

### Cân bằng phiếu kiểm từ chặng 59

Admin gọi `POST /api/v1/stocktakes/{id}/balance-preview` với `expectedVersion` và giá vốn ban đầu nếu cần. Khi `canBalance` là true, gửi cùng dữ liệu đến `POST /api/v1/stocktakes/{id}/balance` kèm `previewToken` vừa nhận và `operationId` dạng UUID. Ba trường phiên bản, mã xem trước và mã thao tác bắt buộc cả với phiếu phiên bản 1. Thiếu trường trả 422. Nếu mất phản hồi, gửi lại nguyên nội dung và mã thao tác. Khi dữ liệu thay đổi, tải lại phiếu, kiểm lại tồn và xem trước lại trước khi xác nhận.

## Quản lý Staff

Chỉ Admin được truy cập. Mọi lệnh ghi cần Origin của Store và phiên hợp lệ. Không cấp quyền nghiệp vụ khi tạo tài khoản. Danh sách và chi tiết không trả mật khẩu hoặc ID Keycloak.

| API | Quy tắc |
|---|---|
| GET /api/v1/users/available-employees | Hồ sơ đang làm việc và chưa có tài khoản |
| POST /api/v1/users | Chọn đúng một trong employeeId hoặc displayName. Tên đăng nhập duy nhất, mật khẩu tạm buộc đổi. Trả 201 |
| PATCH /api/v1/users/{id} | Cập nhật tên, điện thoại và email trên hồ sơ liên kết. Dùng null để xóa thông tin liên lạc |
| POST /api/v1/users/{id}/status | active=false khóa Store và thu hồi phiên. Chỉ bật lại khi hồ sơ còn hoạt động |
| POST /api/v1/users/{id}/reset-password | Đặt mật khẩu tạm cho Staff đang hoạt động, thu hồi phiên |

Nếu nhận 503 STAFF_SYNC_FAILED lúc khóa, Store đã khóa tài khoản. Gửi lại cùng lệnh khóa để đồng bộ Keycloak. Khi mất phản hồi tạo tài khoản, kiểm tra cả hai hệ thống trước khi thử lại. Nếu chỉ có bản ghi bên Keycloak, đối soát bằng ID trước khi xử lý, không tự ghép theo tên.

## Mẫu và xem trước nhập XLSX phiếu nhập

- `GET /api/v1/receipt-import-template` tải mẫu riêng `NhapHang_Mau.xlsx` (một sheet Nhập hàng, sáu cột: Mã đơn vị hàng, Số lượng, Đơn giá, Loại giảm giá, Giá trị giảm giá, Ghi chú). Cần đồng thời `purchase.view` và `purchase.create`.
- Mã đơn vị cơ bản là SKU (văn bản để giữ số 0 đầu); mã đơn vị quy đổi là `SKU:UUID-đơn-vị` hiển thị cạnh kết quả tìm hàng. Mã được đối chiếu chính xác với SKU và đơn vị đang hoạt động; không tự sinh SKU.
- `POST /api/v1/receipt-import/preview` nhận tối đa 100 dòng JSON đã đọc từ XLSX, kèm số dòng vật lý (2–101); cần cùng hai quyền và Origin hợp lệ. Trả `items` và `errors`; có lỗi thì `items` rỗng, không ghi dữ liệu. Giá trống là `null`, 0 là chuỗi `"0"`; giảm giá là `AMOUNT` (VND) hoặc `PERCENT` (%).
- Trùng mã trong file bị từ chối, kể cả mã SKU cơ bản và alias SKU:UUID cơ bản. Khi trùng dòng đang có, UI cho chọn bỏ qua hoặc ghi đè, không cộng số lượng tự động. Chỉ áp vào form nháp; sau đó dùng API tạo/sửa phiếu workspace đã có và kiểm tra lại quyền, dữ liệu. Không hoàn thành phiếu trong luồng import.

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

1. Đọc [danh sách controller](../apps/server/src/bootstrap/controller.ts), [phương thức HTTP theo nghiệp vụ](../apps/server/src/bootstrap/controllers/) và schema trong từng module. Đối chiếu các nơi gọi client ở frontend.
2. Sửa `docs/openapi.yaml` cùng thay đổi đã được phép ở backend. Endpoint trong roadmap có thể mô tả trong đặc tả nghiệp vụ hoặc thiết kế trước khi có trong hợp đồng đang dùng.
3. Chạy `pnpm api:generate`, rà diff `packages/api-client/src/generated.ts`, rồi chạy `pnpm typecheck` và test phù hợp. CI kiểm tra file sinh lại khớp bản commit.

## Store-Origin (157 runtime; 156.2 contract)

The eight /api/v1/integration/origin paths have x-implementation-status: implemented. Runtime access requires both the environment flag and enabled integration settings/client; these are off by default. Their OAuth2 client_credentials scheme is separate from browser sessions; the example.invalid token URL is a placeholder for environment-specific Keycloak configuration. Do not use the browser client or expose a client secret. See [ARC-07](progress/arc-07-origin-draft.md) and ADR 0016.


## Quyền giao hàng và nhận trả (165.1)

- `shipment.view` (kèm `customer.sensitive.view`): đọc vận đơn, bộ lọc, hóa đơn giao trong phạm vi do mình lập/được phân công; `shipment.view.others` mở rộng phạm vi. Ngoài phạm vi trả 404.
- `shipment.create`: lập hóa đơn giao; giữ giảm đã chốt khi chuyển phiếu đặt; Staff không được nhập giảm giá mới.
- `GET /api/v1/delivery/payment-options`: cần `shipment.create` và `invoice.payment.collect`; chỉ trả ID/tên/loại và thông tin chọn tài khoản nhận, không trả số dư hoặc phiếu thu chi. Thu trước cần quyền thu tiền.
- `GET /api/v1/bookings`: người có `shipment.create` nhận thêm `canConvertDelivery`, `cashWarehouses` và `availableDepositVnd` để lập đơn giao từ phiếu đặt.
- `shipment.process`: chuyển trạng thái và nhận chuyển hoàn. Nhận trả tại quầy và hàng đã giao cần `sales_return.create`, xem cần `sales_return.view` và phạm vi hóa đơn tương ứng. Bộ lọc `pendingRefund=true` thể hiện phần còn phải hoàn.
- In hóa đơn giao, vận đơn, phiếu trả cần `invoice.print` và quyền xem chứng từ nguồn. Mỗi lần tải lại kiểm quyền; Staff không nhận dữ liệu giá vốn, quỹ/phiếu thu chi hoặc khoản hãng nợ từ API danh sách/chi tiết.
- COD, ghi hãng nợ, hoàn tiền, hủy đơn giao, phân phụ trách, sửa người bán, thiết lập/tổng quan và xuất vận đơn/phiếu trả vẫn Admin-only.

## Báo cáo chặng 173

`POST /api/v1/reports/snapshots` mở BOOKING_GOODS, CUSTOMER_SALES/PROFIT/DEBT/GOODS, SUPPLIER_PURCHASES/DEBT/GOODS, EMPLOYEE_SALES/PROFIT/GOODS chỉ ADMIN; kiểm Origin trước đọc dữ liệu. `GET /api/v1/reports/filter-options?report=<mode>` cũng chỉ Admin cho các mode mới. Dữ liệu xem và xuất/in lấy cùng snapshot, không tạo chứng từ. Bộ lọc ngày dự kiến giao chỉ khớp vận đơn có ngày đã ghi nhận. Các cổng cũ giữ nguyên.

## Đổi hàng và Trả nhanh (174)
- GET /api/v1/sales-returns/exchange-options, exchange-items, exchange-source và POST exchange-preview: quyền xem/tạo phiếu trả, phạm vi hóa đơn nguồn; không ghi tiền/kho, không trả số dư quỹ. Giao hàng cần quyền xem vận đơn và đối soát COD.
- POST /api/v1/sales-returns/exchange: cùng quyền; không bán thiếu, một nguồn, một hóa đơn mới, xác nhận Origin; Staff không chọn quỹ hoàn, phần dư chờ Admin.
- POST /api/v1/sales-returns/exchanges/{id}/refund và POST /api/v1/sales-returns/quick: chỉ Admin, Origin hợp lệ, idempotency; hóa đơn đổi truy vết nguồn thực thu, Trả nhanh không cấn nợ.

### Chặng 176 — Phiếu đặt linh hoạt

- 'GET /api/v1/bookings/price-lists': các bảng giá đang hoạt động, chỉ ID/tên; cần quyền lập/xem phiếu đặt, xem hàng và giá bán.
- 'POST /api/v1/bookings/merge': phiếu thủ công cùng khách, mở và chưa từng lập hóa đơn; xác nhận ID phiếu chính và phiên bản từng nguồn. Staff chỉ phiếu mình tạo, không lịch sử cọc; Admin xử lý nguồn có cọc. Không thu/chi quỹ khi gộp.
- 'POST /api/v1/bookings/{id}/finish': kết thúc phiếu không giao, lý do và phiên bản bắt buộc. Quyền Staff như trên; cọc thật còn dư chờ Admin hoàn.
- 'PATCH /api/v1/bookings/{id}/booked-date': Admin, ngày nghiệp vụ Việt Nam không tương lai, không đổi thời gian giao dịch hay ngày lập.
- POS/giao hàng chấp nhận nhiều dòng SKU/đơn vị nếu từng dòng có ID giỏ riêng; giá sửa chỉ Admin, lưu giá gốc và giá thực bán. Chuyển phiếu đặt dùng ID dòng bất biến; giao thiếu yêu cầu lý do kết thúc phần chưa giao.

### Nhập hồ sơ khách hàng / nhà cung cấp (177.1–177.2)

- ADMIN: `GET /api/v1/{customers|suppliers}/import-template`; `POST /api/v1/{customers|suppliers}/import/preview`, `POST /api/v1/{customers|suppliers}/import/commit` (kiểm Origin, module goods đối với NCC). Tối đa 1.000 dòng, số dòng XLSX vật lý, cột văn bản giữ số 0 đầu. Preview không ghi, commit xác nhận fingerprint và requestId; revalidate toàn bộ; lỗi dòng/cột thì không tạo hồ sơ nào. Chỉ thêm mới; mã trống cấp tự động, mã/SĐT trùng chặn, cột công nợ NCC đã nhận diện bị bỏ qua. Không ghi tiền, tồn hay nợ.

## Chặng 178 – xác thực lại và khóa sổ

| API | Quyền | Ghi chú |
|---|---|---|
| POST /api/v1/reauth, /api/v1/reauth/status | Đã đăng nhập; Origin hợp lệ | Keycloak OIDC, không nhận mật khẩu; proof một lần đúng phiên/phạm vi. |
| GET/PATCH /api/v1/settings/period-lock | Admin; PATCH Origin | CAS; tắt/lùi cần x-mya-reauth, lý do; mã 428 nếu cần xác thực. |

| GET/PATCH /api/v1/settings/export-security | Admin; PATCH Origin | CAS, bật cần client native/export events; bật hoặc tắt đều cần grant security:export; mặc định tắt. |
| GET/PUT /api/v1/security/staff-mfa | Admin; PUT Origin + grant security:mfa | Chính sách Staff, trạng thái syncPending; không nhận OTP/mật khẩu từ Store. |
| GET /api/v1/users/{id}/security | Admin | Chỉ trạng thái OTP/recovery, không trả mã. |
| POST /api/v1/users/{id}/reset-mfa, /logout-everywhere | Admin + Origin + grant riêng theo ID | Thu hồi phiên Store/Keycloak; lỗi đồng bộ fail closed. |

Khi bật xác thực xuất, 16 thao tác trong `docs/progress/stage-178-export-security.md` yêu cầu grant một lần; 428 REAUTH_REQUIRED, 429 EXPORT_REAUTH_LOCKED. In và mẫu trắng không bị ảnh hưởng. Không thêm quyền mới.
