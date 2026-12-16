# Final Review — Module Kiểm kho | Functional Baseline v1.0

**Kết luận: đủ điều kiện chốt tài liệu chức năng cho hai màn hình; chưa đủ điều kiện deploy production.** Không truy cập ổ D, không sửa code, không chạy build/test ứng dụng. Nguồn: hai ZIP review được người dùng cung cấp và 25 câu trả lời SCR-IC-002, trong đó 23 đã chốt, 05/19 chuyển tiếp. Quyết định SCR-IC-001 trước đó giữ nguyên trừ các mục được cập nhật rõ ràng.

## 1. Đối chiếu hai ZIP

Bản review trước có 36 file Markdown, bản updated có 33 file gồm HTML và Markdown. Bản updated dựng lại từ ZIP 24 file gốc, nên làm mất tài liệu danh sách chi tiết, 82 AC, 48 TC/48 EC, BR-IC-001–065, Common column/export, lịch sử quyết định và một số cập nhật Dashboard. Hợp nhất bằng cách lấy bản review đầy đủ hơn làm nền, đưa vào toàn bộ quyết định và luồng lập phiếu mới, giữ đường dẫn và ID gốc. Không giữ hai bản screen spec song song. Bản HTML cũ được thay bằng bản HTML tạo từ nội dung hợp nhất. Những ghi chú quan sát ảnh giữ làm nguồn, không coi là yêu cầu đã chốt. Các tài liệu Dashboard đã sửa trong review trước được bảo toàn.

## 2. Xử lý các phát hiện Final Review

| Vấn đề | Kết quả | Điều kiện còn lại |
|---|---|---|
| Tổng chênh lệch | Chốt tổng ròng (16−5=11) | ĐVT/quy đổi phụ thuộc Product |
| Giá trị lệch | Tổng có dấu, giá vốn Inventory, snapshot; không lấy giá bán/0 | Giá vốn tồn âm và làm tròn còn pending |
| Nhập XLSX | Chốt contract 2 cột, validation toàn file, lỗi không áp dụng, xác nhận ghi đè | Mẫu gốc, sheet/mapping, giới hạn chưa kiểm |
| Hủy BALANCED | Cấm UI/API; sửa sai bằng phiếu mới | Quy tắc đảo giao dịch chỉ khi mở phạm vi tương lai |
| RBAC | Giữ yêu cầu tách quyền và backend enforcement | Mã quyền/ma trận chưa chốt |
| Bảng Markdown | Sửa header/separator thành 4 cột đúng với 18 dòng | Kiểm tra cấu trúc |
| Xung đột ID | FT-IC-002 vẫn là tìm kiếm; cấp FT-IC-019 cho lập phiếu; AC/TC-ICC dành cho lập phiếu | Crosswalk bên dưới |

## 3. Crosswalk và nguyên tắc giữ nguồn

- Screen ID SCR-IC-001/002 không đổi. Tên file canon theo bộ review đầy đủ hơn: `SCR-IC-001-stocktake-list.md`, `SCR-IC-002-create-stocktake.md`.
- FT-IC-002-create-stocktake trong bản dựng lại → FT-IC-019-create-stocktake. FT-IC-002 gốc giữ chức năng tìm kiếm. AC-IC-01–14 trong bản dựng lại → AC-ICC-001–014; TC-IC-01–15 → TC-ICC-001–015. Không đổi 82 AC/48 TC danh sách; bổ sung 3 test danh sách. BR-IC-01–09 của bản dựng lại được hợp nhất vào BR-IC-075–080 và các quy tắc 001–065 tương ứng, không tạo bộ quy tắc trùng. Crosswalk dependency chi tiết nằm trong Dependency Register.
- IC-DEC-01–25 là mã xác nhận lập phiếu, không trùng DEC-IC-001–052 danh sách. Các quy tắc kỹ thuật đồng thời, khóa/phiên bản, audit và trạng thái lỗi là chi tiết an toàn đề xuất, không phải kết quả kiểm chứng KiotViet.

## 4. Kiểm tra tính nhất quán

Một kho, tồn hệ thống có thể âm, số đếm không âm. DRAFT không đổi tồn; hoàn thành chỉ ghi một lần sau commit, kiểm tra mọi SKU; thay đổi tồn yêu cầu kiểm lại. Dashboard cập nhật sau commit, ACT-009 thủ công / ACT-010 điều chỉnh tự động, không tăng doanh thu, không trùng hoạt động. Snapshot giữ lịch sử. Tạo SKU có tồn đầu >0 cần chứng từ, loại/giá vốn chờ Product/Inventory. Sao chép không lấy số đếm cũ, cho kiểm SKU ngừng kinh doanh còn tồn với cảnh báo. Bảng danh sách, chi tiết và xuất phải dùng cùng quy tắc tổng. Giá trị phiếu tạm là tạm tính. Không tự định giá từ giá bán hoặc 0.

## 5. Phạm vi và blocker trước production

- DEP-IC-003 / DEP-DASH-004: định giá tồn âm/nhập bù, giá vốn thiếu, định giá đặc biệt. Không bật cân bằng nếu thiếu quy tắc cần thiết.
- DEP-IC-010 / DEP-DASH-009: RBAC và kiểm tra bảo mật backend; nhóm quyền đã chốt, mã/ma trận chưa chốt.
- DEP-IC-018/021/022/025: icon, Khách đặt, chi tiết giao diện chưa rõ; không bật chức năng chưa xác nhận.
- DEP-IC-012/013/023: mẫu xuất, in, XLSX thực tế. Contract import đã chốt nhưng cần kiểm chứng file thật; không coi mẫu tham chiếu là đã nghiệm thu.
- DEP-IC-001/002/005/006/007/015/019/024 và các dependency Dashboard: tích hợp Inventory/Product, phiên bản tồn, atomicity/idempotency, tồn đầu, ĐVT, SKU không còn tồn; còn cần thiết kế kỹ thuật và kiểm thử.
- DEP-IC-004: khả năng hủy BALANCED tương lai; không phải hành vi cần triển khai baseline.

Có thể tiếp tục đặc tả menu Hàng hóa kế tiếp. Không tuyên bố toàn hệ thống sẵn sàng deploy. Các mục chưa chốt phải giữ trong Dependency Register, không yêu cầu xác nhận lại 21–25.

## 6. Tài liệu nghiệm thu

Danh sách: 82 AC, 51 TC (48 gốc + 3), 48 EC. Lập phiếu: 23 AC, 28 TC; đây là test đặc tả, không phải kết quả chạy. Các test phụ thuộc nguồn chỉ nghiệm thu khi source module hoàn thiện. Xem README để truy cập các tài liệu canon.


## 7. Kiểm tra tài liệu tự động

- Markdown files: 39.
- Liên kết Markdown tương đối bị hỏng: 0.
- Dòng bảng sai số cột phát hiện: 0.
- Không kiểm tra anchor, không kiểm chứng logic chạy thực tế. ZIP được kiểm tra CRC sau đóng gói.
