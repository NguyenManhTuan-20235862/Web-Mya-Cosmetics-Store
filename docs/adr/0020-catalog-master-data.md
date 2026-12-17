# ADR 0020 · Dữ liệu danh mục hàng hóa

**Trạng thái** · Chủ shop duyệt ARC-02 ngày 12/12/2026. HH07 chọn nhóm cha gồm cả nhóm con. “Chọn tất cả” lấy các nhóm khớp nội dung tìm kiếm, hoặc toàn cây khi ô tìm kiếm trống.

## Mô hình đã duyệt

Hiện `products.id` là ID của **SKU** và được dùng trong tồn kho, thẻ kho và dòng phiếu nhập. `product_groups` gom các SKU biến thể thành một **Product** để hiển thị và phân trang. SKU chưa có `product_group_id` tự hiển thị thành một hàng đơn. **Nhóm hàng** là cây phân loại riêng mà Origin dùng làm danh mục website. [ADR 0008](0008-product-info-tab.md) yêu cầu Tên hàng, Nhóm hàng và Đơn vị cơ bản khi lưu hàng mới. Loại hàng nằm ngoài phạm vi.

```mermaid
erDiagram
    CATEGORIES |o--o{ CATEGORIES : "nhóm cha"
    CATEGORIES |o--o{ SKUS : "phân loại"
    BRANDS |o--o{ SKUS : "thương hiệu"
    PRODUCTS |o--o{ SKUS : "gom biến thể"
    UNITS |o--o{ SKUS : "đơn vị cơ bản"
    SKUS ||--o{ PRODUCT_SUPPLIERS : "nguồn nhập"
    SUPPLIERS ||--o{ PRODUCT_SUPPLIERS : "cung cấp"
    WAREHOUSES ||--o{ LOCATIONS : "bố trí"
    SKUS ||--o{ PRODUCT_LOCATIONS : "đặt tại"
    LOCATIONS ||--o{ PRODUCT_LOCATIONS : "chứa"
    SUPPLIERS |o--o{ PURCHASE_RECEIPTS : "tham chiếu NCC"
    SKUS ||--o{ PURCHASE_RECEIPT_LINES : "mã hàng nhập"
    SKUS ||--o{ PRODUCT_UNITS : "đơn vị trên SKU"
    UNITS ||--o{ PRODUCT_UNITS : "tên đơn vị"
    SKUS ||--o{ PRODUCT_IMAGES : "ảnh theo thứ tự"
```

- Lưu `category_id`, `brand_id` và `weight_grams` trên SKU. Thương hiệu và trọng lượng là tùy chọn. Đổi kg sang gram bằng số học thập phân chính xác, từ chối giá trị âm, vượt miền số nguyên hoặc tạo phần lẻ gram. SKU cũ giữ Nhóm hàng hoặc Đơn vị cơ bản rỗng đến khi được rà soát. BE-05 bắt buộc các trường đã chốt đối với luồng tạo mới. Phép sửa trường chung cho cả Product chỉ áp dụng theo danh sách trường được duyệt và trong một giao dịch.
- `categories` dùng `parent_id` tự tham chiếu và thứ tự trong nhóm anh em. Chuẩn hóa tên bằng trim, gộp khoảng trắng và so sánh không phân biệt hoa thường, giữ dấu tiếng Việt. Chặn tên trùng cùng cha, kể cả ở gốc, bằng ràng buộc duy nhất trong DB. Tạo, chuyển cha và xóa đi qua cùng khóa giao dịch cho cây. Sau khi lấy khóa, kiểm tra cha mới bằng truy vấn tổ tiên để chặn tự trỏ và chu trình, kể cả hai lượt chuyển cha đồng thời. FK `RESTRICT` chặn xóa nhóm còn con hoặc SKU ngay khi ghi. Chặn xóa thương hiệu hoặc vị trí đang dùng tương tự.
- `product_suppliers` và `product_locations` có khóa duy nhất theo cặp. Vị trí thuộc kho, tên duy nhất trong kho. Thuộc tính biến thể và quy tắc duy nhất của SKU/barcode hiện có tiếp tục áp dụng. Lọc nhóm hàng gồm các nhóm con. OR trong từng nhóm tiêu chí, AND giữa các nhóm trên cùng SKU trước khi gom Product và phân trang. Dùng `EXISTS` cho quan hệ nhiều-nhiều để giữ mỗi SKU đúng một lần trong số đếm và hàng tổng.

## Đổi tên và bảo toàn chứng từ

- Dùng tên nghiệp vụ `SKU`, `Product`, `Category` trong thiết kế và biến mới. DB-03 giữ tên vật lý `products` (SKU), `product_groups` (Product) để API/worker cũ tiếp tục chạy. Tên đích vật lý là `skus` và `products`. Nếu thực hiện đổi tên vật lý sau này, lập migration riêng, kiểm tra phụ thuộc SQL, dừng tiến trình dùng tên cũ trong cửa sổ cắt chuyển, rồi triển khai API/worker đồng bộ. Diễn tập rollback bằng đổi tên ngược trước khi khởi động phiên bản cũ. Không đổi UUID và nghĩa của `productId`, `groupId`, các route `/api/v1/products`, `/api/v1/product-groups`, `/api/v1/product-catalog` hay hình dạng bộ chọn SKU khi nhập. Trường danh mục mới bổ sung theo hợp đồng OpenAPI, sinh lại client và kiểm thử caller cũ.
- `suppliers` do `parties` sở hữu. DB-03 thêm `purchase_receipts.supplier_id` nullable, giữ `supplier_name` làm tên đã ghi trên phiếu. Lập danh sách giá trị cũ, chuẩn hóa tên theo quy tắc trên rồi duyệt ánh xạ trước khi nhập. Tên rỗng hoặc một khóa có nhiều cách viết mà chưa xác minh cùng NCC phải vào danh sách ngoại lệ. Backfill ID theo bảng ánh xạ đã duyệt, chạy lại cho cùng kết quả và kiểm số phiếu khớp, chưa khớp, đã bỏ qua. Từ phiếu hoàn thành có NCC xác định, thêm cặp SKU/NCC một lần. Phiếu nháp chỉ được liên kết NCC, chưa suy ra quan hệ SKU/NCC. Với phiếu mới, use case hoàn thành ghi quan hệ trong cùng giao dịch và giữ khả năng chỉnh tay theo ADR 0008.
- Không cập nhật tên trên phiếu đã hoàn thành khi đổi tên NCC, SKU hay đơn vị. Giữ `sku_snapshot`, `name_snapshot`, `supplier_name`, `documents.snapshot`, ID, trạng thái và checksum PDF. Phiếu lịch sử đọc từ snapshot như hiện nay. Khi phiên bản cũ còn có thể tạo phiếu chỉ với `supplier_name`, chạy đối soát lại sau cắt chuyển để bắt các phiếu chưa có `supplier_id`. Chỉ xem xét siết tính bắt buộc sau khi xử lý ngoại lệ và hết cửa sổ rollback.

## Đơn vị, ảnh và quyền

- DB-04 thêm `product_units` theo [ADR 0007](0007-conversion-units.md). Ghép SKU với đơn vị có sẵn. Một dòng hệ số 1 khớp `products.base_unit_id` nếu SKU đã gán đơn vị cơ bản, các dòng quy đổi có hệ số nguyên ≥ 2. Hai giá trị đơn vị cơ bản luôn đồng bộ trong cùng giao dịch. Đơn vị có cờ bán trực tiếp mặc định bật, trạng thái sử dụng và giá có thể sửa, giá gợi ý bằng giá cơ bản nhân hệ số. Đơn vị quy đổi không mang mã/barcode riêng. Khóa bản ghi đơn vị khi hoàn thành chứng từ và khi sửa hệ số để chặn tranh chấp. Sau giao dịch đầu tiên, muốn đổi hệ số thì ngừng đơn vị cũ và thêm đơn vị mới.
- Dòng chứng từ mới lưu `product_id` → `products.id` (SKU), `unit_id` → `units.id`, tên đơn vị, `unit_factor`, `quantity` và `quantity_base = quantity × unit_factor` tại thời điểm chốt. Kiểm cặp `(product_id, unit_id)` trong `product_units` và kiểm tràn miền trước khi ghi. [ARC-01 · Inventory ledger](0019-inventory-ledger.md) dùng SKU ID và lượng theo đơn vị cơ bản cho tồn, giá vốn và thẻ kho. `quantity` của dòng cũ vốn là lượng cơ bản để đối soát, còn tên đơn vị lịch sử có thể chưa được ghi. Chứng từ đã chốt tiếp tục đọc snapshot cũ. Website dùng đơn vị cơ bản.
- Ảnh thuộc SKU. BE-05 quản lý metadata gồm khóa đối tượng S3, kiểu ảnh, số byte và thứ tự. Tối đa 5 ảnh, mỗi ảnh ≤ 2 MB. Kiểm loại theo nội dung, giới hạn kích thước và quyền ở API. Chỉ lưu liên kết khi đối tượng đã sẵn sàng, dọn tệp không liên kết khi ghi DB lỗi. S3 dùng bucket riêng tư qua adapter hiện có.
- Staff có quyền tạo hoặc sửa hàng được tạo nhanh nhóm hàng, thương hiệu, vị trí. Chỉnh sửa, chuyển cha và xóa các danh mục này do Admin thực hiện trong Thiết lập Hàng hóa. Kiểm quyền và Origin ở API ghi, ghi audit trước/sau cho thay đổi cấu hình. Giữ quyền đọc phiếu/PDF hiện tại cho tới khi thay bằng ARC-03. Quyền quản lý NCC theo module `parties`.

## Bàn giao và đối soát

| Hạng mục | Phạm vi |
|---|---|
| DB-03 | Bảng cây nhóm, thương hiệu, NCC, vị trí, bảng liên kết, trường trọng lượng, FK và backfill có đối soát `supplier_name`. Giữ tương thích schema với API/worker cũ. |
| DB-04 / BE-06 | Schema và API đơn vị quy đổi, khóa hệ số và snapshot dòng chứng từ. |
| BE-04 | API Thiết lập cho cây nhóm, thương hiệu, vị trí, quyền tạo nhanh và audit. |
| BE-05 | API Hàng hóa với validation, bộ lọc, upload ảnh, mã tự sinh theo ADR 0009 và cập nhật nhóm theo danh sách trường đã duyệt. |

1. Sao lưu PostgreSQL trước migration và phục hồi thử vào DB riêng `_test`. Chạy DB-03 trên bản phục hồi, kiểm lại khi chạy backfill lần hai. Fixture bao gồm nhiều phiếu của cùng NCC, tên khác hoa thường/khoảng trắng, tên rỗng, tên cần phân giải và một phiếu nháp. Đối chiếu danh sách ngoại lệ với PM trước khi dùng trên dữ liệu thật.
2. So sánh trước–sau số và ID SKU, số dư theo SKU/kho, dòng thẻ kho, phiếu, snapshot và checksum PDF. Kiểm phiếu cũ trỏ đúng NCC, đổi tên NCC rồi mở lại phiếu và PDF, thử luồng nhập từ bộ chọn cũ. Các điểm tựa hồi quy là `tests/integration/product-catalog.test.ts`, `tests/integration/receipt-history-http.test.ts` và `tests/e2e/receiving.spec.ts`.
3. Kiểm PostgreSQL với trùng tên ở gốc và cùng cha, cùng tên khác cha, tạo vòng qua hai giao dịch, xóa nhóm còn con hoặc còn SKU và trùng cặp liên kết. Kiểm quyền gọi API trực tiếp, tổ hợp bộ lọc mà hai SKU anh em chỉ khớp từng phần, bộ lọc cây có nhóm con và tính tổng qua nhiều trang. DB-04 kiểm hệ số 1/2, khóa sửa sau giao dịch, snapshot sau đổi tên và số dư đúng một lần theo ARC-01.
4. Phát hành DDL cộng thêm trước API/web, giữ schema mới khi quay về cặp API/web/worker tương thích trước đó và giữ job migration ở bản nhận biết schema mới. Nếu backfill nối nhầm NCC, dừng ghi liên quan và sửa các liên kết theo bảng ánh xạ đã duyệt. Chỉ phục hồi backup/PITR khi đã khoanh vùng mất dữ liệu, có phương án phát lại và đối soát giao dịch phát sinh sau mốc phục hồi.
