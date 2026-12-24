---
name: mya-origin-integration
description: "Triển khai hoặc rà soát tích hợp giữa Mya Store và website Origin: API catalog, giá, tồn, kiểm giỏ hàng, nhận và hủy đơn web, sự kiện thay đổi, đối soát đêm."
---

1. **Đọc:** ADR 0002, 0005, 0011, 0016 (gồm DEC-INT-010–016) và hợp đồng kỹ thuật `docs/progress/arc-07-origin-draft.md`. Bàn giao gần nhất: `docs/progress/stage-157-handoff.md`, `stage-158-handoff.md`.
2. **Code Store:** `modules/origin-integration`, controller `origin-*.controller.ts`, đường dẫn `/api/v1/integration/origin`. Bên website nằm ở repo Origin và có hướng dẫn riêng; không sửa dữ liệu Origin từ Store.
3. **Dữ liệu cho web:**
   - SKU đang kinh doanh, đơn vị cơ bản bật Bán trực tiếp; giá theo Bảng giá chung.
   - Tồn web = tồn thực tế − lượng chưa xử lý trên phiếu đặt mở, tối thiểu 0.
   - Chỉ trả mức Còn hàng, Sắp hết, Hết hàng. Ngưỡng Sắp hết cài ở Store, mặc định 5. Không trả số lượng hay giá vốn.
4. **Nhận đơn:**
   - Tạo phiếu đặt, không tạo trùng theo mã đơn web. Kiểm lại giá và tồn lúc nhận.
   - Phải có phí giao, miễn phí gửi rõ 0. Trả trước luôn bằng 0 cho tới khi web có cổng thanh toán.
   - Ghép khách theo SĐT: một khách thì gắn, chưa có thì tạo; trùng nhiều khách hoặc khách đã ngừng thì ghi Khách lẻ kèm cảnh báo.
   - Coupon thành giảm giá toàn phiếu. Lượt coupon trừ khi Store nhận đơn, trả lại nếu hủy trước khi lập hóa đơn.
   - Khách chỉ tự hủy khi phiếu chưa có hóa đơn. Store không trả lời thì web ngừng nhận đơn, không xếp hàng chờ.
5. **Sự kiện:** gọi `enqueueOriginEvent` trong cùng transaction với thay đổi tồn, giá, trạng thái kinh doanh, phiếu đặt, hóa đơn, vận đơn, trả hàng. Origin hỏi mỗi 15–30 giây, phản ánh trong 1 phút. Mỗi đêm đối soát đầy đủ.
6. **Bảo mật:** Keycloak, tài khoản máy–máy riêng từng môi trường; Origin không có quyền ghi kho hay tiền. Production tắt cho tới khi có quyết định Go.
7. **Test:** dữ liệu tổng hợp trên máy; gửi lặp, mất kết nối giữa chừng, sự kiện trùng hoặc đảo thứ tự, đối soát lệch. Chạy hai hệ thống bằng `tests/fixtures/run-origin-two-system.mjs` (đọc script trước khi chạy). Đổi hợp đồng thì kiểm cả hai repo.
