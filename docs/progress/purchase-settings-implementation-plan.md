# Thiết lập Mua hàng · Chặng 67–69

Mốc rà soát: main 1e8f783. Đã triển khai và kiểm thử cục bộ Chặng 68–69; chưa nghiệm thu bởi chủ shop.

## Nguồn quyết định và hiện trạng

- [ADR 0015](../adr/0015-settings-pending-disposition.md): PUR:P01–P07 phải ẩn trên UI, kết quả tìm kiếm và không có endpoint. Quyết định này thắng chữ Pending trong [SCR-SETTINGS-PURCHASE-001](../../docs-spec/02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md).
- [ADR 0010](../adr/0010-cost-contract.md): không cộng chi phí nhập ngoài tiền hàng vào giá vốn. Không tự sinh phiếu Sổ quỹ hay ghi công nợ từ trang thiết lập.
- Chỉ Admin truy cập được `/settings/purchase`. Thiết lập Hàng hóa và Mua hàng dùng chung danh sách trang cho thanh bên và ô tìm kiếm. Các liên kết tới từng mục trong trang Hàng hóa chỉ hiện khi tìm trên trang đó.
- [OpenAPI](../openapi.yaml) và `apps/server/src/bootstrap/controller.ts` có API Nhà cung cấp, Nhập hàng và Trả hàng nhập; không có API thiết lập chi phí nhập hay API Thiết lập Mua hàng. Đặc tả không nêu cấu hình Mua hàng nào được phép ghi trong đợt này.

## Checklist và phạm vi

- [x] **67 · Rà soát:** phân loại 35 quyết định và 7 mục ẩn theo bảng dưới, đối chiếu các route và hợp đồng API hiện có.
- [x] **68 · FE-28:** thêm trang chỉ đọc ở Thiết lập → Mua hàng cho Admin, tái sử dụng khung điều hướng hiện có. Gắn lối vào dành cho Admin từ trang danh sách Nhà cung cấp, Nhập hàng và Trả hàng nhập. Staff có quyền nghiệp vụ vẫn dùng các màn đó nhưng không thấy nút và không vào được trang thiết lập bằng URL trực tiếp. Không thêm form, nút lưu, dữ liệu giả hay menu nghiệp vụ thứ tư.
- [x] **68 · Xác định phạm vi BE-31 (không triển khai API):** ghi nhận không có API cấu hình cần triển khai trong phạm vi hiện tại. Không dựng endpoint giả, endpoint cho chi phí nhập, migration hay kho cấu hình riêng. Không đánh dấu BE-31 hoàn thành triển khai; cập nhật lịch sau khi chốt cách ghi nhận phạm vi.
- [x] **69 · TEST-10 (phần Mua hàng):** kiểm Admin/Staff/khách chưa đăng nhập; kiểm ba liên kết và URL trực tiếp; kiểm UI và hợp đồng/route không có chức năng bị ẩn. Đối chiếu dữ liệu trước/sau khi mở trang; chạy hồi quy local với dữ liệu thử trên Nhập hàng, Trả hàng nhập, tồn, giá vốn, công nợ, bút toán Sổ quỹ đang được hỗ trợ và snapshot chứng từ. Không đóng toàn bộ TEST-10 hay coi hồi quy local là UAT.

| Phạm vi đặc tả | Cách xử lý |
| --- | --- |
| 01–04 | Admin mở từ thanh bên, kết quả tìm kiếm hoặc ba màn nghiệp vụ. Tìm có dấu và không dấu, chỉ hiện các mục đã bật. |
| 05–10 | Giữ NCC/công nợ tập trung. Không bật theo chi nhánh, Đặt hàng nhập, Mua dịch vụ hoặc dịch vụ tham chiếu. |
| 11–20, PUR:P01–P07 | Không hiện nút bật, loại chi phí hay trường chi phí phiếu nhập. Không phân bổ, ghi nợ, sinh phiếu chi hay bổ sung endpoint. Giữ nghiệp vụ Sổ quỹ theo phạm vi vốn có; không bật hoàn tiền NCC. |
| 21–28 | Giữ nguyên WAC, giá nhập cuối, chặn trả vượt tồn hoặc vượt lượng còn trả, công nợ và Sổ quỹ. Không sửa phiếu cũ. Cấn trừ công nợ không sinh dòng tiền. |
| 29–35 | Admin-only cho Thiết lập; không có lệnh ghi để audit thay đổi cấu hình. Dùng nguồn nghiệp vụ hiện có, không phát sinh ghi dữ liệu khi xem trang. |

Nhánh `feature/store-purchase-settings`: một commit cho mỗi chặng và một PR cho cụm khi đủ bằng chứng. Không deploy hay tác động dữ liệu thật.
