# Acceptance Criteria / Test Cases — Báo cáo nhân viên

26 cặp thiết kế, NOT RUN; chưa phải nghiệm thu ứng dụng.

| AC/TC | Given / When / Then |
|---|---|
| AC/TC-REMP-01 | Mở màn hình → Biểu đồ/Bán hàng/Tuần này. |
| AC/TC-REMP-02 | Fixture ảnh 3 → hai dòng, tổng 13.189.300 − 2.235.000 = 10.954.300. |
| AC/TC-REMP-03 | Fixture shop → 8.734.300; Hoàng → 2.220.000; hover chính xác. |
| AC/TC-REMP-04 | A bán, B nhận trả → giảm A, B không bị giảm. |
| AC/TC-REMP-05 | Trả khác kỳ → giá trị âm kỳ trả, không sửa kỳ bán theo basis giao dịch. |
| AC/TC-REMP-06 | Một invoice nhiều payment → chỉ một giá trị sale. |
| AC/TC-REMP-07 | Thu nợ/COD sau bán → không thêm sale lần hai. |
| AC/TC-REMP-08 | Phiếu đặt/phiếu tạm/hủy chưa đủ điều kiện → không tính. |
| AC/TC-REMP-09 | Hai người trùng tên → hai ID. |
| AC/TC-REMP-10 | Inactive có giao dịch → xuất hiện và lọc được. |
| AC/TC-REMP-11 | Thiếu seller → không tự gán actor; dữ liệu lỗi có nhãn. |
| AC/TC-REMP-12 | 11 người có giao dịch → chart 10, bảng/tổng 11. |
| AC/TC-REMP-13 | Giá trị âm → trục âm, bảng giữ dấu. |
| AC/TC-REMP-14 | Không giao dịch → Empty, không dòng giả. |
| AC/TC-REMP-15 | Đổi lọc nhanh → response cũ không ghi đè mới. |
| AC/TC-REMP-16 | Có giảm toàn phiếu → tổng phân bổ bằng giảm nguồn, không trừ hai lần. |
| AC/TC-REMP-17 | Cost thiếu → LN và tỷ suất N/A, không giả 0. |
| AC/TC-REMP-18 | DT thuần <= 0 → tỷ suất N/A. |
| AC/TC-REMP-19 | Hàng trả không nhập lại → không giả hoàn cost. |
| AC/TC-REMP-20 | SKU khác đơn vị → không cộng bừa SL. |
| AC/TC-REMP-21 | Chỉ có quyền own → không thấy tổng/dữ liệu người khác. |
| AC/TC-REMP-22 | Thiếu quyền cost → không rò cost qua tooltip/file/link. |
| AC/TC-REMP-23 | Xuất report → toàn tập cùng snapshot, ô tiền kiểu số. |
| AC/TC-REMP-24 | Hủy in → không sửa giao dịch. |
| AC/TC-REMP-25 | Xem, lọc, xuất → không mutation kho/tiền. |
| AC/TC-REMP-26 | Lỗi API → Error; 403 → Forbidden; 0 hợp lệ hiển thị 0. |
