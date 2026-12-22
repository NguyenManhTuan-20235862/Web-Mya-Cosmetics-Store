# Chặng 144 · Hợp đồng API và điều hướng

Mốc so sánh mã nguồn chặng 143: `71dce49`; nhánh công việc cập nhật từ main `0e84fe0`. Phạm vi API-02 (Schedule dòng 55) và FE-01 (dòng 33). Không mở thêm quyền hoặc màn hoãn, không thay đổi backend ghi sổ, schema DB hay thiết kế tổng thể.

## API-02 · Đối chiếu hợp đồng

| Phân hệ | HTTP và dữ liệu |
|---|---|
| Nhóm hàng, thương hiệu, vị trí | `GET/POST /api/v1/catalog-settings/{kind}`, `PATCH/DELETE .../{id}`, `PUT .../categories/order`. Tên, cha/vị trí, đếm SKU trực tiếp theo quyền; tạo 201, đổi thứ tự/xóa 204, trùng hoặc đang dùng 409. |
| Nhà cung cấp | Danh sách, nhóm, chi tiết, tạo/sửa, lịch sử phiếu nhập và trả, tìm nhà cung cấp gán SKU, cấu hình cột/xuất. Staff chỉ nhận trường cơ bản; dữ liệu liên hệ và xuất tùy quyền đã có. |
| Thẻ kho | Tối đa 100 dòng. `Movement.kind` là trường bắt buộc vì backend luôn trả. Mô tả OpenAPI/Swagger đã đồng bộ nguồn phiếu nhập, kiểm kho, trả hàng nhập và POS thử đã đối soát; trường giá vốn vẫn chỉ Admin. |
| Tài khoản | GET/PUT ma trận quyền Staff; yêu cầu Admin, Origin cho PUT, version tránh ghi đè; thu hồi quyền có hiệu lực ngay trong phiên. Không thêm quyền tự động. |

- Test route Fastify đối chiếu đúng 211 phương thức/đường dẫn của OpenAPI (test chặng 143 được chạy lại).
- Test mới `stage-144-contract.test.ts` kiểm mã HTTP và dạng JSON và tệp CSV theo schema OpenAPI theo từng thao tác, gồm quyền thiếu, trường nhạy cảm, vai trò Staff và thu hồi. Các test nghiệp vụ hiện có kiểm nguồn và dữ liệu thực tế, không chỉ shape.
- Test unit `stage-144-frontend-contract.test.ts` đối chiếu các lời gọi client có đường dẫn literal với hợp đồng; client sinh tự động và typecheck các caller. Không tạo endpoint giả. Đây không phải kiểm thử toàn bộ mọi tổ hợp tham số/field của 211 route; rà bảo mật hệ thống thuộc 145.

## FE-01 · Tám phân hệ, theo quyền và cờ chức năng

- Tổng quan, Hàng hóa (gồm Kiểm kho), Mua hàng, Đơn hàng, Khách hàng, Nhân viên, Sổ quỹ và Báo cáo có điểm vào phù hợp với quyền; Thiết lập dành cho Admin. Menu Đơn hàng gom Phiếu đặt, Hóa đơn, POS, Vận đơn, Quản lý giao hàng và Trả hàng bán khi workspace thử được bật.
- Backend báo `cashbookWorkspace` và `stocktakeWorkspace` trong phiên; không cho mở Phiếu đặt hoặc liên kết từ Thiết lập Đơn hàng khi POS fixture chưa bật, không gọi dữ liệu bán hàng khi bị tắt. Cờ nghiệp vụ hàng hóa tắt thì ẩn xuất danh sách, xuất Thẻ kho, sửa nhóm và thao tác trạng thái/xóa thử. Không mở quyền đọc ghi mới.
- Điều hướng hỗ trợ Enter/Tab/Escape, chuyển focus về nút menu; kiểm tràn 390px/1440px, giữ luồng đăng xuất xóa phiên và cache hiện có. URL trực tiếp bị chặn nếu workspace không bật hoặc thiếu quyền.

## Kiểm chứng và bàn giao

Dữ liệu thử riêng PostgreSQL 18 ICU (loopback, hậu tố _test). Không tác động production hoặc Origin.

- Kiểm tra sinh OpenAPI client, 79 unit, ESLint, typecheck và build đạt. Cảnh báo kích thước bundle hiện hữu.
- Tích hợp: lượt 1 38/38 trên 5 suite (API contract mới, danh mục, supplier, RBAC và Staff); lượt 2 15/15 trên 3 suite (lặp 3 ca contract, thêm xuất supplier và ghi sổ), tổng 50 ca riêng.
- Chromium + API + PostgreSQL: 5/5 theo fixture báo cáo/trả hàng, kiểm điều hướng POS và Trả hàng bán bằng menu đã sửa.
- Bộ UI: lượt đầu 25/29 đạt; 4 ca Dashboard cũ thiếu cờ `cashbookWorkspace` trong phiên giả lập. Bổ sung cờ đúng với backend, chạy lại cùng ca bật/tắt nút xuất và điều hướng. Lượt chạy lại đạt 23/23; tính các ca không trùng của cả hai lượt, 33 ca UI đều đã đạt. Các ca Dashboard giả lập báo proxy khi API không được mock; 5 ca Chromium với API thật không gặp lỗi này.

Chưa kiểm môi trường staging/production, chưa chạy toàn bộ 289 ca tích hợp hoặc toàn bộ UI trong chặng này. Chờ chủ shop nghiệm thu trước khi thay đổi trạng thái chính thức của API-02/FE-01 trong Schedule. Không push/merge/deploy. Chặng 145 vẫn chưa bắt đầu.
