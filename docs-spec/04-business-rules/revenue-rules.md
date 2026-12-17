# BR-REV — Doanh thu

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.



- Ghi nhận phần tiền hàng đã thanh toán đủ điều kiện theo từng lần thanh toán, sau giảm giá. Loại phí vận chuyển thu hộ.
- COD ghi nhận khi xác nhận đã thu tiền. Cọc ghi nhận khi đã phân bổ vào đơn bán. Thu công nợ chỉ ghi phần tiền mới thu. Xử lý lặp sự kiện thanh toán không tăng doanh thu lần nữa.
- Trả hàng giảm doanh thu tiền thực thu theo phần tiền hàng thực hoàn đủ điều kiện; chỉ tính một lần. Theo SRET-D66–67 (04/12/2026), cấn trừ nghĩa vụ chưa thu không phải thực chi và không tự làm giảm doanh thu tiền thực thu. Quy tắc này làm rõ câu cũ “hoàn tiền hoặc giảm nghĩa vụ thanh toán”; không tự mở rộng sang báo cáo doanh thu dồn tích.
- Mỗi hóa đơn có thanh toán đủ điều kiện chỉ tính một lần trong một ngày.
- Cho phép doanh thu thuần âm. Khi kỳ trước bằng 0, hiển thị dấu `—`. Kỳ trước âm và cách xác định cùng kỳ khi hai tháng khác độ dài chờ DEP-DASH-011.

## Xếp hạng SKU và phân bổ

- Số lượng bán thuần lấy lượng bán hoàn tất trừ lượng trả đủ điều kiện theo module nguồn, quy về đơn vị cơ sở.
- Phân bổ giảm giá toàn đơn theo tỷ trọng tiền hàng và khoản thanh toán theo tỷ trọng tiền hàng sau giảm. Tổng tiền phân bổ phải khớp số tiền nguồn. Làm tròn và đơn giá trị 0 chờ DEP-DASH-001.
- Ví dụ hai SKU 600.000 đ và 400.000 đ, giảm toàn đơn 100.000 đ. Tiền hàng sau giảm lần lượt là 540.000 đ và 360.000 đ. Khi thanh toán 450.000 đ tiền hàng, ghi nhận 270.000 đ và 180.000 đ.
- Dùng mã SKU làm thứ tự phụ khi đồng hạng. Điều kiện lấy giá trị 0 hoặc âm và quy tắc đồng hạng toàn báo cáo chờ DEP-DASH-014.

## Đặt hàng — hợp đồng BOOK-D48–53

Phiếu đặt riêng không tạo doanh thu bán hàng. Khoản đã thực nhận có chứng từ liên kết; khi phân bổ vào hóa đơn đủ điều kiện không thu/tạo phiếu thu lại hoặc tính doanh thu trùng. Chuyển toàn bộ phần chưa xử lý và áp dụng cọc chưa phân bổ đã chốt BOOK-D101–112. Chi tiết chia hóa đơn, hoàn tiền, phân bổ phí/COD, cutoff và nghiệm thu cọc qua kỳ và Sổ quỹ Pending. [BR-BOOK](booking-rules.md).

## Trả hàng bán — SRET-D60–70

Cấn nợ chỉ hóa đơn gốc, không sinh tiền chi; tiền hoàn thực tế đủ điều kiện giảm tiền hàng đã ghi nhận đúng một lần, loại ship thu hộ. Nghĩa vụ chưa hoàn theo dõi riêng. Phân bổ refund/phí/COD, cutoff, dữ liệu nguồn và các loại ngoài theo hóa đơn còn Pending. [BR-SRET](sales-return-rules.md)

## Vận đơn — SHIP-D64–72

COD dự kiến không là tiền thực thu; giao thành công không tự xác nhận thu tiền. Chỉ ghi nhận sự kiện thực thu hợp lệ một lần theo BR-REV; không thu trùng cọc, loại phí thu hộ khỏi doanh thu tiền hàng. Custody, đối soát nội bộ, phân bổ ship và cutoff còn Pending. [BR-SHIP](shipment-rules.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](delivery-rules.md).


## Liên kết Khách hàng — CUS v1.0 (04/12/2026)

Tổng bán hồ sơ không đồng nghĩa doanh thu. Thu nợ cũ chỉ ghi khoản thực thu đủ điều kiện đúng ngày thu một lần; phân bổ lại/điều chỉnh không có tiền không tạo doanh thu. Không thay Top khách lẻ.

Nguồn chuẩn: customer-rules.md (BR-CUS).

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Cashbook thực thu/chi và BR-REV là hai đại lượng khác nhau. Cọc khi thu vào quỹ chưa là doanh thu, ghi khi phân bổ vào hóa đơn đủ điều kiện; không thu lại. Thu nợ chỉ phần tiền mới đủ điều kiện, refund thực chi phần hàng, phí ship thu hộ không tính; chưa phân bổ/cutoff qua kỳ và reversal vẫn Pending. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).

## Báo cáo cuối ngày (05/12/2026)

REPORT-D046–064: dùng BR-REV làm canonical, mặc định kỳ thanh toán/ghi nhận đủ điều kiện, phân biệt ngày bán; không nhân giá trị hay SL theo số lần thu. Cọc đủ điều kiện theo allocation, không sinh thu lần hai; các gate cutoff và hoàn tiền giữ nguyên. [BR-REPORT](report-daily-rules.md).

## Báo cáo bán hàng (05/12/2026)

[BR-RSALES](report-sales-rules.md) dùng BR-REV cho doanh thu thực thu mặc định; ngày bán là cơ sở giá trị giao dịch riêng. Lợi nhuận gộp bắt buộc match giá trị giao dịch và giá vốn lịch sử; không trừ trực tiếp cost từ tiền thực thu khác cơ sở. Các gate nguồn giữ nguyên.
