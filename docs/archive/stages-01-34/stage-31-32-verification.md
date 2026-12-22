# Danh sách hàng hóa · Kiểm chứng chặng 31–32 · 17/12/2026

**34/44 HH đã nghiệm thu; không đánh dấu thêm.** Phạm vi mới được kiểm trên bản thử cô lập.

## Chặng 31 · Phiếu đặt → hóa đơn tiền mặt tại quầy

- Admin trên bản thử có thể mở phần xác nhận từ **Đơn hàng → Phiếu đặt**. Mở phần xác nhận không ghi tồn hay ghi tiền.
- Chỉ chuyển toàn bộ một phiếu đang mở, lập thủ công, cho khách lẻ và không có cọc. Giá lấy từ snapshot của từng dòng; không tự tính lại theo Bảng giá chung vừa thay đổi. Hệ thống kiểm lại SKU, đơn vị bán, quỹ, tiền đủ và tồn thật trong kho thử.
- Khi thành công, hóa đơn liên kết từng dòng gốc; tồn, sổ quỹ và trạng thái phiếu cùng cập nhật hoặc cùng hoàn tác. Khách đặt giảm đúng một lần; gửi lại cùng khóa trả cùng kết quả. Trả hàng tại quầy không mở lại phiếu đã chuyển. Không cho hủy phiếu đã chuyển.
- Điểm ghi chỉ bật cho Admin khi fixture đặt `LOCAL_POS_FIXTURE=1` ở `NODE_ENV=test` với PostgreSQL loopback và tên database hậu tố `_test`. Chưa có luồng thanh toán thực, chuyển khoản, cọc, công nợ, in hóa đơn, nhiều lần chuyển hoặc giao hàng.

## Chặng 32 · Tồn khả dụng website

- Hợp đồng đọc nội bộ từ kho và phiếu đang mở: `max(0, tồn thực tế − lượng chưa xử lý)`, theo đơn vị cơ bản. Không trả SKU ngừng kinh doanh, cơ bản không bán trực tiếp, thiếu giá hoặc không tồn tại. Phân biệt SKU thật đang hết hàng với SKU không hợp lệ.
- Đã kiểm nháp → mở → hủy và đối chiếu phép trừ trước/sau khi chuyển hóa đơn. Bán tại quầy kiểm theo tồn thực tế, không dùng công thức giữ hàng của web.
- Chưa kết nối Origin. [Bản nháp giao thức ARC-07](../../progress/arc-07-origin-draft.md) ghi rõ phần phải thống nhất trước tích hợp; không coi là hợp đồng đã duyệt.

## Bằng chứng và trạng thái

- PostgreSQL thử: 177 ca unit/tích hợp trên 34 bộ test, chạy tuần tự. Một lượt song song gặp tranh chấp introspection khi test khác xóa schema, không tái diễn ở lượt tuần tự.
- Chromium: 95 ca hồi quy đạt; các route phụ chưa giả lập có log proxy. Playwright đầu-cuối: hai ca Phiếu đặt qua UI/API/DB thực trên fixture. Ca mới xác nhận Khách đặt 2 → 0 và tồn 5 → 3; tải lại không thay đổi. OpenAPI/client, lint, TypeScript, build và diff kiểm đạt.
- Migration 023 đã chạy trên PostgreSQL thử; ca rollback chặn xóa liên kết khi đã có hóa đơn. Không chạy migration trên Store thật.
- **HH11/HH35/HH38** có thêm bằng chứng local, chưa chốt Origin và giao hàng. **HH12/HH32/HH36** vẫn ẩn Dự kiến hết hàng vì nguồn bán/trả chưa đủ độ phủ. **HH30/HH33/HH42** chưa đủ nguồn/toàn bộ quyền và chứng từ; **HH44** còn staging thật. Không deploy, không dùng dữ liệu thật.
