# Luồng tạo hóa đơn — Functional Baseline v1.0 giới hạn

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


## F1 — Mở màn / chế độ
Hóa đơn chính → + Tạo mới → giao diện POS → chọn Bán giao hàng → xem ba vùng và tab hóa đơn. Bán thường có F6–F8; Bán nhanh đã chốt ở D80–101. Tab/chuyển mode theo D102–110; giới hạn tab và khôi phục nháp bền vững Pending; không ngầm xóa giao dịch.

## F2 — Tìm hàng
Focus F3 → nhập từ khóa → kết quả tên/mã/ảnh/tồn/KH đặt → chọn hàng. Bán thường có F6–F8; thao tác dòng dùng chung; chi tiết checkout Pending. Nút thêm mới hàng ghi nhận, chưa bật luồng ghi dữ liệu khi thiếu hợp đồng.

## F3 — Người bán, kênh, khách
Chọn người bán / kênh → tìm khách F4 → mở modal + nếu cần → 2 tab thông tin → Bỏ qua/Lưu. Hành vi sau lưu, khôi phục khách, địa chỉ tự điền và tài khoản đủ quyền chờ Customer.

## F4 — Giao nhận
Nhập/chọn địa chỉ lấy → người nhận, điện thoại, địa chỉ giao → thông tin kiện và ghi chú → COD. Nếu địa chỉ lấy thiếu, có trạng thái cảnh báo như ảnh. Popup kiện, quy tắc vùng và xác thực giao hàng chờ hợp đồng.

## F5 — Tổng tiền / thanh toán
Ghi chú → Giảm giá VND hoặc % → Khách cần trả → nút THANH TOÁN. Nghiệp vụ checkout cơ sở theo D120–131; không post production khi hợp đồng sự kiện, tài chính hoặc quyền chưa nghiệm thu. Panel đối tác không gọi API; ẩn panel không loại nút thanh toán. Tích hợp vận đơn nội bộ là dependency riêng.

## F6–F8 — Bán thường

Chọn danh mục/chế độ → lọc nháp/Xong → thêm hàng → chỉnh lượng/giá có quyền/ghi chú → tổng tiền. Dấu + tạo dòng phụ, xóa đúng dòng hoặc xác nhận xóa khối. Kiểm tra tổng lượng theo SKU vật lý và cảnh báo vượt tồn. Xem chi tiết không mất giỏ. Checkout và posting chưa chốt; không phát sinh nghiệp vụ từ UI draft.

## F9–F13 — Bán nhanh và hợp đồng chung

F9: Bán nhanh → F3 → thêm/sửa/tách dòng → ⓘ xem tồn chỉ đọc → tổng/giảm ở panel phải. F10: + tab → nhập dữ liệu → đổi tab/mode giữ dữ liệu → đóng có xác nhận; đóng cuối tạo tab rỗng. F11: chọn bảng giá hợp lệ → preview nếu có hàng → xác nhận → tính giảm và snapshot. F12: Nhanh/Thường → chọn khách hoặc khách lẻ trả đủ → xác nhận thanh toán thực tế → ghi nhận nhất quán → Hoàn thành. F13: giao hàng → thông tin giao nhận → COD hoặc thanh toán thực → ghi Đang xử lý; xuất kho theo sự kiện giao hàng chưa chốt, không tự post. Nếu lỗi giữ draft; không phát sinh tài chính từ draft. Tất cả posting production còn release gate ở dependency; popup chi tiết Pending.

**Cập nhật liên module:** ⓘ hiển thị tồn và nhu cầu đặt độc lập; không trừ KH đặt khỏi khả dụng. Chuyển tiền cọc từ phiếu đặt không tạo thu mới; nghiệp vụ BOOK-003 còn Pending.

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
