# ADR 0016 · Tích hợp Store–Origin: phần nghiệp vụ

**Trạng thái** · Phần nghiệp vụ đã chốt ngày 12/12/2026 (việc PM-18 trong lịch dự án), người quyết định: chủ dự án. Phần kỹ thuật (endpoint, xác thực máy–máy, định dạng sự kiện, mã lỗi) do ARC-07 soạn và PM duyệt bổ sung vào ADR này. PM-18 chỉ đóng khi phần kỹ thuật được duyệt.

## Bối cảnh

Các quyết định đã có:

- **ADR 0002:** Store là nguồn gốc của catalog, giá và tồn. Giá web lấy từ Bảng giá chung. Origin giữ nội dung web.
- **ADR 0005:** đơn web thành Phiếu đặt và không giữ hàng.
- **ADR 0013:** quy tắc thanh toán, cọc và COD.
- **ADR 0011:** SKU ngừng kinh doanh không hiện trên web.

Hiện trạng Origin:

- Hiển thị `stock_status` còn/hết.
- Có coupon cho khách đã đăng nhập; điểm thưởng đang tắt.
- Có 7 trạng thái đơn: `new`, `confirmed`, `packing`, `shipping`, `delivered`, `cancelled`, `returned`.
- Khách chưa tự hủy đơn được.

## Quyết định

### 1. Tồn khả dụng cho web

- **Công thức:** tồn khả dụng web = tồn thực tế (đơn vị cơ bản) − lượng chưa xử lý trên các phiếu đặt đang mở (cột Khách đặt). Nếu kết quả âm thì tính là 0.
- **Hiển thị trên web:**
  - "Còn hàng" khi tồn khả dụng > 5.
  - "Sắp hết" khi tồn khả dụng từ 1 đến 5 (ngưỡng theo `low_stock_threshold` của Origin, mặc định 5).
  - "Hết hàng" khi bằng 0.
  - Không hiện con số cụ thể.
- **Giỏ hàng:** không cho thêm quá tồn khả dụng.
- **SKU được bán trên web:** SKU đang kinh doanh, có đơn vị cơ bản bật Bán trực tiếp (DEC-PINFO-003, DEC-PACT-001).
- **Phạm vi áp dụng:** công thức này chỉ dùng cho web. Bán tại quầy vẫn kiểm theo tồn thực tế (SFB-01; phiếu đặt không giữ hàng).

### 2. Trạng thái đơn trên web

| Trạng thái web | Điều kiện trong Store |
|---|---|
| Chờ xác nhận | Phiếu đặt chưa có hóa đơn |
| Đang chuẩn bị | Có hóa đơn giao hàng, vận đơn chưa tới Đã lấy hàng |
| Đang giao | Vận đơn từ Đã lấy hàng tới trước Giao thành công |
| Đã giao | Vận đơn Giao thành công |
| Đã hủy | Phiếu đặt bị hủy |
| Hoàn trả | Vận đơn chuyển hoàn, hoặc có phiếu trả hàng bán cho hóa đơn của đơn |

- Khi hóa đơn bị hủy, phiếu đặt mở lại (DEC-CXL-003), nên web trở về "Chờ xác nhận".
- **Khách tự hủy trên web** khi đơn còn "Chờ xác nhận" và chưa trả trước: Store hủy phiếu đặt với lý do "Khách hủy trên web", người thao tác ghi là tài khoản tích hợp.
- Các trường hợp khác: web hiện "Liên hệ shop để hủy".

### 3. Coupon

- Origin tiếp tục quản lý và tính coupon.
- Đơn gửi sang Store kèm số tiền giảm. Store ghi số này là **giảm giá toàn phiếu** trên phiếu đặt, và ghi mã coupon vào ghi chú phiếu.
- Giá dòng trên phiếu đặt là giá Bảng giá chung của Store tại lúc đặt.
- Điểm thưởng vẫn tắt.

### 4. Độ trễ đồng bộ

- Mỗi thay đổi tồn, giá, trạng thái kinh doanh hoặc trạng thái đơn web phát sinh một sự kiện (outbox). Origin phải phản ánh trong **≤ 1 phút**.
- Mỗi đêm có một lần đối soát đầy đủ (INT-04).
- **Khi khách bấm Đặt hàng:**
  - Origin hỏi Store trực tiếp tồn khả dụng và giá của từng dòng.
  - Giá khác với giỏ thì báo khách tính lại.
  - Thiếu hàng thì chặn đặt.
- Store không phản hồi thì web tạm không nhận đơn và hiện thông báo. Không nhận đơn "chờ đồng bộ".

### 5. Dữ liệu đơn gửi sang Store

Mỗi đơn web gửi sang Store gồm:

- Mã đơn web.
- Người nhận: tên, SĐT, email.
- Địa chỉ giao.
- Các dòng: SKU, số lượng, đơn giá web.
- Giảm giá coupon kèm mã coupon.
- Phí giao hàng thu khách.
- Ghi chú khách.
- Số tiền khách đã trả trước, nếu có.

## Hệ quả

- INT-01/03 phải tính và phát sự kiện cho "tồn khả dụng web" mỗi khi phiếu đặt thay đổi, không chỉ khi tồn thực tế đổi.
- ORG-03 thêm luồng khách tự hủy. ORG-05 hiển thị ba mức Còn hàng / Sắp hết / Hết hàng.
- Coupon không làm đổi Bảng giá chung. Báo cáo Store thấy doanh thu sau giảm giá phiếu.

## Phần kỹ thuật ARC-07 (156.1 — đề xuất, chưa duyệt)

Chi tiết endpoint, quyền máy-máy, định dạng sự kiện, chuẩn hóa số điện thoại, mã lỗi, idempotency/recovery, đối soát và khảo sát mã Origin được đề xuất tại [nháp kỹ thuật ARC-07](../progress/arc-07-origin-draft.md). Poll 15–30 giây và Keycloak service account mới là đề xuất; phí chưa biết, tiền trả trước, coupon, mapping/kho/threshold và xử lý mất dữ liệu cần PM-18 xác nhận. Quy tắc nghiệp vụ ở trên giữ nguyên. 156.2/156.3, 157 và 158 chỉ bắt đầu sau khi chủ dự án duyệt kỹ thuật. Không bật production.
