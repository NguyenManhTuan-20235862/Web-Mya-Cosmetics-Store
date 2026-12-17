# Chặng 15 · BE-05 và HH38 · 16/12/2026

**BE-05 chờ chủ shop nghiệm thu kết quả đối chiếu. HH38 sẵn sàng nghiệm thu phần Hàng hóa/Nhập hàng trên bản thử; chưa phát hành.**

- **PRD-AC-31:** Tạo SKU thuộc nhóm con với một thương hiệu, hai nhà cung cấp và hai vị trí cùng kho. Lọc theo nhóm cha vẫn trả đúng một SKU; không tạo dòng tồn vật lý trùng. Kiểm giữ liên kết trước thay đổi sai và không trả danh sách nhà cung cấp cho người thiếu quyền.
- **PRD-AC-32:** Kiểm năm/sáu ảnh, kích thước vượt 2 MiB, giá 0 và giá âm, ngưỡng tồn bằng nhau và ngưỡng không hợp lệ. Đọc lại SKU để bảo đảm thao tác bị từ chối không đổi tên, giá, ảnh hoặc định mức.
- **HH38:** Xem trước các SKU cần đổi, xác nhận rồi mới ghi. Một SKU không tác động SKU khác. Thao tác cả nhóm xét tất cả SKU thuộc nhóm, không chỉ các dòng đi qua bộ lọc. Từ chối phiên xem trước cũ và ghi audit trước/sau cho mỗi SKU thay đổi trong cùng giao dịch. Quyền mở bán lại cần quyền xem hàng ngừng. Không chỉnh tồn/giá vốn/giá bán/chứng từ.
- Phiếu nhập mới vẫn chọn SKU ngừng với cảnh báo; phiếu mở trước lúc ngừng vẫn hoàn thành được. Tra cứu hàng thông thường không trả SKU ngừng; mục đích nhập chỉ trả mã/tên/đơn vị/trạng thái với quyền lập phiếu, không cấp thêm quyền xem Danh sách hàng hóa.
- ESLint, TypeScript, Vite build, OpenAPI sinh client và kiểm diff đã qua. Vitest unit + PostgreSQL tích hợp **149/149** trên DB thử mới với ICU. Hồi quy Playwright Hàng hóa/Nhập hàng **41/41**, E2E **1/1** với UI + API + PostgreSQL biệt lập: xem trước, hủy, xung đột, xác nhận lại, lập phiếu nhập cho SKU ngừng và kích hoạt cả nhóm.
- Chưa nối và không coi đã kiểm POS, đặt hàng, hóa đơn, website Origin, trả hàng hay kiểm kho. Chưa triển khai xóa, đổi hàng loạt và xuất. Không migration mới. Tắt thao tác đổi trạng thái trên production. Không bật lại Store local hay các container của dự án.
