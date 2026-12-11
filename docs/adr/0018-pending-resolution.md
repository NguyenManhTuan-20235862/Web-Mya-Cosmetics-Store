# ADR 0018 · Chốt các Pending nghiệp vụ còn lại trong Screen Spec

**Trạng thái** · Đã chốt ngày 12/12/2026, người quyết định: chủ dự án.

## Bối cảnh

[Đối chiếu Pending với ADR v1.0](../../docs-spec/08-system-review/System_Pending_Resolution_v1.0.md) rà 695 dòng "Pending" trong 44 Screen Spec:

- phần lớn đã có ADR/DEC, thuộc màn hoãn, hoặc chỉ thiếu chi tiết giao diện;
- còn 7 câu nghiệp vụ (Q1–Q7) chưa có quyết định.

## Quyết định

| Mã | Chủ đề | Quyết định |
|---|---|---|
| DEC-PND-001 | Lùi ngày chứng từ (Q1) | Không cho lùi ngày. Ngày của phiếu nhập, trả hàng nhập, trả hàng bán, hóa đơn, phiếu thu/chi = lúc hoàn thành/ghi nhận (giờ VN). Ngày trên hóa đơn của NCC lưu ở trường tham chiếu, không ảnh hưởng tồn và giá vốn. |
| DEC-PND-002 | Trả hàng nhập khi NCC chưa hoàn tiền (Q2) | Giá trị trả giảm công nợ phải trả NCC. Nếu đã trả NCC đủ, phần chênh thành khoản NCC nợ lại (công nợ NCC âm). Khi nhận tiền thì lập phiếu thu tay tham chiếu phiếu trả. |
| DEC-PND-003 | Mốc thời gian giao (Q3) | Thời gian giao = ngày giao dự kiến nhập trên phiếu đặt/vận đơn. Thời gian hoàn thành = lúc vận đơn chuyển "Đã giao". Số ngày chờ = số ngày từ ngày đặt tới hôm nay của phiếu đặt chưa hoàn tất và chưa hủy. |
| DEC-PND-004 | Số lượng x/y trên phiếu đặt (Q4) | x = lượng đã chuyển sang hóa đơn còn hiệu lực, y = lượng đặt. |
| DEC-PND-005 | Giảm giá (Q5) | Có giảm giá dòng và giảm giá toàn phiếu. Giảm toàn phiếu (kể cả coupon web, DEC-INT-008) được phân bổ vào dòng theo tỷ lệ thành tiền sau giảm dòng, làm tròn half-up tới đồng, phần dư dồn vào dòng cuối. Doanh thu và lợi nhuận theo hàng dùng giá trị sau phân bổ. |
| DEC-PND-006 | Sửa hóa đơn, vận đơn sau ghi nhận (Q6) | Chỉ sửa ghi chú, người bán, thông tin người nhận, ngày giao dự kiến khi chưa lấy hàng; mọi lần sửa có audit. Dòng hàng, giá, giảm giá, tiền không sửa: muốn đổi thì hủy (nếu chưa xuất kho, theo DEC-CXL-002) và lập lại. |
| DEC-PND-007 | Thao tác ẩn ở go-live (Q7) | Ẩn: Gộp đơn, Kết thúc phiếu đặt, Trả nhanh, Hoàn tiền riêng, tách nhiều vận đơn trên một hóa đơn, Mã đối soát và tiền bồi hoàn, VAT và giảm thuế, lọc Trạng thái in, dòng phụ cùng SKU ở POS, thêm mới hàng hóa từ POS, Trả hàng nhập không có phiếu nhập gốc, thêm dòng/giảm giá khi trả hàng nhập, tạo nhiều biến thể từ Kiểm kho, Thiết lập giá trong phiếu nhập, Import NCC. Giữ: Sao chép chứng từ (tạo nháp mới, không chép tiền, thanh toán, vận đơn), Đổi khách theo BOOK-D99, Hoàn cọc theo DEC-PAY-002. |

## Hệ quả

- Không còn câu nghiệp vụ nào trong Screen Spec chờ chủ dự án ở phạm vi go-live. Pending còn lại được xử lý theo mục 1 của tài liệu đối chiếu.
- Mỗi mục "Ẩn" ở DEC-PND-007 cần test xác nhận UI không hiện và API không tồn tại.
- DEC-PND-005 ảnh hưởng hóa đơn/POS (BE), báo cáo Bán hàng và Hàng hóa (DEC-RPT-001), nhận đơn web có coupon.
