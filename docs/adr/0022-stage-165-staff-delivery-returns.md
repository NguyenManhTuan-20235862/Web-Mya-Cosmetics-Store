# ADR 0022 · Quyền giao hàng, nhận trả và thêm khách nhanh

**Trạng thái** · Chủ dự án đã chốt ngày 24/12/2026 (kế hoạch chặng 165).

| Mã | Quyết định |
|---|---|
| DEC-165-001 | Staff được giao hàng và nhận trả hàng khi Admin cấp quyền riêng; không tự cấp quyền cũ hoặc mới. API đọc lại quyền mỗi lần gọi. |
| DEC-165-002 | Staff không bán thiếu; COD là nghĩa vụ thu hộ, không phải bán thiếu. Staff không giảm giá khi lập đơn giao, trừ giữ nguyên giảm giá đã chốt của phiếu đặt nguồn. Tiền trả trước cần quyền `invoice.payment.collect`. |
| DEC-165-003 | Xác nhận COD, khoản hãng nợ, hoàn tiền, hủy hóa đơn giao, phân người phụ trách, sửa người bán, thiết lập và tổng quan giao hàng, xuất vận đơn/phiếu trả, Sổ quỹ vẫn chỉ Admin. |
| DEC-165-004 | Dùng lại form/API khách hàng để thêm nhanh tại Bán hàng và Đặt hàng, cần `customer.create`, giữ nguyên giỏ và tab, cảnh báo trùng số, lặp lưu không tạo thêm khách. |
| DEC-165-005 | Không hóa đơn điện tử; không mở thêm phạm vi đã hoãn của ADR 0006 và 0018. |

## Danh mục quyền mới

| Quyền | Cho phép | Cần có trước |
|---|---|---|
| `shipment.view` | Xem vận đơn mình lập hoặc được giao phụ trách | `invoice.view`, `customer.sensitive.view` |
| `shipment.view.others` | Xem vận đơn của người khác | `shipment.view` |
| `shipment.create` | Lập hóa đơn giao hàng | `shipment.view`, `invoice.create` |
| `shipment.process` | Chuyển trạng thái giao; nhận hàng hãng chuyển hoàn | `shipment.view` |
| `sales_return.view` | Xem phiếu trả của hóa đơn mình được xem | `invoice.view` |
| `sales_return.create` | Nhận hàng khách trả tại quầy và từ đơn đã giao | `sales_return.view` |

Phạm vi xem áp dụng đồng nhất ở chi tiết, in, danh sách, tổng, bộ lọc và đường dẫn gọi trực tiếp; ngoài phạm vi trả 404. Staff in hóa đơn giao, vận đơn và phiếu trả cần thêm `invoice.print`. API không trả giá vốn, thông tin quỹ, phiếu thu chi hay nợ hãng cho Staff; vẫn hiện khoản khách cần thanh toán. Staff nhận trả ghi tồn và nghĩa vụ hoàn đúng như Admin, không trực tiếp chi trả; phiếu còn phải hoàn hiện “Chờ Admin hoàn tiền” và Admin có bộ lọc. Gửi lặp không tăng tồn/nợ/quỹ lần hai.

Vận đơn luôn có điện thoại, địa chỉ người nhận và ghi chú, nên cấp `shipment.view` bắt buộc kèm quyền xem thông tin liên hệ. Tiền đã thu và còn phải thu trên hóa đơn, dòng tổng và tệp xuất chỉ Admin thấy; Staff xem tiền cần thu ở vận đơn. Staff lập đơn giao từ phiếu đặt chỉ thấy tổng cọc còn trừ được; nhận cọc, hoàn cọc và bán tại quầy từ phiếu đặt vẫn chỉ Admin.

## Quan hệ với ADR và đặc tả cũ

- Bổ sung ngoại lệ quyền có điều kiện cho phạm vi Admin-only giao hàng và nhận trả ở ADR 0004, 0013, 0014 và danh mục quyền; quyền hủy/hoàn tiền/COD không đổi.
- Giữ nguyên điều kiện nhận trả của đơn giao đã đối soát COD hoặc ghi nhận nợ hãng, các công thức tiền, tồn và doanh thu theo ADR 0013, 0014, 0021.
- Bổ sung thêm khách nhanh vào màn đặt/bán; không mở quyền dữ liệu nhạy cảm hoặc quyền tạo khách mặc định.
- ADR là quyết định nghiệp vụ, không phải bằng chứng triển khai hay nghiệm thu.
