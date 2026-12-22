# Chặng 111 · Nền Trả hàng bán (RET-001)

## Căn cứ và phạm vi

- [RET-001](../../../docs-spec/02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md), [BR-SRET](../../../docs-spec/04-business-rules/sales-return-rules.md), [AC/TC Trả hàng bán](../../../docs-spec/06-testing/don-hang/tra-hang/sales-return-ac-tc.md); áp dụng [ADR 0006](../../adr/0006-go-live-scope.md), [0010](../../adr/0010-cost-contract.md), [0013](../../adr/0013-payment-and-cod.md), [0014](../../adr/0014-cancel-reversal-matrix.md) và [0019](../../adr/0019-inventory-ledger.md) trước mô tả cũ khi có mâu thuẫn.
- Schedule Store.xlsx, tab Chi tiết: BE-17 dòng 122 đang làm; FE-15 dòng 129 chưa bắt đầu. Làm trước Nhân viên theo thứ tự đã thống nhất; không đổi trạng thái Schedule ở chặng này.
- Nền đối chiếu: main tại `e3e71c4`, đã hợp nhất #27/#28. Chặng 34 có `confirmLocalPosReturn`, `sales_pos_returns` và `sales_pos_return_lines`. Hàm thử trả theo hóa đơn tiền mặt cũ, yêu cầu đúng tài khoản thu và khoản thu khớp nguồn (trừ hóa đơn 0 đồng), từ chối hóa đơn có tender mới. Kiểm thử hiện có bao phủ trả một phần, giá gốc, phiếu chi, gửi lại và vượt lượng còn lại. Đây không phải API tạo phiếu hoàn chỉnh và không chứng minh hoàn tiền phương thức kết hợp, cấn nợ, hoàn sau thu COD hay quyền Staff.
- Chặng 111 chỉ tài liệu. Chặng 112 đọc dữ liệu thật của phiếu đã ghi nhận; không đưa chuyển hoàn vận đơn hay trả hàng nhập vào danh sách RET-001. RET-002 tiếp tục hoãn theo ADR 0006, không mở phiếu nháp hoặc thao tác tạo/sửa/hủy/hoàn tiền ở chặng 112. Phiếu đã hoàn thành không hủy theo ADR 0014.

## Hợp đồng đọc cho chặng 112

Hai endpoint trong môi trường thử theo cổng DEV hiện hành, chỉ Admin; API kiểm quyền trước khi truy vấn, giao diện không hiện menu cho Staff. Không có thay đổi schema hoặc nghiệp vụ ghi để hiển thị danh sách. Không cấp quyền gián tiếp vào Hóa đơn, Khách hàng hay Sổ quỹ: mỗi đích tự kiểm quyền; không có quyền thì không dựng liên kết hoặc làm lộ chi tiết bị bảo vệ.

| Endpoint | Hợp đồng |
| --- | --- |
| `GET /api/v1/sales-returns` | `{items,total,page,pageSize}`; nguồn duy nhất là phiếu trả theo hóa đơn đã ghi nhận. Lọc `code`, `invoiceCode`, `product` (SKU/tên lịch sử), `customer` (mã/tên snapshot), `from`, `to`, `page`, `pageSize`. UI mở với tháng hiện tại theo ngày ghi nhận trả tại Việt Nam, API không tự thêm bộ lọc khi tham số bỏ trống. Không gửi/sử dụng số điện thoại trong tìm kiếm. |
| `GET /api/v1/sales-returns/{id}` | Chi tiết đầu phiếu, lý do, dòng hàng từ hóa đơn gốc và lịch sử phiếu chi thật liên kết trực tiếp; không phát sinh giao dịch hoặc tự suy diễn tình trạng tiền từ trạng thái hàng. |

- `page`: số nguyên 1–10000 (mặc định 1); `pageSize`: 10/20/50/100 (mặc định 20). Ngày ISO `YYYY-MM-DD`, đầu ngày từ và trước đầu ngày liền sau ngày đến, UTC+07:00. Mốc chặng 34 chỉ có ngày hoàn thành, không tự gán một ngày tạo riêng. Sắp xếp `completedAt DESC, id DESC`; đếm và lấy dòng trên cùng snapshot đọc; truy vấn theo dòng hàng bằng EXISTS để không nhân bản phiếu. Khi phát sinh nguồn có ngày tạo xác minh được thì đối chiếu lại tiêu chí thứ tự của RET-001.
- Chuỗi tìm được trim, tối đa 100 ký tự, không ký tự điều khiển; khớp chuỗi theo nghĩa đen, không dấu/không phân biệt hoa thường. AND giữa các trường; OR giữa mã/tên trong cùng trường. Query sai, ngày đảo hoặc ID sai định dạng: 422; chưa xác thực: 401; thiếu quyền: 403; không tìm thấy phiếu hợp lệ sau kiểm quyền: 404. Dùng định dạng lỗi chuẩn của app và `Cache-Control: no-store`.
- Đầu phiếu: `id, code, invoiceId, invoiceCode, completedAt, status, customerCode, customerName, returnValueVnd, paidRefundVnd`. Chỉ trạng thái `COMPLETED` ở nguồn đầu tiên. Tên/mã khách từ snapshot, thiếu thì null, không lấy tên hiện tại và không tự gán khách lẻ. Dòng chi tiết: `id, invoiceLineId, sku, name, unitName, factor, quantity, quantityBase, unitPriceVnd`; dữ liệu của dòng bán được lưu tại lúc bán. Giá vốn không nằm trong payload đọc ban đầu; không suy giá vốn từ đơn giá. Lịch sử thanh toán gồm chứng từ chi có nguồn đối chiếu, mã, thời điểm, phương thức và số tiền thực chi. Không có liên kết hoặc không đối chiếu được thì không dựng mã phiếu hoặc tiền đã chi.
- Giá trị phiếu trả và tiền thực chi là hai trường khác nhau; dùng chuỗi VND nguyên, không suy `paidRefundVnd` từ `refund_vnd`. Chỉ đưa giá trị trả lịch sử khi đã xác minh nghĩa của dữ liệu nguồn. Số 0 chỉ dùng khi có căn cứ (ví dụ phiếu giá trị 0); không đủ dữ liệu trả null. Số cần hoàn còn lại không suy trừ nếu chưa có đủ nghĩa vụ đã xác minh. Chi tiết chỉ hiển thị trường và cột có nguồn. Dòng tổng theo toàn bộ tập lọc chỉ mở khi mọi số liệu thành phần đối chiếu được.
- Giao diện: loading, empty, error có thử lại, forbidden tách riêng; chi tiết inline và lịch sử chỉ đọc. Hoãn sao/cấu hình cột và xuất nếu chưa có dữ liệu/quyền phù hợp; chưa mở lọc người nhận trả, vận đơn, cột phí/thuế, in, sao chép, sửa ghi chú hay nút “+ Trả hàng”. Không biểu diễn tính năng hoãn bằng thao tác giả.

## Quy tắc triển khai và checklist chặng 112–116

| Chặng | Bằng chứng phải có | Trạng thái |
| --- | --- | --- |
| 112 | Tháng VN đúng biên; tìm không dấu, ký tự wildcard theo nghĩa đen; phân trang/tổng không nhân bản; snapshot không đổi khi sửa danh mục; thiếu dữ liệu không thành 0; kiểm quyền, link và không lộ PII; luồng UI danh sách/chi tiết. So với TC-SRET-01/02/05/12/13/15–17/19 trong phạm vi nguồn bật. | Chưa chạy |
| 113 | Chỉ đọc nguồn hóa đơn đủ điều kiện trước; kiểm lượng lũy kế theo ID dòng gốc và hệ số lịch sử, không gộp hai dòng cùng SKU; yêu cầu vượt lượng và dữ liệu nguồn thiếu phải bị chặn. Phân bổ giá ròng gốc lũy kế (100đ / 3 đơn vị phải bảo toàn 100đ); giá 0 hợp lệ. TC-SRET-20–26. | Chưa chạy |
| 114 | Khi hợp đồng ghi nhận được phép bật: khóa dòng xuất thực tế trong giao dịch, dùng lại khóa/giới hạn `source_movement_id` của Inventory. Đối chiếu cùng nguồn giữa `DELIVERY_RETURN` và `SALES_RETURN`; chống nhập lại hai lần kể cả hai yêu cầu đồng thời. Chỉ thực nhận hàng đủ điều kiện mới nhập theo giá vốn lúc xuất; chưa xuất hoặc thiếu giá vốn thì chặn, hàng hỏng không vào tồn bán được. TC-SRET-27–33. | Chưa chạy |
| 115 | Tách nhận hàng, giảm nợ còn lại của đúng hóa đơn và hoàn khoản thực thu đủ điều kiện. Ví dụ hóa đơn 1 triệu, thực thu 700k, còn nợ 300k, trả 400k → chỉ giảm nợ 300k của hóa đơn nguồn, nghĩa vụ hoàn 100k; chưa chi không có phiếu chi. Nếu thực chi 50k đúng nguồn thì chỉ ghi PC 50k, còn nghĩa vụ 50k. Không tự đảo COD, bù qua hóa đơn khác, tái sử dụng tiền cọc hoặc tự suy diễn phân bổ tender. TC-SRET-34 trở đi, chỉ bật phần có nguồn/quyền đã xác minh. | Chưa chạy |
| 116 | Quyền và thu hồi quyền, giao dịch lỗi rollback không để dư chứng từ, thử lại không ghi trùng; đối chiếu số lượng, tiền, công nợ và lịch sử trên PostgreSQL thử và trình duyệt. Không chạy dữ liệu thật, không deploy, không merge. | Chưa chạy |

Ba ca nghiệm thu độc lập, không lấy kết quả ca này thay ca khác:
1. **Hóa đơn POS đã thanh toán:** bán 2 đơn vị, trả 1 đơn vị đủ điều kiện. Giữ hóa đơn gốc, giá ròng và giá vốn lịch sử; chứng minh một lần nhập kho, một lần thực chi nếu đã xác nhận, chặn lần trả vượt. Dùng cả nguồn POS mới đã đủ điều kiện khi nghiệm thu ghi, không chỉ luồng tiền mặt thử cũ.
2. **Chuyển hoàn trước thu COD:** theo chặng 110; chỉ nhận lại hàng đủ điều kiện đã xuất, không hoàn tiền chưa thu. Nghiệm thu giao nhau với RET theo cùng nguồn xuất; chặng 110 hiện không phải bằng chứng nghiệm thu TC-08 trả hàng bán.
3. **Trả sau khi đã thu COD:** để ngoài luồng ghi cho tới khi xác minh phân bổ tiền thực thu, phí và chứng từ đối soát. Không tự đảo batch COD hoặc mở hoàn tiền khi chưa có quyết định.

Không đóng BE-17/FE-15 ở chặng 111. Git: `feature/store-sales-return-foundation` cho 111–113, `feature/store-sales-return-workflow` cho 114–116; mỗi chặng một commit, hai PR phụ thuộc, không tự merge.
