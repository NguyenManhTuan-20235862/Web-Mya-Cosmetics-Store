# Danh sách hàng hóa · Bàn giao chặng 26–30 · 17/12/2026

**HH29 đã nghiệm thu. Hiện 34/44 HH đã nghiệm thu.** Bảng này gom phần mới trên bản thử để kiểm một lượt; không tính các phụ thuộc chưa hoàn tất là đã xong.

| Chặng | Kiểm một lượt trên bản thử sau khi áp dụng migrations 021–022 | Kết quả và giới hạn |
|---|---|---|
| 26 · Phiếu đặt/Khách đặt | Từ **Hàng hóa → Phiếu đặt** tạo nháp, mở, hủy; xem lại cột **Khách đặt**, tab Tồn kho và Hàng hóa cùng loại. | Nháp không tính, phiếu OPEN tính đúng số lượng theo đơn vị cơ bản, hủy bỏ số đã đặt. Không trừ/giữ tồn. Tổng theo toàn bộ kết quả lọc trước phân trang; không trộn đơn vị. Chỉ người có quyền xem toàn bộ phiếu đặt mới thấy số tổng. Chưa có chuyển hóa đơn, cọc, công nợ hay Origin. |
| 27 · Kiểm kho/Thẻ kho | Dùng Admin cân bằng phiếu có đủ số đếm và giá vốn; mở mã phiếu từ Thẻ kho. Thử hủy một phiếu khác còn tạm. | Cân bằng kiểm phiên bản toàn bộ dòng; ô trống không phải 0, thiếu vốn bị chặn, nhắc không cân bằng trùng. Phiếu đã cân bằng không hủy được; phiếu tạm hủy không ghi kho. Thẻ kho/tệp xuất chỉ có mã theo quyền nguồn. |
| 28 · Nguồn bán/trả và dự báo | Xem bằng chứng kiểm của POS tiền mặt nội bộ và công thức dự báo. | Giao dịch thử ghi hóa đơn, phiếu thu/trả và tồn trong một giao dịch; từ chối SKU ngừng, bán vượt tồn, trả vượt số và ghi lặp. Dự báo dùng 30 ngày lịch đã kết thúc theo giờ Việt Nam, quy đổi đơn vị cơ bản và đòi hỏi đủ độ phủ bán + trả. Không mở dự báo với nguồn nội bộ chưa đủ, không bật checkout. |
| 29 · Chi tiết và quyền | Từ danh sách mở hai SKU cùng nhóm bằng bàn phím, kiểm chỉ còn một chi tiết; dùng Staff xem giá vốn/phiếu không thuộc quyền và thử tải/lỗi/thử lại. | Không lộ số liệu/chi tiết ngoài quyền. Các chức năng hoãn vẫn không bật. |
| 30 · Khôi phục | Xem bằng chứng phục hồi fixture và hồi quy. | PostgreSQL và PDF thực đã được phục hồi trên hạ tầng riêng; nội dung và SHA-256 khớp, API tải PDF chặn người chưa đăng nhập. PITR PostgreSQL thử giữ đúng bản ghi trước mốc và bỏ bản ghi sau mốc. Không đồng nghĩa đã khôi phục staging thật. |

## Kết quả kiểm cuối

- 173 ca unit/tích hợp trên PostgreSQL thử, 93 ca hồi quy Chromium và thêm 2 ca giao diện cột Khách đặt đạt. Hai ca đầu-cuối Phiếu đặt và Cân bằng kiểm kho qua UI/API/DB thử đều đạt. Đã sinh client OpenAPI, kiểm ESLint/TypeScript, build và diff.
- Khôi phục PostgreSQL + PDF sau đủ 21 migration đang đăng ký (đến 022) đạt. PDF tải từ API sau phục hồi trùng byte và SHA-256; không có phiên nhận 401. Kiểm PITR riêng từ base backup và WAL thử đạt, không thay thế PITR/staging thật.

## 10 HH chưa chốt toàn bộ

- **HH11, HH35:** phần Khách đặt đã kiểm với Phiếu đặt local; nghiệm thu phần đang phát hành thử. Chuyển hóa đơn/Origin còn thiếu để đối chiếu mọi trạng thái thực tế.
- **HH12, HH32:** cột/tab Khách đặt đã kiểm; Dự kiến hết hàng chưa bật.
- **HH30:** chi tiết và quyền các luồng đã bật đã kiểm; không tính các dữ liệu/thao tác chưa có API.
- **HH33:** nguồn phiếu nhập và phiếu kiểm đã kiểm; nguồn ngoài hai loại này và điều chỉnh giá vốn lượng 0 độc lập chưa hoàn thành.
- **HH36:** có công thức và bộ đọc chứng từ POS tiền mặt đã ghi sổ, chưa có hợp đồng độ phủ đầy đủ cho Sales/Return để mở trên giao diện thật.
- **HH38:** đổi trạng thái, nhập, kiểm, phiếu đặt và POS nội bộ đã kiểm theo phạm vi; cần nối website, bán/trả đầy đủ.
- **HH42:** các luồng local đã bật có hồi quy; luồng chưa bật và kiểm quyền staging chưa thể xác nhận.
- **HH44:** phục hồi DB/PDF và PITR fixture đã kiểm; cần staging thật, quy trình phát hành, đối chiếu kho đối tượng thật và dữ liệu/quy mô thực.

Không deploy, không ghi dữ liệu thật. Các migration chỉ được áp dụng vào database thử. Không có thao tác thanh toán hay hoàn tiền thật.
