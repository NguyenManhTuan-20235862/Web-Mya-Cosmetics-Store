# Chặng 106–110 · Vận đơn & Quản lý giao hàng — bàn giao thử

Nền `main` tại `445dc2b`. Chỉ Admin, Vite DEV, `NODE_ENV=test`, `LOCAL_POS_FIXTURE=1` và PostgreSQL loopback `*_test`. Không triển khai, không dùng dữ liệu cửa hàng và không đổi Schedule. Đây không phải nghiệm thu go-live.

| Chặng | Đã triển khai trong phạm vi thử |
| --- | --- |
| 106 | Migration 055: hóa đơn giao hàng, snapshot dòng/khách/địa chỉ, đúng một vận đơn trên hóa đơn, lịch sử sự kiện theo phiên bản. Danh sách và chi tiết có tìm, kỳ Việt Nam, trạng thái, phân trang, chỉ Admin. Vận đơn liên kết mã hóa đơn; projection POS tại quầy không gán nhầm Hoàn thành cho hóa đơn giao. |
| 107 | Migration 056: mặc định Bán giao hàng tắt, lưu có phiên bản/audit; giỏ POS mới ưu tiên theo thiết lập và người dùng có thể chọn lại. Lập hóa đơn + vận đơn Chờ xử lý cùng transaction; kiểm tồn tại lúc lập nhưng không giữ/trừ tồn, không tự ghi khoản thu. Đường thử dùng khách cụ thể và COD toàn bộ, chưa chuyển từ Phiếu đặt. |
| 108 | State machine máy chủ có lý do, version và chống gửi lặp. Chỉ Đã lấy hàng ghi `PICKUP`; khi đó mới định giá vốn, không đủ tồn thì không đổi trạng thái. Giao lại và giao thành công không tạo movement mới. Hủy theo hóa đơn trước xuất, giữ lịch sử và xóa COD chưa thu. Trang Quản lý giao hàng đọc cùng nguồn, thống kê theo kỳ, cảnh báo tồn đọng toàn kỳ. |
| 109 | Migration 057: batch COD nhiều vận đơn đã giao thành công, tài khoản tiền mặt/ngân hàng nội bộ, tham chiếu đối soát chống ghi trùng; PT và PC phí hãng có liên kết nguồn, không hủy lẻ từ Sổ quỹ. Chuyển hoàn nhập từng lượng tốt có nguồn xuất, theo giá vốn lúc xuất; chênh lệch phải ghi lý do; khoản chưa điều chỉnh không được đưa vào danh sách thu COD. Không tự hoàn tiền. |
| 110 | Hồi quy DB/API, Chromium và CI fixture; kiểm nguồn POS/Kho/Sổ quỹ, vai trò, chống trùng, rollback, lịch sử. |

## Bằng chứng và cổng an toàn

- COD nghĩa vụ 330.000₫, thực nhận ròng 270.000₫ và phí đã trừ 30.000₫: một PT 300.000₫, một PC 30.000₫, còn 30.000₫ trên hóa đơn. Tiền ròng đúng 270.000₫. Nếu ghi PC lỗi, toàn bộ batch và phân bổ rollback. Chọn trạng thái Giao thành công không tự xác nhận thu tiền.
- Ví dụ xuất 10 hộp thì tồn giảm đúng 10, retry không đổi tồn; thực nhận 8 hộp tốt thì nhập đúng 8 theo movement giá vốn gốc, 2 hỏng chỉ ghi lý do. Trường hợp nhận tốt 0 không sinh movement.
- Chỉ thử hoàn từ trạng thái Đang chuyển hoàn trước kết thúc giao. Không dùng luồng này để tự động hoàn khoản COD đã thu. Không biến thiếu/hỏng hoặc phí giao chưa điều chỉnh thành đề nghị thu nợ. Các migration chỉ được rollback khi không có lịch sử mới cần giữ.
- Chưa mở Staff, Origin, trả trước/cấn cọc Phiếu đặt cho hóa đơn giao hàng, hoàn tiền sau thu COD, công nợ hợp nhất, điều chỉnh phí chuyển hoàn, xuất Excel/biểu đồ, gán nhân viên giao hoặc kết nối hãng. Chưa đóng toàn bộ DB-09/API-04/BE-16/BE-37/FE-14/FE-34.
- CI fixture `node tests/fixtures/run-delivery-e2e.mjs` nhận `TEST_DATABASE_URL` trỏ đến một DB trống trên loopback tên `mya_delivery_browser_test`. Không dùng DB thật.

## Kết quả kiểm cục bộ

- 268/268 ca tích hợp PostgreSQL 18, 52 bộ; chạy tuần tự trên DB ICU cô lập. 10/10 ca trọng tâm Vận đơn đạt riêng; 62/62 unit đạt.
- Chromium đi qua giỏ bán giao hàng, lịch sử bàn giao và giao thành công, màn nhập COD, đối chiếu PT/PC từ API Sổ quỹ; 1/1 đạt. Fixture này được thêm vào CI của PR workflow.
- ESLint, typecheck, build và sinh client OpenAPI đều đạt. Build còn cảnh báo kích thước gói cũ.
- Không chạy migration trên dữ liệu thật. Hai PR chỉ ở trạng thái nháp, thứ tự review nền rồi workflow.
