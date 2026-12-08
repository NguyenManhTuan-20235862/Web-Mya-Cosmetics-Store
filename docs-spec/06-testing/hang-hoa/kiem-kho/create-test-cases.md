# Test Cases — SCR-IC-002

| ID | Thao tác / dữ liệu | Kết quả mong đợi |
|---|---|---|
| TC-ICC-001 | Thêm SKU A hai lần | Một dòng A, lần hai focus A; Thực tế null. |
| TC-ICC-002 | Lọc nhóm, xem gợi ý | Chỉ SKU trong nhóm; giá bán hiện tại. |
| TC-ICC-003 | Tạo SKU thành công/thất bại | Thành công thêm dòng null; thất bại không thêm. |
| TC-ICC-004 | Lưu tạm rỗng/có SKU null | Rỗng bị chặn; có SKU lưu được, không đổi tồn. |
| TC-ICC-005 | Nhập 0, -1, số vượt độ chính xác ĐVT | 0 được; hai giá trị sau bị chặn. |
| TC-ICC-006 | Hoàn thành còn null | Bị chặn và chỉ rõ dòng. |
| TC-ICC-007 | Hoàn thành đủ dòng | Hộp xác nhận trước khi cân bằng. |
| TC-ICC-008 | Bán/nhập làm đổi tồn trước hoàn thành | Cảnh báo SKU, kiểm lại và xác nhận phiên bản mới. |
| TC-ICC-009 | Đổi tồn giữa xác nhận và commit | Xung đột, rollback mọi SKU. |
| TC-ICC-010 | Lặp request hoàn thành hoặc mạng mất phản hồi | Một phiếu và một bộ biến động. |
| TC-ICC-011 | Cân bằng lỗi ở SKU thứ hai | SKU thứ nhất không bị điều chỉnh; phiếu chưa cân bằng. |
| TC-ICC-012 | Rời trang với sửa chưa lưu | Hỏi xác nhận; chọn ở lại giữ dữ liệu. |
| TC-ICC-013 | Sao chép SKU ngừng kinh doanh còn tồn | Có dòng và cảnh báo. |
| TC-ICC-014 | Kiểm gần đây, thu panel | Lịch sử SKU vừa đếm; panel đổi trạng thái. |
| TC-ICC-015 | Sau commit, mở danh sách/Dashboard | Số tồn và trạng thái nhất quán với giao dịch. |

Mẫu Excel thực tế còn chờ; các ca dưới kiểm tra contract đã chốt. Test cần được triển khai khi có code; đây là đặc tả test, không phải kết quả chạy.


## Bổ sung vòng 2

| ID | Dữ liệu / thao tác | Kết quả mong đợi |
|---|---|---|
| TC-ICC-016 | SKU A Δ+16 giá vốn 120.000; B Δ−5 giá vốn 200.000 | Tổng SL +11; giá trị +920.000 |
| TC-ICC-017 | SKU thiếu giá vốn | Hiện chưa xác định; không gán 0/giá bán; không cân bằng production nếu thiếu định giá cần thiết |
| TC-ICC-018 | Giá vốn thay đổi sau cân bằng | Snapshot giữ nguyên |
| TC-ICC-019 | XLSX đủ cột, SKU A số 0, B trống | A đã kiểm 0, B chưa kiểm; không đổi tồn |
| TC-ICC-020 | XLSX thiếu một cột bắt buộc hoặc sai định dạng tệp | Báo lỗi; giữ bảng cũ |
| TC-ICC-021 | XLSX có mã SKU không tồn tại hoặc trùng | Báo dòng lỗi; không áp dụng cả file |
| TC-ICC-022 | XLSX có thực tế âm/sai độ chính xác ĐVT | Báo dòng lỗi; không áp dụng cả file |
| TC-ICC-023 | SKU đã có, từ chối ghi đè | Không đổi số đếm cũ |
| TC-ICC-024 | SKU đã có, đồng ý ghi đè và file hợp lệ | Cập nhật dòng đã có; không trùng SKU, chưa đổi tồn |
| TC-ICC-025 | Một dòng đúng và một dòng lỗi | Không áp dụng dòng đúng, giữ nguyên bảng |
| TC-ICC-026 | Tồn thay đổi sau nhập XLSX | Yêu cầu kiểm lại và xác nhận phiên bản mới; không tự cân bằng |
| TC-ICC-027 | Hủy BALANCED bằng API trực tiếp | Từ chối, không đổi dữ liệu |
| TC-ICC-028 | Lưu tạm với giá hợp lệ/chưa biết | Phân biệt giá trị tạm tính và thiếu dữ liệu; không ghi tồn |
