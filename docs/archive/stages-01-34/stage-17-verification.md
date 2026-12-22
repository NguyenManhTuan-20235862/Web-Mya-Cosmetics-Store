# Chặng 17 · Xuất danh sách hàng hóa HH40 · 16/12/2026

**Chủ shop đã nghiệm thu HH40 trên bản local ngày 16/12/2026. Chưa bật production.** Không làm nhập Excel, xóa SKU hoặc xuất thẻ kho/chứng từ.

- Xuất toàn bộ SKU khớp bộ lọc, kể cả ngoài trang và vùng chọn. API dùng chung điều kiện truy vấn với Danh sách hàng hóa. Tệp có một dòng mỗi SKU và lấy cột theo đúng thứ tự đã lưu cho tài khoản, lọc tiếp theo quyền hiện tại; không nhận cột tùy ý từ yêu cầu.
- Có quyền xem hàng mới xuất được; lọc hàng ngừng, lọc NCC và cột giá bán giữ đúng quyền hiện có. Cột Hình ảnh ghi có/không có ảnh, không nhúng ảnh và không xuất địa chỉ kho tệp. Xuất không sửa SKU/tồn kho; audit người xuất, bộ lọc, thứ tự cột, số dòng và định dạng. Từ chối tệp rỗng và vượt 50.000 SKU, không cắt bớt dữ liệu.
- CSV dùng BOM UTF-8; ngày và giờ Việt Nam. XLSX có một sheet với tiêu đề cố định, số và ngày đúng kiểu, mã vạch giữ số 0 đầu. Chuỗi có thể bị diễn giải thành công thức được thêm dấu nháy đơn; XLSX không sinh ô công thức.
- Sinh client, ESLint, TypeScript, Vite build và diff đã kiểm. Vitest unit + PostgreSQL tích hợp **154/154** (gồm không có dữ liệu, quyền, audit, lọc vượt trang, an toàn ô và từ chối **50.001 SKU**). Playwright hồi quy Hàng hóa/Nhập hàng **41/41**, E2E tải cả XLSX/CSV ở màn hình nhỏ **1/1**. Tệp XLSX tải qua UI mở được bằng openpyxl: 11 SKU, một sheet, đóng băng A2, mã vạch dạng chuỗi, giá là số và thời gian là ngày.
- Không migration mới. Kiểm trên cơ sở dữ liệu biệt lập, không bật lại Store local hay Docker dùng chung.
