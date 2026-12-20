# Chặng 98 · Sổ quỹ: bàn giao kỹ thuật trên môi trường thử

## Điểm đã kiểm tra

- [x] 43 ca PostgreSQL/API trong 8 suite: migration 049–051 bảo toàn mẫu lịch sử POS/Phiếu nhập, cho rollback khi chưa dùng và chặn rollback khi đã phát sinh; quyền, Origin, gate production; quỹ có phiên bản và tài khoản giữ số 0 đầu.
- [x] Thu/chi dùng request ID, chuyển quỹ hai vế, đảo phiếu gốc thay vì sửa số tiền. Cố ý làm vế thu lỗi: không còn vế chi hay header, cùng request ID vẫn chạy lại được. Hai lệnh chi/chuyển cạnh tranh không cùng tiêu một số dư.
- [x] Cọc 100.000₫ rồi lập hóa đơn 350.000₫ chỉ ghi 250.000₫ tiền mới. Cấn không thêm phiếu tiền, không ghi trùng khi gửi lại. Hoàn cọc cạnh tranh với lập hóa đơn, thao tác thất bại không đụng tồn; thử lỗi sau xuất kho làm rollback cả hóa đơn, tiền, tồn và phân bổ. Hủy phiếu có cọc phải qua thao tác riêng.
- [x] Đối soát đọc nội bộ: hai vế chuyển/đảo, tiền cọc và số thực thu hóa đơn, quỹ ngừng còn dư, cọc giữ lại. Fixture có cặp thiếu được báo lệch mà không tự sửa số.
- [x] 4 ca Chromium trên API thật và DB thử (3 hồi quy Phiếu đặt + luồng thiết lập/quỹ/thu/lọc/đối soát Sổ quỹ). 62 unit tests, ESLint trên tệp thay đổi, typecheck, build và sinh client OpenAPI đạt. Chromium Sổ quỹ bắt buộc phiên fixture, không phải bằng chứng production.

## Chưa bật hoặc chưa nghiệm thu

- [ ] Quyền Staff theo nghiệp vụ Sổ quỹ, tài khoản ngân hàng ngoài danh mục thử, in/xuất, loại thu chi và nhập số dư đầu kỳ thật.
- [ ] Lập hóa đơn thanh toán hỗn hợp, trả thiếu/thu nợ, COD và đơn Origin, cọc chuyển khoản và đối soát ngân hàng. Sổ quỹ thử chỉ Admin; cọc thử chỉ tiền mặt, cùng quỹ, bán tại quầy toàn bộ phiếu.
- [ ] Hành vi số liệu trên dữ liệu cửa hàng, xác nhận scope cutover, bằng chứng nghiệm thu của chủ shop và deploy. DB-11/BE-18/FE-16/BE-15/API-04 không đánh dấu hoàn tất production.

Không thay trực tiếp Schedule; không chạy migration thật, không sửa chứng từ POS/Nhập hàng lịch sử. Hai nhánh Sổ quỹ tách thành PR nháp; nhánh công việc phụ thuộc nền trước khi ghép vào main.
