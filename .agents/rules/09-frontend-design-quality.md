---
paths:
  - "apps/web/src/**/*"
---

# Chất lượng thiết kế frontend

- Đọc [Design system Mya](../../docs/frontend-design-system.md) trước khi dựng hoặc chỉnh UI. Dùng các token, kích thước và trạng thái component trong tài liệu. Khi thay đổi token dùng chung, đồng bộ tài liệu với CSS và kiểm tra các màn đang sử dụng.
- Ưu tiên cách làm việc của nhân viên kho và thu ngân. Màn POS tối ưu thao tác nhanh: quét mã vạch, phím tắt, tìm SKU bằng bàn phím, thanh toán ít bước, in hóa đơn K80 (ADR 0012). Danh sách có tìm kiếm, bộ lọc và bảng. Tách màn lập phiếu khi đặc tả yêu cầu và làm rõ thao tác lưu tạm, hoàn thành và hủy.
- Dùng màu, kiểu chữ, biểu tượng và bố cục riêng của Mya. Các tài sản nhận diện cần có nguồn được phép sử dụng.
- Kiểm tra bố cục desktop và màn nhỏ, cuộn bảng, thứ tự Tab, focus, tương phản, nhãn đọc màn hình và phản hồi sau thao tác.
