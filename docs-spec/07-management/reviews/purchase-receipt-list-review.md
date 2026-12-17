# Review — SCR-PUR-IMP-001 v1.0 giới hạn

- 9 ảnh; 46 quyết định đã xác nhận (bao gồm quyết định hoãn); 11 feature, 24 BR, 26 cặp AC/TC.
- 20 cột tham chiếu, bỏ 2, còn 18; 6 mặc định. 15 dòng ảnh → 20 theo quyết định.
- Đối chiếu Inventory, Product, Price, NCC: duy nhất tồn cơ sở, last purchase/giá vốn chưa khóa, không dùng Cần trả NCC như nợ toàn NCC, không post từ draft. Common date/columns/export được tái sử dụng với trường ngày nhập riêng.
- Các chức năng Pending không bật; IMP-002 chưa có ảnh, Trả hàng nhập chưa phân tích. Không nghiệm thu production hoặc chạy test ứng dụng.
- [Spec](../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md), [tham chiếu](../../01-reference-analysis/mua-hang/nhap-hang/reference-notes.md), [BR](../../04-business-rules/purchase-receipt-list-rules.md), [AC/TC](../../06-testing/mua-hang/nhap-hang/purchase-receipt-list-ac-tc.md), [dependency](../dependency-register.md).
- Chi tiết kỹ thuật đề xuất được phân biệt với quyết định đã xác nhận. Không ghi file trên ổ D, không đổi code.
