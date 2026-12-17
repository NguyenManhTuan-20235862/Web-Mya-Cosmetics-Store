# Chặng 54–58 · Hoàn thiện Kiểm kho

**Kết quả:** Luồng chính đã triển khai và kiểm thử cục bộ trên PostgreSQL thử riêng. Chưa triển khai, chưa chạy migration trên dữ liệu thật. Máy chủ vẫn giữ cổng tắt Kiểm kho ở môi trường production; bản build local hiển thị route khi máy chủ trả cờ tính năng đang bật.

| Chặng | Đã làm và kiểm |
|---|---|
| 54 | Bộ lọc URL, mã/ngày/trạng thái/người tạo/nhóm gồm nhóm con, chi tiết inline có tìm SKU giữ tổng, số liệu và quyền theo người xem. API và giao diện không cấp cửa cân bằng hay trường giá trị cho Staff. |
| 55 | Nháp tạo/sửa/hủy, số trống khác số 0; bản sao lấy tồn hiện tại và không mang số đếm cũ. Sửa ghi chú theo quyền/trạng thái, có audit. Nếu tồn hoặc ĐVT đã đổi, lưu xác nhận tồn mới với số đếm trống trước khi nhập lại. Cảnh báo khi nhấp liên kết rời phiếu đang sửa hoặc tải lại tab chưa lưu. |
| 56 | Xem trước kiểm đúng kho, mọi SKU và phiên bản kể cả dòng bằng; ghi một lần với snapshot và lịch sử xuất/nhập. Admin xác nhận giá vốn ban đầu chỉ cho trường hợp đủ điều kiện. Không sinh biến động 0 giả, không hủy phiếu đã cân bằng. |
| 57 | XLSX theo đúng SKU và số thực tế, kiểm toàn file, duyệt ghi đè; chỉ áp dụng biểu mẫu. Xuất danh sách theo bộ lọc hoặc ID đã chọn, xuất chi tiết, in, đánh dấu và lưu cấu hình cột theo tài khoản. Có 17 cột có dữ liệu gồm ba cột giá trị chỉ Admin. Không bịa cột tiền “Tổng thực tế” hoặc số còn thiếu. |
| 58 | Thẻ kho và thẻ dữ liệu thật riêng của Tổng quan mở đúng phiếu đã cân bằng. Đã kiểm cả Nhập hàng, Trả hàng nhập chen giữa kiểm đếm và cân bằng, cùng lịch sử tồn âm đầu kỳ. X10 đạt phần Kiểm kho; Báo cáo còn bản xem thử. |

## Bằng chứng

- **21/21** ca Vitest trong bảy tệp tích hợp Kiểm kho/Trả hàng nhập trên một PostgreSQL local riêng hậu tố `_test`, đã dừng sau chạy. Gồm kiểm vai trò, phân trang, nháp, audit, Excel/xuất, đánh dấu, khóa dòng không lệch, retry, hoàn tác, Trả hàng nhập phát sinh khi đang đếm, và cân bằng tồn đầu kỳ −3 về số thực tế 0 mà không ghi đè lịch sử.
- **1/1** ca Chromium → API → PostgreSQL riêng, migrations 001–036: lọc cha/con, lập phiếu, nhập hàng thêm khi đang đếm, xử lý xung đột và đếm lại, chặn XLSX trùng và áp file hợp lệ, cân bằng −4 trị giá −4.400 đồng, phát lại không ghi trùng, mở đúng phiếu từ Tổng quan và Thẻ kho.
- **2/2** kiểm tra Chromium trên bản web đã build với API mô phỏng: cờ tắt không lộ route; cờ bật mở danh sách mobile, Staff không thấy nút ghi/xuất/in hoặc cột tiền, đánh dấu/cấu hình cột hoạt động, không tràn ngang trang.
- TypeScript web, server, API client; tạo client từ OpenAPI; ESLint phạm vi thay đổi; `git diff --check` và build Vite local đạt. Build còn cảnh báo kích thước bundle trên 500 kB. Chưa nghiệm thu đủ mọi ca trong đặc tả gốc hay kiểm tương thích mẫu XLSX gốc bên ngoài Mya.

## Giữ mở

- Chưa bật đường chỉnh tồn trực tiếp từ Hàng hóa tạo phiếu Kiểm kho tự động; tồn chỉ đổi qua chứng từ được phép.
- Chưa bật go-live/chạy migration 032–036 trên dữ liệu thật; chưa đóng phần Báo cáo của X10. Không đổi SGO082 và không làm Thiết lập giá trong đợt này.
