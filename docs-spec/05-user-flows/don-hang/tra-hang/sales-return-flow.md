# Luồng Trả hàng bán — RET-001

## Danh sách (đã xác nhận)
1. Vào Đơn hàng → Trả hàng; kiểm quyền xem, tải tập lọc mặc định.
2. Đổi lọc, tìm kiếm, phân trang; giữ điều kiện thu gọn; selection reset khi đổi lọc/tìm. Sao và cấu hình cột chỉ theo tài khoản.
3. Mở một dòng → Thông tin / Lịch sử thanh toán. Link khách, SKU, hóa đơn, chứng từ kiểm quyền; đóng dòng cũ khi mở dòng khác.
4. Xuất theo lựa chọn hoặc toàn tập lọc; kiểm quyền dữ liệu. Sửa trường hợp lệ → audit; lỗi không sửa dữ liệu cũ. In/mẫu và hủy nguy hiểm còn Pending.

## Hợp đồng tương lai RET-002 (không phải giao diện đã quan sát)
1. Chọn hóa đơn nguồn đủ điều kiện, xác thực từng dòng bán và lượng đã trả, giữ UOM/giá/cost lịch sử; chỉ cho lượng hợp lệ. Phiếu đang lập không nhập kho.
2. Xác nhận giá trị trả theo giá bán ròng gốc; phí, VAT, COD chưa chốt thì không áp dụng giả định. Chỉ ghi nhận hàng nhận đủ điều kiện và đã thực xuất; hàng hỏng xử lý riêng Pending.
3. Tách sự kiện nhận hàng, cấn nợ gốc, nghĩa vụ hoàn và chi thực tế; chỉ chi trong giới hạn còn hoàn. Không ghi phiếu chi khi chưa chi. Mỗi sự kiện có kiểm tra chống trùng; trạng thái chuyển đổi và transaction cụ thể chờ RET-002/Sổ quỹ/Inventory.
4. Dashboard chỉ giảm phần hoàn tiền hàng thực tế đủ điều kiện một lần; không giảm do cấn nợ chưa thu. Hóa đơn gốc giữ snapshot và link phiếu trả; cờ Có trả hàng theo phiếu đã hoàn thành. Giao hàng, chuyển hoàn, refund-only, trả nhanh và hủy đã ghi nhận không tự bật.
5. Lỗi/thiếu nguồn hoặc cạnh tranh: không tự ghi giá 0, không nhập kho/hoàn trùng; giữ thông tin lỗi để xử lý, các phương án kỹ thuật chi tiết Pending.

[RET-001](../../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [BR-SRET](../../../04-business-rules/sales-return-rules.md)

## Luồng tạo phiếu đã có ảnh (RET-002)

1. Danh sách → + Trả hàng → modal chọn nguồn → tìm kiếm → Chọn hóa đơn.
2. Tab trả hàng → nhập lượng, kiểm lượng còn đủ điều kiện → xem tổng tiền. Trả nhanh không bật. F7 thêm hàng đổi là nhánh UI; commit hàng đổi Pending.
3. Trả theo hóa đơn: kiểm điều kiện nguồn, giá ròng, quyền, kho, công nợ, khoản thực chi và gate. Không ghi sự kiện ở bản đang lập.
4. Khi ghi nhận hợp lệ thành công → mở print preview → Print hoặc Cancel đều giữ phiếu đã hoàn tất. Ảnh 6 chỉ minh họa in của giao dịch khác với ảnh 5 (hàng đổi); không dùng hai ảnh để đối soát một giao dịch. Mẫu in và lỗi/khôi phục ghi nhận vẫn Pending.

[RET-002](../../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
