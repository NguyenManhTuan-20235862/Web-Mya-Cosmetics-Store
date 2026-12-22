# Hoàn thiện Kiểm kho · Chặng 54–58

- [x] Chủ shop đã nghiệm thu [chặng 59](stage-59-verification.md) ngày 17/12/2026. Xác nhận cân bằng cần đủ phiên bản, mã thao tác và mã xem trước. Đã kiểm đếm lại, quyền xem phiếu từ Thẻ kho và hủy nháp ở 420 px.

**Trạng thái: hoàn thành luồng chính trên bản local.** Xem [kết quả Chặng 54–58](stage-54-58-verification.md). Nối tiếp Trả hàng nhập Chặng 49–53. Phạm vi một kho; không triển khai lên môi trường thật ở đợt này.

## Nền hiện có

- Migration 019, backend `modules/stocktake/drafts.ts` và `finalize.ts`, màn `/inventory/stocktakes` đã có danh sách phân trang, tìm SKU, tạo/lưu tạm, đọc chi tiết, cân bằng và hủy tạm ở mức nền; có bộ test nháp/cân bằng cũ. Route và giao diện cân bằng hiện còn giới hạn DEV, chưa phải luồng bàn giao. Kết luận này từ đọc mã, chưa chạy lại bộ kiểm thử.
- Căn cứ: ADR 0010, 0014, 0018, 0019; SCR-IC-001/002; FT-IC-006–009, 012–019 và BR-IC; ưu tiên ADR khi ghi chú đặc tả cũ còn chữ pending.
- Chưa cần làm lại bộ ghi kho. Mở menu bản build theo quyền sau khi đạt cổng nghiệm thu, không thay đổi mặc định quyền sang rộng hơn.

## Các chặng

- [x] **54 · Danh sách và quyền.** Bộ lọc mã phiếu, ngày, trạng thái, người tạo; phân trang, chi tiết mở tại dòng, tìm SKU trong chi tiết không đổi tổng phiếu. Bộ lọc nhóm hàng dựa trên dữ liệu danh mục và quan hệ cha/con, kiểm chứng phần Kiểm kho của X10. Tách quyền xem/tác vụ/giá vốn ở backend; giữ phạm vi phiếu theo quyền hiện có, không dùng quyền quản lý ĐVT để quyết định quyền cân bằng.
- [x] **55 · Làm việc với nháp.** Hoàn thiện lập/sửa/hủy nháp; tìm mã/tên, quét mã vạch theo quyền, lấy tồn và ĐVT cơ bản đúng kho. Trống nghĩa là chưa đếm, 0 là đã đếm và không còn. Sao chép lấy danh sách SKU/tồn hiện tại, không chép số đếm cũ; cảnh báo hàng ngừng bán. Lưu ghi chú theo trạng thái, có kiểm phiên bản và audit; phiếu nháp không đổi kho, rời trang chưa lưu có cảnh báo.
- [x] **56 · Cân bằng và thẻ kho.** Xem trước chênh lệch ròng, xác nhận; mọi dòng phải được đếm. Khi tồn thay đổi, chỉ ra SKU và yêu cầu đếm lại, không tự thay số. Khóa và kiểm cả dòng không lệch, ghi bút toán, snapshot và trạng thái cùng giao dịch, chống ghi lặp, không sinh biến động giả khi không lệch. Dùng giá vốn Inventory theo ADR 0010, chỉ Admin có thể xác nhận vốn ban đầu cho dòng tăng thiếu vốn khi quy tắc cho phép; không lấy giá bán hay tự gán 0. Kiểm điều hướng thẻ kho đến phiếu; không hủy phiếu đã cân bằng, sửa sai bằng phiếu mới.
- [x] **57 · Excel, xuất, in và cấu hình cột.** Tệp mẫu XLSX của Mya theo hợp đồng hai cột SKU/số thực tế; kiểm toàn file, báo lỗi theo dòng, xác nhận trước khi ghi đè vào nháp, không tự lưu/cân bằng. Xuất tổng quan theo lọc/chọn, xuất chi tiết phiếu, in và cấu hình cột theo quyền. Dữ liệu giá vốn không lọt qua API, in hay file; số chưa biết hiển thị trống. Không tuyên bố tương thích mẫu gốc nếu chưa có tệp để đối chiếu.
- [x] **58 · Nối các màn và nghiệm thu.** Chạy bản build local với database thử; kiểm tồn đổi do Nhập hàng/Trả hàng nhập giữa lúc đếm và cân bằng, gửi lại, rollback, Staff/Admin, giá vốn chưa biết, và tồn âm lịch sử theo ADR. Kiểm đường dẫn từ Hàng hóa/thẻ kho và dữ liệu Dashboard sau commit. Chỉ mở tạo phiếu tự động từ điều chỉnh hàng hóa nếu có thao tác điều chỉnh đã được phép và ghi qua cùng giao dịch kho; không bật đường ghi thay thế. Ghi rõ phần Kiểm kho của X10, không đánh dấu xong phần Báo cáo nếu Báo cáo chưa dùng dữ liệu thật.

**Không mở rộng:** nhiều kho, hủy phiếu đã cân bằng, tạo nhiều biến thể từ Kiểm kho, dữ liệu giả cho Khách đặt, hoặc ghi vào dữ liệu thật. Thiết lập giá nằm sau Kiểm kho, ngoài đợt này.
