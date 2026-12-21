# Chặng 135 · Bàn giao nền báo cáo thử

Nhánh `feature/store-report-foundation`, làm từ `9073e77`. Phạm vi [thiết kế ARC-06](stage-131-report-foundation.md) và [API-05](stage-132-report-api-contract.md) chỉ gồm nền thử. Không khai báo hoàn tất Báo cáo cuối ngày hoặc SEC-04 production.

| Chặng | Kết quả |
| --- | --- |
| 132 | Hợp đồng tạo/đọc bản dữ liệu, quyền Admin trên fixture, giờ VN và biên lọc. Quyền Staff (self/all, field, export/in) đã tách trong thiết kế, chưa cấp trong hệ thống thật. |
| 133 | Snapshot tạm, page 20, sort ổn định, tìm literal không dấu, tổng/biểu đồ tính trên toàn tập đã chiếu. Một snapshot/tài khoản, TTL 10 phút, 8 MiB/snapshot, tối đa 4 bản trong tiến trình. ID tách tài khoản; kiểm lại role và danh sách quyền; mất TTL/tiến trình hoặc bản cũ bị thay thì làm mới. Chỉ adapter dữ liệu giả lập; chưa có truy vấn/kho snapshot nhiều tiến trình cho nghiệp vụ thật. |
| 134 | `/reports/workspace` là Viewer thử ẩn khỏi menu thật, chỉ Vite DEV với Admin và cổng thử. Bảng/biểu đồ cùng snapshot; có kỳ, phân trang, tìm, zoom, toàn màn hình, dọc/ngang; loading/rỗng/lỗi/N/A riêng. Biểu đồ hiển thị giá trị âm/dương và không vẽ N/A thành cột 0. Không thay bản xem thử cũ. |
| 135 | Excel/CSV toàn bộ snapshot, PDF dọc/ngang có số trang, PDF inline để mở và in bằng trình duyệt. Không lấy theo trang hiện tại hay kết quả tìm Viewer; không xuất chart riêng. Dùng renderer tắt script/mạng, tối đa 50.000 dòng hoặc PDF 1.000 dòng, 16 MiB đầu ra, không cắt ngầm. Kiểm lại quyền trước khi gửi file; audit actor, định dạng, bộ lọc, asOf và số dòng, không log nội dung. |

**Kết quả kiểm:** sinh client OpenAPI, lint, typecheck, build và git diff --check đạt (còn cảnh báo kích thước bundle). 70 unit, trong đó 6 ca báo cáo gồm biên ngày, phân trang/tổng không đổi, thiếu quyền/TTL, dữ liệu N/A, giới hạn 50.001 dòng, giá trị XLSX numeric, chống công thức và HTML escape. 20 ca PostgreSQL 18 / ICU, gồm một ca xuyên API kiểm Origin, Staff 403, tắt fixture 404, đọc trang 2, phản hồi no-store, XLSX và audit thực. 3 ca Chromium với API/DB thử, gồm Viewer 24 dòng tổng 215.000₫, tìm một dòng vẫn giữ tổng, Excel/PDF và 390/768/1440 px; 2 ca hồi quy bản xem thử cũ. Không kiểm in máy vật lý, không benchmark 50.000 dòng trên production, không đụng dữ liệu thật.

**Tiếp theo:** 136 nối adapter Cuối ngày · Bán hàng theo ngày hóa đơn/ngày phiếu trả, kiểm quyền ở nguồn trước totals và coverage; 137 Hàng hóa; 138 Thu chi. Không chuyển số liệu thử thành báo cáo thật, không dùng doanh thu thực thu Dashboard cho ngày bán.

## Hồi quy sau review
- [x] M01 — CSV báo cáo giữ số âm và số thập phân chính xác, ô văn bản vẫn chống công thức. Định dạng Kiểm kho được kiểm riêng.
- [x] M02 — Tìm theo giờ Việt Nam và tiền có dấu phân nhóm hoặc số nguyên. Giữ nguyên tổng trên cả kỳ.
- [x] M03 — Vùng thông tin bộ lọc cho phép ngắt dòng. Kiểm mã SKU dài trên nhánh Báo cáo cuối ngày.
- Đạt 72 ca unit, 44 ca tích hợp PostgreSQL, 3 ca E2E, ESLint và build.
