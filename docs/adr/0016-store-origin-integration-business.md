# ADR 0016 · Tích hợp Store–Origin: phần nghiệp vụ

**Trạng thái** · Phần nghiệp vụ đã chốt ngày 12/12/2026 (việc PM-18 trong lịch dự án), người quyết định: chủ dự án. Phần kỹ thuật do ARC-07 soạn, chủ dự án duyệt ngày 23/12/2026 (mục cuối ADR này).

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
  - "Sắp hết" khi tồn khả dụng từ 1 đến 5 (ngưỡng do Store giữ, mặc định 5; sửa ngày 23/12/2026 theo DEC-INT-016).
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

## Phần kỹ thuật (chốt 23/12/2026)

Chi tiết endpoint, mã lỗi, sự kiện, phục hồi và khảo sát mã Origin ở [hợp đồng ARC-07](../progress/arc-07-origin-draft.md).

| Mã | Phạm vi | Quyết định |
|---|---|---|
| DEC-INT-010 | Nhận thay đổi | Origin hỏi Store mỗi 15–30 giây, không dùng webhook |
| DEC-INT-011 | Xác thực | Keycloak, tài khoản máy–máy riêng cho từng môi trường |
| DEC-INT-012 | Phí giao | Phải có phí mới nhận đơn; miễn phí thì gửi rõ 0 |
| DEC-INT-013 | Trả trước trên web | Luôn bằng 0 cho tới khi có cổng thanh toán thật |
| DEC-INT-014 | Coupon | Trừ lượt khi Store nhận đơn; đơn hủy trước khi lập hóa đơn thì trả lại lượt |
| DEC-INT-015 | Ghép khách | SĐT trùng nhiều khách hoặc khách đã ngừng thì ghi Khách lẻ kèm cảnh báo |
| DEC-INT-016 | Ngưỡng Sắp hết | Store giữ, mặc định 5; thay việc dùng `low_stock_threshold` của Origin |

Được bắt đầu 156.2, 156.3, rồi 157 và 158. Production vẫn tắt cho tới khi có quyết định Go.
