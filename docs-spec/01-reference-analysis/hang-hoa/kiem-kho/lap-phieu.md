# Phân tích tham chiếu — Lập phiếu kiểm kho

> **Lưu ý:** Tài liệu quan sát 9 ảnh, chưa phải bản chốt. Xem [SCR-IC-002 v1.0](../../../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md).

Tài liệu ghi nhận chín ảnh tham chiếu và các quyết định còn mở của Mya. Điểm vào là **+ Kiểm kho** từ [Danh sách phiếu](danh-sach-phieu.md).

## Ảnh 1–3 — Màn lập phiếu và bảng kiểm

| Vùng | Quan sát từ ảnh |
|---|---|
| Màn hình ban đầu | Có nút quay lại, thanh tìm hàng theo mã hoặc tên (F3), nút chọn nhóm và dấu cộng. Bảng rỗng có liên kết tải file Excel mẫu và nút **Chọn file dữ liệu**. Thanh công cụ có bốn biểu tượng, gồm máy in và mắt. Hành vi từng nút chưa được xác nhận. |
| Thông tin phiếu | Hiển thị người lập, ngày giờ, ô **Mã phiếu tự động**, trạng thái **Phiếu tạm**, tổng số lượng thực tế, ghi chú, **Kiểm gần đây**, **Lưu tạm** và **Hoàn thành**. Ảnh có nút ở ranh giới hai vùng. Chưa rõ ngày giờ, mã phiếu có sửa được và nút đó thu gọn vùng nào. |
| Bảng hàng | Có bốn tab đếm dòng **Tất cả**, **Khớp**, **Lệch**, **Chưa kiểm**. Các cột gồm STT, mã hàng, tên hàng, ĐVT, tồn kho, thực tế, SL lệch và giá trị lệch. Dòng có nút xóa, ô nhập thực tế và một biểu tượng ở cuối chưa rõ tác dụng. |
| Ví dụ | Hai dòng đều có thực tế 1 nên tổng thực tế là 2. Tồn −72 và 0 tương ứng lệch +73 và +1. Giá trị lệch hiển thị lần lượt 1.606.000 và 275.000 đồng. Ảnh chưa xác định nguồn đơn giá của các số này. |

Đề xuất để ô **Thực tế** trống khi mới thêm SKU. Giá trị trống thuộc **Chưa kiểm**, còn nhập 0 là một kết quả kiểm hợp lệ. Với dòng đã đếm, **SL lệch = Thực tế − Tồn đối chiếu**. Kết quả bằng 0 thuộc **Khớp**, khác 0 thuộc **Lệch**. Chưa xác định thao tác khiến số thực tế bằng 1 trong ảnh, cách xử lý khi chọn lại cùng SKU và ý nghĩa nghiệp vụ của vùng **Kiểm gần đây**.

## Ảnh 4–6 — Tìm và thêm hàng

- **Ảnh 4** hiển thị danh sách gợi ý ngay dưới ô tìm. Mỗi mục có **ảnh thu nhỏ, tên hàng kèm biến thể/quy cách nếu có, mã SKU, giá, tồn và số khách đặt**. Có ví dụ tồn âm. Nhãn **Giá** và **Khách đặt** cần định nghĩa nguồn dữ liệu và quyền xem tại Mya. Ô gợi ý chưa có dữ liệu cần trạng thái rõ ràng, giữ giá trị 0 cho dữ liệu đã biết bằng 0.
- **Ảnh 5** xác nhận biểu tượng lưới là **Chọn nhóm hàng**. Chưa có ảnh sau khi bấm để biết nhóm dùng lọc danh sách gợi ý hay chọn hàng hàng loạt.
- **Ảnh 6** là dấu cộng **Tạo hàng hóa**. Đề xuất mở lại form danh mục dùng chung theo quyền tạo hàng, giữ nội dung phiếu đang nhập và cho phép chọn SKU sau khi tạo thành công.

## Ảnh 7–9 — Form tạo hàng hóa

| Ảnh | Nội dung quan sát |
|---|---|
| 7 | Tab **Thông tin** có mã hàng với gợi ý tự động, mã vạch, tên và nhóm hàng bắt buộc, thương hiệu, ảnh (tham chiếu ghi tối đa 2 MB/ảnh), giá bán, tồn kho hiển thị 0, định mức thấp/cao, vị trí và trọng lượng. Có lối tạo mới nhóm, thương hiệu và vị trí. |
| 8 | Có đơn vị cơ bản, giá bán, tùy chọn **Bán trực tiếp**, thêm đơn vị quy đổi và thêm thuộc tính như màu sắc, dung tích. |
| 9 | Tab **Mô tả** có trình soạn nội dung định dạng và trường **Mẫu ghi chú (hóa đơn, đặt hàng)**. Footer form có **Bán trực tiếp**, **Bỏ qua**, **Lưu & Tạo thêm hàng** và **Lưu**. |

Mya hiện có hộp thoại tạo hàng trong module **Danh sách hàng hóa**, với các trường đã đối chiếu như mã SKU và tên hàng. Các trường nâng cao trong ảnh là đầu vào phân tích của module Danh sách hàng hóa. Cần xác nhận tập trường hỗ trợ trước khi mở rộng form. Tạo SKU qua danh mục và ghi số đếm qua phiếu kiểm là hai thao tác nghiệp vụ riêng.

## Đối chiếu quy tắc Mya

- Phiếu tạm lưu để kiểm tiếp. Khi hoàn thành, đối chiếu lại biến động tồn kể từ lúc lấy snapshot và yêu cầu xử lý xung đột nếu có. Chỉ module tồn kho ghi biến động trong transaction. Yêu cầu hoàn thành lặp lại chỉ được áp dụng số lượng điều chỉnh một lần.
- Cần chốt quyền lưu và cân bằng, điều kiện hoàn thành khi còn dòng chưa kiểm, nguồn giá tính lệch, và cách xử lý nếu thay đổi tồn trong lúc đếm. Giá hiển thị trong gợi ý tìm hàng chưa đủ căn cứ làm đơn giá tính lệch.

## Thông tin cần bổ sung

1. Ảnh hoặc mô tả khi chọn một SKU, chọn lại SKU đã có và khi bấm **Chọn nhóm hàng**.
2. Kết quả bấm **Lưu tạm** và **Hoàn thành**, đặc biệt nếu phiếu còn dòng chưa đếm. Nếu có hộp xác nhận, cần nội dung và các lựa chọn.
3. Phạm vi bản đầu cho nhập Excel, tạo hàng ngay trong phiếu, **Kiểm gần đây**, các biểu tượng thanh công cụ và biểu tượng cuối dòng. Nếu giữ Excel, cần file mẫu hoặc danh sách cột.
4. Cách tính **Giá trị lệch** và hành vi sau khi bấm **Lưu** trong form tạo hàng, bao gồm có tự đưa SKU mới vào phiếu hay không.


## Cập nhật quyết định

Các đoạn chưa xác định ở phần quan sát là lịch sử phân tích ảnh, không ghi đè [SCR-IC-002 v1.0](../../../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md). Quyết định 21–25 đã chốt công thức ròng, định giá, contract XLSX, cấm hủy BALANCED và baseline có điều kiện. 05/19 còn chờ nguồn/ảnh.
