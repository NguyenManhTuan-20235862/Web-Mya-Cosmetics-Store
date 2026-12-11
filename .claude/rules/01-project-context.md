# Bối cảnh dự án

- Nguồn nghiệp vụ theo thứ tự ưu tiên:
  1. `docs/adr/`.
  2. `docs-spec/07-management/decision-log.md` và SFB-01–10 trong `docs-spec/08-system-review/System_Functional_Baseline_v1.0.md`.
  3. Screen Spec, business rule, AC/TC trong `docs-spec/`.
  4. `docs/progress/`.
- Khi tài liệu mâu thuẫn, theo nguồn đứng trước. `docs/kiotviet-inventory-spec.md` là tài liệu lịch sử. Phần giữ hàng, webhook đơn ngoài và HĐĐT trong `docs/inventory-system-architecture.md` đã bị ADR thay thế.
- Kiểm tra route, controller, migration và test để biết chức năng nào đã chạy. Hiện có danh mục hàng hóa, nhập kho, thẻ kho và PDF phiếu nhập. Module khác phải xác nhận theo mã nguồn trước khi trình bày là đã triển khai. Các màn xem thử (component `*Preview`, dữ liệu `*-preview-data.ts` trong `apps/web/src/features`: sổ quỹ, khách hàng, đơn hàng, báo cáo, nhân viên…) chỉ chạy bằng dữ liệu mẫu, chưa có API; không coi là đã triển khai.
- Phạm vi go-live theo ADR 0006: một cửa hàng, một kho. Có POS, đơn web thành Phiếu đặt, Sổ quỹ, 3 báo cáo. Không có Kênh bán, lô/HSD, HĐĐT. Màn hoặc thao tác ghi "Hoãn" hay "Ẩn" trong ADR không được bật trên UI hay API.
- Gặp điểm Pending chưa có ADR hoặc DEC thì dừng và nêu rõ, không tự suy ra quy tắc từ ảnh tham chiếu.
- Khi làm UI, dùng luồng nghiệp vụ tham chiếu KiotViet và nhận diện Mya; gọi skill `mya-inventory-ui`. Kho dùng `mya-stock-transaction`; đơn, POS, thanh toán, Sổ quỹ dùng `mya-sales-order`; tích hợp website dùng `mya-origin-integration`.
