# Chặng 96–97 · Giao dịch Sổ quỹ và cọc

- [x] Chủ shop đã nghiệm thu thu chi, chuyển quỹ, cọc và đối soát trên bản thử ngày 20/12/2026. Xem [kết quả chặng 93–98 và phần còn mở](stage-98-cashbook-acceptance.md).

- Phiếu thu/chi lập tay xác nhận khoản đã thực hiện; không tự thanh toán, không tạo công nợ. Chuyển quỹ ghi cặp PC/PT chung transaction; hủy lưu dòng đảo và lý do, không xóa phiếu gốc. Chứng từ POS, nhập hàng tiếp tục chung ledger và bộ đếm, giữ FK lịch sử.
- Cọc thử chỉ dành cho Admin, phiếu thủ công đang mở có khách cụ thể, tiền mặt cùng quỹ bán. Cho hoàn từng phần từ phiếu thu ban đầu. Khi hủy phiếu còn cọc: Admin xác nhận hoàn toàn bộ cùng giao dịch, hoặc giữ cọc với lý do; không tự tạo tiền thu khi giữ. Chỉ cấn toàn bộ phần cọc còn lại vào một hóa đơn; PT hóa đơn chỉ ghi tiền mới. Sửa số lượng phiếu có cọc cần hoàn trước.
- Phiếu giao hàng/Origin, cọc/chuyển khoản qua ngân hàng, COD, số dư đầu kỳ thật, phân bổ công nợ và nhiều hóa đơn trên một phiếu không bật. Lệnh cọc và hoàn không tác động kho; hóa đơn dùng giá/khách snapshot. Quyền Staff Sổ quỹ mặc định từ chối, tính năng vẫn chỉ mở trên môi trường fixture đã kiểm soát.
