# ADR 0011 · Các thao tác Hàng hóa đang hoãn

**Trạng thái** · Đã chốt ngày 12/12/2026 (việc PM-11 trong lịch dự án), người quyết định: chủ dự án. Thay thế PRD-DEC-66 cho các mục được mở.

## Bối cảnh

PRD-DEC-66 đang hoãn các thao tác Xóa, Ngừng/Kích hoạt lại, In tem mã, thao tác hàng loạt và Import/Xuất danh sách (HH37–HH40). Các quy tắc sau đã chốt và đang dựa vào trạng thái "đang kinh doanh" của SKU:

- quy tắc bán ở ADR 0008 (DEC-PINFO-003);
- quy tắc hiển thị trên website;
- nguyên tắc giữ lịch sử khi chuyển trạng thái (DEC-21/22).

## Quyết định

| Thao tác | Quyết định |
|---|---|
| Ngừng kinh doanh / Kinh doanh trở lại (HH38) | **Mở** |
| Xóa hàng hóa (HH37) | **Mở**, chỉ cho SKU chưa có giao dịch |
| In tem mã (HH39) | **Hoãn** sau go-live |
| Thao tác hàng loạt (HH39) | **Mở** riêng Ngừng/Kích hoạt cho nhiều dòng đã chọn |
| Xuất danh sách (HH40) | **Mở** Xuất Excel |
| Import danh sách (HH40) | **Hoãn**; dữ liệu ban đầu đi qua script cutover |

### Ngừng kinh doanh / Kinh doanh trở lại

- Người thao tác: Admin và Staff có quyền sửa hàng hóa. Có hộp xác nhận. Ghi audit trước/sau.
- SKU ngừng kinh doanh:
  - Giữ nguyên tồn, giá vốn và lịch sử.
  - Không còn xuất hiện ở các chỗ sau: màn bán (POS, Đặt hàng, Hóa đơn), kết quả tìm khi lập chứng từ bán mới, và website. Origin ẩn SKU khi đồng bộ.
  - Vẫn dùng được trong Nhập hàng, Trả hàng nhập, Kiểm kho, Trả hàng bán, kèm cảnh báo "Ngừng kinh doanh".
- Chứng từ đang mở có SKU này (phiếu đặt, hóa đơn chưa giao) vẫn xử lý tiếp. Trên dòng có cảnh báo.
- Ngừng một Product nhóm thì ngừng mọi SKU con. Kích hoạt nhóm thì kích hoạt mọi SKU con. Thao tác trên từng SKU chỉ tác động SKU đó.
- Danh sách mặc định lọc "Đang kinh doanh" (HH10).

### Xóa hàng hóa

- Người thao tác: chỉ Admin.
- Chỉ xóa được SKU thỏa cả ba điều kiện:
  - chưa từng có trên dòng của bất kỳ chứng từ nào, kể cả phiếu tạm và phiếu đã hủy;
  - không có biến động kho;
  - tồn bằng 0.
- Xóa hẳn (hard delete) trong một giao dịch và ghi audit có snapshot SKU.
- Ảnh trên S3 được dọn theo job.
- Nếu Product không còn SKU nào thì xóa cả Product.
- SKU không đủ điều kiện xóa: nút Xóa bị vô hiệu kèm lý do, và gợi ý dùng Ngừng kinh doanh. API trả 409.

### Thao tác hàng loạt

- Chọn nhiều dòng trên trang hiện tại, sau đó Ngừng hoặc Kích hoạt tất cả.
- Chạy trong một giao dịch, tối đa 100 SKU mỗi lần.
- Có kết quả "đã đổi / bỏ qua vì đã ở trạng thái đó".
- Không có xóa hàng loạt.

### Xuất Excel

- Xuất toàn bộ kết quả của bộ lọc hiện tại, theo cột đang hiển thị.
- Cột giá vốn chỉ có khi người xuất có quyền xem giá vốn.
- Dùng Common Export (mẫu chốt ở PM-12), có chống formula injection (SEC-03).

## Hệ quả

- PRD-AC-53 đổi cho các mục được mở: Xóa (có điều kiện), Ngừng/Kích hoạt và Xuất phải chạy thật. In tem và Import vẫn không khả dụng ở UI và API.
- Lịch thêm việc backend và frontend cho các thao tác được mở.
