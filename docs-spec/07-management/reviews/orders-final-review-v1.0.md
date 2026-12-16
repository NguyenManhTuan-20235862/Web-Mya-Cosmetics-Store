# Final Review toàn module Đơn hàng — v1.0 giới hạn
04/12/2026 · Rà soát tài liệu, không nghiệm thu production. 5/5 mục đã phân tích, 10 màn hình. RET-002 vẫn Draft v0.2; không tuyên bố toàn bộ module đạt v1.0 chức năng đầy đủ.
## 1. Phạm vi và trạng thái
| Mục | Màn | Quyết định theo baseline | Trạng thái |
|---|---|---:|---|
| Đặt hàng | BOOK-001/002/003 | 115 | v1.0.1 / v1.0 / v1.0; bổ sung quy tắc giao hàng, không tác động kho khi đặt |
| Hóa đơn | INV-001/002 | 60 + 131 | v1.0.2 / v1.0.3 sau đồng bộ DEL; hai tab chi tiết, ba mode bán |
| Trả hàng | RET-001/002 | 77 + xác nhận trực tiếp ảnh | RET-001 v1.0; RET-002 Draft v0.2, không tự duyệt hàng đổi |
| Vận đơn | SHIP-001 | 83 | v1.0.1 cập nhật lifecycle/kho |
| Quản lý giao hàng | DEL-001/002 | 77 | v1.0 giới hạn |
**543 quyết định đánh số** (115+60+131+77+83+77; không cộng xác nhận ảnh riêng và không coi các quyết định hoãn là tính năng hoàn tất). Không menu Đối tác giao hàng; một cửa hàng; kênh bán loại theo từng màn đã duyệt, không tự xóa ngoại lệ hóa đơn trực tiếp; Dòng tiền không có trong Quản lý giao hàng.
## 2. Rà soát liên module
| Điểm kiểm tra | Quy tắc hiện hành | Kết quả tài liệu |
|---|---|---|
| Đặt hàng và kho | Không giữ/trừ tồn ở BOOK; hóa đơn đang lập không tác động | Giữ |
| Hóa đơn giao hàng | Một vận đơn khi ghi nhận, Chờ xử lý | Chốt |
| Xuất kho | Đã lấy hàng, bàn giao thực tế; cost hợp lệ lúc xuất | Đã thay Pending cũ theo DEL-D54–57 |
| Bán tại shop | Mốc ghi nhận bán theo INV, không sinh vận đơn | Giữ |
| Giao lại/thành công | Không trừ tồn lần hai; invoice Hoàn thành khi giao thành công | Chốt nguyên tắc |
| Chuyển hoàn | Nhập thực nhận đã xuất đủ điều kiện; cost lịch sử; hóa đơn Không giao được | Chốt nguyên tắc; ngoại lệ còn mở |
| Trả hàng bán | Giới hạn lượng theo dòng gốc, không nhập trùng chuyển hoàn; cấn nợ gốc trước thực hoàn | Giữ; RET-002 posting còn mở |
| Cọc | Không thu lại khi chuyển BOOK → INV; khoản thực thu mới riêng | Giữ; cutoff/cọc dư/partial Pending |
| COD | Dự kiến khác thực thu và bàn giao; giao thành công không tự thu | Chốt nguyên tắc; Sổ quỹ Pending |
| Dashboard | Chỉ thực thu đủ điều kiện; phí thu hộ loại, hoàn thực chi hợp lệ giảm doanh thu; cấn nợ chưa thu không trừ lần nữa | Giữ |
| In | Cancel in không rollback hóa đơn/phiếu trả; trạng thái in vận đơn cần xác minh | Giữ |
| Báo cáo | DEL cùng nguồn SHIP/INV; không tự ghi trạng thái | Chốt |
## 3. Mâu thuẫn và phạm vi sửa
Các đặc tả/BR/flow/AC-TC cũ được bổ sung điều khoản ưu tiên DEL, các dòng quyết định lịch sử vẫn giữ để truy vết. Các report review cũ là bản lịch sử, không dùng để phủ định quyết định mới. Dependency Register phản ánh mốc xuất kho và vòng đời chính đã chốt, không đánh dấu đóng nghiệm thu. Không chỉnh mã nguồn. Đính chính ảnh RET-002 giữ nguyên: ảnh 5 và 6 là hai giao dịch khác nhau; Print/Cancel vẫn hoàn tất; Trả nhanh Pending. Không đồng nhất loại trả nhanh với bán nhanh.
## 4. Release gates chưa đóng
- RET-002: hàng đổi, ghi nhận tài chính hai vế, hoàn tiền riêng, trả nhanh; hủy đã hoàn tất, phí/VAT và xử lý hàng hỏng; không tự bật.
- BOOK: gộp, kết thúc, partial, hoàn cọc, x/y và mapping ngoại lệ; không giữ tồn.
- INV/SHIP/DEL: checkout UI và phương thức chi tiết, guard chuyển trạng thái, hủy, giữ hàng trước xuất, cost thiếu/tồn âm, nhận hàng thiếu/mất/hỏng, migration và chống trùng giao dịch; không tự bật posting chưa đủ hợp đồng.
- COD: xác nhận thực thu, tiền đang giữ và bàn giao, đối soát, phân bổ cọc/phí, hoàn tiền/chuyển hoàn; chờ Sổ quỹ và Customer/Revenue. Quy tắc thực thu đã chốt không tự xác nhận nguồn chưa rõ.
- RBAC, audit, API, tính nhất quán, template in/export, nghiệm thu end-to-end và xử lý cạnh tranh chưa hoàn tất.
## 5. Nguồn hiện hành
[Danh mục màn](../../00-overview/screen-inventory.md) · [BR-DEL](../../04-business-rules/delivery-rules.md) · [Dependency](../dependency-register.md) · [Booking review](booking-final-review-v1.0.md) · [Invoice review](invoice-final-review-v1.0.md) · [Return review v0.2](sales-return-consolidated-review-v0.2.md) · [Shipment review lịch sử](shipment-final-review-v1.0.md) · [Delivery review](delivery-final-review-v1.0.md).
## 6. Kết luận
Hoàn tất vòng phân tích và Final Review tài liệu cả năm mục. Các nghiệp vụ Pending ghi rõ, không production-ready; chưa thực thi AC/TC. Có thể tiếp tục module Khách hàng hoặc Bán hàng theo thứ tự user chọn; không cần tái phân tích 5 mục ngay.
