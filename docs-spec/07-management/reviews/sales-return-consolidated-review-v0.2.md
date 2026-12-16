# Tổng hợp baseline Trả hàng bán — Review v0.2

**Ngày:** 04/12/2026. **Trạng thái:** RET-001 Functional Baseline v1.0 giới hạn; RET-002 v0.2 đã có ảnh và luồng chính, chưa phê duyệt toàn bộ hợp đồng ghi nhận. Đây là bản tổng hợp/rà soát, không phải Final Baseline v1.0 toàn module hoặc nghiệm thu production.

## 1. Phạm vi và bằng chứng

| Màn | Phiên bản | Ảnh | Kết luận |
|---|---|---:|---|
| RET-001 | v1.0 | 9 | 77/77 quyết định đã duyệt, gồm hoãn; 45 cặp AC/TC đã đặc tả |
| RET-002 | v0.2 | 6 | Luồng theo hóa đơn, chọn lượng, hàng đổi và hoàn tất trước in đã xác nhận; 12 cặp AC/TC bổ sung thiết kế, gồm gate Pending |
| Tổng | Review v0.2 | 15 | 57 cặp AC/TC đặc tả, chưa chạy; không cộng quyết định mới chưa duyệt vào 77 |

## 2. Baseline chức năng

| Phân nhóm | Phạm vi đã chốt / kế thừa | Còn mở |
|---|---|---|
| Danh sách | 20 mặc định; 10/20/50/100; sao cá nhân; selection export; 22 cột sau loại Chi nhánh/Kênh bán; bộ lọc và tìm kiếm; hai tab Thông tin/Lịch sử thanh toán | Gear/help, nguồn vận đơn, phí/thuế, export thực tế |
| Tạo phiếu | Chọn hóa đơn trước; tab trả; nhập lượng giới hạn; F3/F7; hàng đổi UI; hoàn tất rồi mở in, hủy in không hủy phiếu | Form hoàn tất/transaction, cap theo state, giá/fee edit, điều kiện nguồn và đổi hàng |
| Kho | Chỉ restock thực nhận đủ điều kiện và đã xuất; cost lịch sử; giá vốn bình quân đúng quy tắc; không đổi giá bán/nhập cuối | Hàng hỏng, cost thiếu/nhiều sự kiện/tồn âm, giao hàng |
| Tài chính | Cấn nợ gốc trước; chỉ thực chi mới có phiếu chi; cash/bank; theo dõi nghĩa vụ chưa hoàn; doanh thu thực thu giảm đúng thực hoàn đủ điều kiện | COD/ship/tax/fee; đổi hàng netting, nhiều chứng từ, bank confirmation, Sổ quỹ |
| Loại trả | Theo hóa đơn ưu tiên; Trả nhanh giữ Pending theo xác nhận mới | Chuyển hoàn, hoàn tiền riêng |

## 3. Luồng chính và invariant

Danh sách → + Trả hàng → modal chọn hóa đơn → tab trả → chọn lượng → kiểm nguồn, quyền, giá trị, thực nhận, công nợ → ghi nhận các sự kiện hợp lệ → in/bỏ in. Hàng đổi F7 là nhánh UI có bằng chứng nhưng chưa được bật ghi nhận trong baseline. Không ghi kho/tài chính ở bước lập; không trả quá lượng nguồn còn lại; không trùng restock, công nợ, chi tiền; không tạo chứng từ mới do in. Duy trì riêng trạng thái phiếu, nhận hàng và thanh toán.

## 4. Dữ liệu mẫu — đóng đính chính ảnh, giữ riêng hợp đồng hàng đổi

Ảnh 5: trả 16 đơn vị = 759.000, mua hàng đổi = 39.000, chênh hiển thị 720.000. Ảnh 6: giao dịch khác, chỉ minh họa print preview phiếu trả 759.000. Người dùng đã xác nhận hai giao dịch độc lập; không có sai lệch giữa hai ảnh. Đóng vấn đề bằng chứng ảnh. Hợp đồng hạch toán đổi hàng vẫn Pending vì chưa được xác nhận riêng, không phải do chênh lệch ảnh. Không suy diễn phiếu chi 720.000 đã thực chi; không đưa doanh thu 720.000 hoặc 759.000 vào báo cáo nếu chưa xác định khoản thực chi đủ điều kiện. Cần chốt thứ tự cấn nợ cũ, đối soát mua mới, thanh toán chênh hai chiều, phiếu thu/chi, COD, tồn kho hai vế và lỗi một vế. Khuyến nghị giữ luồng đổi hàng dưới feature gate đến khi đủ hợp đồng.

## 5. Phụ thuộc liên module

- Hóa đơn: sourceLineId, lượng bán hợp lệ, UOM lịch sử, giá ròng, giảm giá phân bổ, giá vốn xuất, hóa đơn nguồn giữ lịch sử; chỉ phiếu trả hoàn thành được tính theo cờ trả hàng đã chốt; không coi hoàn tiền và nhận hàng luôn cùng thời điểm.
- Inventory: restock đủ điều kiện, cost lịch sử, chống trùng. Đặt hàng giữ trung lập tồn kho, không phát sinh restock cho phiếu đặt.
- Customer/Sổ quỹ: cấn nợ chính hóa đơn, liability, cash/bank confirmed; liên kết chứng từ, không sửa trực tiếp lịch sử.
- Dashboard: chỉ hoàn thực chi đủ điều kiện làm giảm doanh thu tiền thực thu; không giảm trùng từ cấn nợ; phí thu hộ không tự coi là doanh thu. Hàng đổi chưa đủ hợp đồng phân bổ.
- Giao hàng: vận đơn trả/bán, COD, chuyển hoàn, thời điểm xuất/nhận, không có đối tác tích hợp.

## 6. Điều kiện để chốt toàn bộ module

RET-001 giữ v1.0; RET-002 cần chốt hợp đồng còn mở trước v1.0 toàn mục, đặc biệt hàng đổi, trạng thái, điều kiện nhận hàng, khoản thực chi và các gate kho/tài chính. Đã hoàn thành đợt rà soát và đính chính ảnh; chuyển sang Vận đơn và Quản lý giao hàng mà không chờ mọi phần Pending, nhưng chưa bật các nghiệp vụ chưa chốt. Không yêu cầu thao tác thật trên shop.

## 7. Tài liệu và kiểm thử

[RET-001](../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [RET-002](../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md) · [BR](../../04-business-rules/sales-return-rules.md) · [Feature](../../03-feature-specs/don-hang/tra-hang/sales-return-features.md) · [Flow](../../05-user-flows/don-hang/tra-hang/sales-return-flow.md) · [AC/TC](../../06-testing/don-hang/tra-hang/sales-return-ac-tc.md) · [Dependency](../dependency-register.md) · [Decision](../decision-log.md)

Chưa chạy test ứng dụng, không sửa code, không sửa thư mục ổ D, không nghiệm thu production. Các quyết định mới chỉ ghi đúng phần người dùng trực tiếp xác nhận; mọi diễn giải thêm có nhãn đề xuất/Pending.
