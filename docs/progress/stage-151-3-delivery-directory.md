# Chặng 151.3 — Vận đơn (phần độc lập)

- [x] Phân công người giao nội bộ đang hoạt động. Admin, cổng fixture hiện có; không mở ghi production. Vận đơn PROCESSING có thể phân công lại/bỏ phân công; vận đơn kết thúc chỉ đọc. Lưu snapshot tên, khóa/version dùng chung với vòng đời, idempotent theo request, nhật ký phân công/audit; không ghi kho, tiền hay nợ.
- [x] Xuất Excel/CSV theo bộ lọc hiện tại hoặc các dòng được chọn qua trang; giới hạn chọn 5.000, lọc 50.000 dòng. Chỉ mã vận đơn, hóa đơn, trạng thái, ngày tạo, người giao; không nhúng liên hệ, giá vốn hoặc số tiền. Admin/Origin, audit, chống công thức qua exporter dùng chung.
- [x] Biểu đồ doughnut từ cùng rows của overview: số lượng, COD dự kiến, phí giao, tỷ lệ/tổng, tổng 0 trung tính. Drilldown giữ ngày theo trạng thái, cùng bảng; không thêm nguồn số liệu tài chính mới.
- [x] Snapshot retry nhận hàng/hoàn tiền dùng cache-only skipToken, giữ key, request và lifecycle cũ; không thay đổi nghiệp vụ.
- [ ] Nhận trả hàng từ phiếu đặt có cọc, đơn giao đã thu COD; cấn công nợ trước và hoàn thực tế theo quỹ Admin chọn; giá vốn gốc, lượng còn lại: chờ nền 151.1 và snapshot chiết khấu 151.2 tích hợp. Không đánh dấu hoàn tất 151.3.
- [ ] Rà soát quyền Staff và cổng production cùng 151.5/151.7. Ba route mới hiện giữ phạm vi Admin fixture.

Migration `081_shipment_assignment` chỉ thêm cột và bảng nhật ký. Dữ liệu cũ mặc định chưa phân công; rollback từ chối nếu đã có dữ liệu/lịch sử phân công để bảo toàn lịch sử.

**Quyết định bổ sung:** đơn đã giao chỉ được nhận trả hàng khi đã đối soát hết COD (`DELIVERY_RETURN_COD_PENDING`). Khách có thể đã trả tiền cho hãng vận chuyển, nên không cấn hàng trả vào COD chưa về. Chuyển hoàn của hãng không đổi.
