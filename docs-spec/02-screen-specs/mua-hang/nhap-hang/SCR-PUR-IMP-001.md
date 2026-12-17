# SCR-PUR-IMP-001 — Danh sách và chi tiết phiếu nhập hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn — 02/12/2026.** Chốt phạm vi UI, truy vấn và nguyên tắc vòng đời đã được người dùng xác nhận (46/46, gồm quyết định hoãn). SCR-PUR-IMP-002 đã có baseline giới hạn riêng; không chốt module Mua hàng toàn bộ, không nghiệm thu production. Nguồn: 9 ảnh tham chiếu và 46 đề xuất đã chấp thuận; ảnh bổ sung chưa có và được yêu cầu giữ Pending. Quy tắc dự án không phải khẳng định hành vi KiotViet đã kiểm chứng. Các chi tiết kỹ thuật chưa xác nhận được ghi rõ là đề xuất hoặc hợp đồng mở.

## 1. Mục tiêu, phạm vi và liên kết

Mua hàng chỉ gồm Nhà cung cấp, Nhập hàng, Trả hàng nhập; đề mục không click. Một shop, một kho. Màn này quản lý danh sách, chi tiết inline, tìm/lọc, sao, selection, cấu hình cột, xuất và điều hướng thao tác theo trạng thái. `+ Nhập hàng` điều hướng SCR-PUR-IMP-002, chưa mô tả form, post hay tính tiền. Không tích hợp hóa đơn đầu vào, không mua dịch vụ. Không thay đổi baseline Dashboard, Kiểm kho, Hàng hóa, Thiết lập giá hoặc NCC. Các nguồn nghiệp vụ: Inventory duy nhất ghi tồn/giá vốn; NCC đọc tổng mua và ledger, Thiết lập giá đọc giá nhập cuối; Sổ quỹ và Trả hàng nhập chưa chốt. Không suy ra công thức mới từ một phiếu mẫu.

## 2. Bố cục danh sách

- Sidebar có thể chứa bộ lọc trạng thái, kỳ, người tạo, người nhập. Ảnh có nút thu sidebar nhưng hành vi/persistence chưa chốt. Bỏ Số hóa đơn đầu vào. Toolbar: ô quick, mở advanced, `+ Nhập hàng`, `Xuất file` dropdown, cấu hình cột; bánh răng/dấu hỏi Pending, không bật.
- Table có checkbox (header chọn trang hiện tại là thiết kế đề xuất, không tự chọn toàn bộ các trang), sao từng dòng và sao header, 18 cột dữ liệu có thể cấu hình. Không tính checkbox/sao vào 18. Hàng tổng ngay dưới header có giá trị Cần trả NCC trong ảnh; nguồn tổng, trạng thái được cộng và định nghĩa Cần trả NCC đã chốt theo IMP2-D39 (xem mục cập nhật cuối), không dùng nợ hiện tại của NCC thay thế. Không hardcode 84.750.000. Mặc định 6 cột; tùy chỉnh theo tài khoản, ít nhất 1 cột; khôi phục mặc định, quyền xem trường tiền phải được kiểm ở server.
- Sắp xếp ngày tạo mới nhất, không theo ngày nhập; đề xuất tie-break ID ổn định. Phân trang mặc định 20; 10/20/50/100. Ảnh hiển thị 15 nhưng dự án chọn 20. Đổi lọc/tìm đưa về trang đầu và xóa selection, đóng detail (đóng detail là đề xuất UI); đổi trang giữ selection theo ID, không theo vị trí dòng. Thay đổi cỡ trang vẫn giữ selection nếu tập lọc không đổi là đề xuất nhất quán, chưa xác nhận riêng. Khi không còn quyền trên ID đã chọn, báo rõ và không âm thầm mở rộng export.
- Star riêng người dùng; filter quan trọng là điều kiện bổ sung, khi đổi filter reset selection. Không đổi dữ liệu nghiệp vụ. Selection phục vụ export, không có mutation hàng loạt. Empty phân biệt không có phiếu và không khớp lọc; lỗi tải có retry; skeleton/loading và giữ filter; phản hồi cũ không ghi đè dữ liệu mới.

### 2.1 Danh mục cột

| STT | Cột | Mặc định | Nguồn/ghi chú |
|---|---|---|---|
| 1 | Mã nhập hàng | Có | Mã tự sinh bất biến |
| 2 | Mã trả hàng nhập | Không | Mã phiếu trả liên quan; nhiều phiếu/trình bày Pending |
| 3 | Thời gian | Có | Ngày giờ nhập |
| 4 | Thời gian tạo | Không | Ngày tạo hệ thống |
| 5 | Ngày cập nhật | Không | Ngày cập nhật; semantics API Pending |
| 6 | Mã NCC | Có | Mã NCC |
| 7 | Nhà cung cấp | Có | Tên NCC; snapshot/lookup chờ hợp đồng |
| 8 | Người nhập | Không | Người nhập |
| 9 | Người tạo | Không | Người tạo bất biến |
| 10 | Tổng số lượng | Không | Tổng lượng; không coi là tồn vật lý nếu hỗn hợp đơn vị |
| 11 | Số lượng mặt hàng | Không | Số mặt hàng; quy tắc đếm dòng trùng Pending |
| 12 | Tổng tiền hàng | Không | Tổng tiền hàng; contract IMP-002 |
| 13 | Giảm giá | Không | Giảm giá phiếu; contract IMP-002 |
| 14 | Cần trả NCC | Có | P = giá trị phiếu sau giảm giá toàn phiếu, trước thanh toán; không suy ra là nợ hiện tại |
| 15 | Chiết khấu thanh toán | Không | Chiết khấu thanh toán; nguồn Sổ công nợ |
| 16 | Tiền đã trả NCC | Không | Tiền đã trả NCC; liên kết payment Pending |
| 17 | Ghi chú | Không | Ghi chú |
| 18 | Trạng thái | Có | Phiếu tạm/Đã nhập hàng/Đã hủy |

## 3. Tìm kiếm và bộ lọc

| Điều khiển | Quy tắc |
|---|---|
| Quick search | `Theo mã phiếu nhập`; không phân biệt hoa thường, hỗ trợ không dấu. Cơ chế debounce/partial match là thiết kế kỹ thuật cần chốt. |
| Advanced thu gọn | Mã phiếu, mã/tên hàng, mã/tên NCC; Mở rộng, Tìm kiếm. |
| Advanced mở rộng | Thêm ghi chú phiếu, ghi chú hàng hóa; Thu gọn giữ nội dung và điều kiện đang áp dụng; không tự xóa. |
| Trạng thái | DRAFT/Phiếu tạm, RECEIVED/Đã nhập hàng, CANCELLED/Đã hủy (mã logic, chưa API). Mặc định DRAFT và RECEIVED; bỏ hết = tất cả; OR trong nhóm. |
| Thời gian | Tháng này; dùng FT-COMMON-001: Hôm nay, Hôm qua, 7 ngày qua, Tháng này, Tháng trước, Tùy chỉnh. Lọc ngày nhập, không ngày tạo. Múi giờ kế thừa đề xuất UTC+7; contract ngày nhập theo IMP2-D02/D27; chi tiết hồi tố Pending. |
| Người tạo | Nhiều nhân viên, gồm inactive có nhãn; lọc theo ID. |
| Người nhập | Nhiều nhân viên, độc lập người tạo, gồm inactive có nhãn; lọc theo ID. |
| Sao header | Chỉ phiếu được chính tài khoản đánh dấu khi bật. |

AND giữa trường tìm kiếm; OR giữa mã/tên trong cùng trường. Ví dụ mã/tên hàng truy vấn dòng hàng, mỗi phiếu trả một kết quả duy nhất; ghi chú hàng cũng tra dòng. Nếu cả hai điều kiện dòng cùng xuất hiện, việc buộc khớp cùng dòng hay cho phép khác dòng chưa xác nhận: không khóa semantics trước thiết kế tìm kiếm. AND giữa các nhóm lọc, OR trong nhóm nhiều chọn là đề xuất triển khai nhất quán. Giữ điều kiện đã áp khi thu gọn; nên hiển thị có điều kiện ẩn, không tự loại khỏi truy vấn. Bộ lọc người tạo/người nhập không loại chứng từ lịch sử của nhân viên đã nghỉ. Không đưa số hóa đơn vào bộ lọc.

## 4. Chi tiết inline

Click dòng mở ngay dưới dòng, chỉ một phiếu; tab Thông tin, mã/trạng thái, người tạo, người nhập dropdown, ngày nhập có ngày giờ, link tên NCC, bảng dòng. Ảnh có Chi nhánh nhưng bỏ trong dự án một shop. Tên NCC mở đúng NCC; mã hàng mở đúng SKU, kiểm quyền đích. Tab chi tiết có tải riêng, lỗi/retry riêng; không biến thiếu quyền thành rỗng. Trở về danh sách giữ context là đề xuất dùng chung.

| Thành phần | Nội dung và hành vi |
|---|---|
| Metadata | Mã, người tạo bất biến; người nhập mặc định creator, sửa ở draft; ngày nhập sửa ở draft. Hoàn thành không sửa hai trường này trong phạm vi đã chốt. |
| Bảng dòng | Mã hàng, tên hàng, số lượng, đơn giá, giảm giá, giá nhập, thành tiền. Mã SKU link; lọc mã/tên chỉ hiển thị, tổng không đổi. |
| Thiết lập giá và thẻ giá | Quan sát link phía trên và icon mỗi dòng. Không biết mục đích thực tế; Pending, không bật. Không mặc định chỉnh giá bán hoặc giá nhập. |
| Ghi chú | Draft theo form lập phiếu; RECEIVED được sửa nếu có quyền và lưu audit giá trị cũ/mới, actor, thời gian. Không ghi lại chứng từ tài chính. |
| Tổng kết | Số lượng mặt hàng, Tổng tiền hàng (kèm tổng lượng), Giảm giá, Tổng cộng, Tiền đã trả NCC. Định nghĩa giá/giảm giá và trạng thái nguồn theo IMP-002; thuế/chi phí ngoài giá hàng Pending. |

### 4.1 Dữ liệu mẫu (không hardcode)

| Mã hàng | Số lượng | Đơn giá | Giá nhập | Thành tiền |
|---|---:|---:|---:|---:|
| SP003427 | 100 | 0 | 0 | 0 |
| KDEMBRY75 | 60 | 315.000 | 315.000 | 18.900.000 |
| SRB5KYU100 | 200 | 315.000 | 315.000 | 63.000.000 |
| SP042767 | 10 | 285.000 | 285.000 | 2.850.000 |
| Tổng | 370 | | | 84.750.000 |

Ảnh 7–8: 4 dòng, giảm giá toàn phiếu 0, tổng cộng 84.750.000, tiền đã trả 0. Không suy ra công thức giảm giá từ ô trống. Giá nhập 0 hợp lệ, có thể là hàng tặng nhưng lý do thực tế không được xác minh. Phân biệt giá 0 với giá null/thiếu. 370 là tổng hiển thị của phiếu mẫu, không mặc định là 370 đơn vị tồn vật lý nếu dòng có đơn vị quy đổi; không cộng trùng tồn theo SKU và đơn vị bán.

## 5. Trạng thái và ma trận thao tác

| Thao tác | Phiếu tạm | Đã nhập hàng | Đã hủy |
|---|---|---|---|
| Xem, lọc dòng | Có | Có | Có (giữ lịch sử) |
| Sửa người nhập, ngày nhập | Có quyền | Không | Không bật mutation chưa chốt |
| Sửa hàng/giá/số lượng | Qua IMP-002, theo D11–21/D31–32 | Không | Không |
| Sửa ghi chú | Theo quyền, IMP-002 | Có quyền + audit | Pending, không bật |
| Hủy | Có quyền + xác nhận | Deferred, không bật | Không hủy lại |
| Sao chép | Nguyên tắc draft mới; nguồn trạng thái chưa chốt riêng | Nguyên tắc draft mới | Pending phạm vi nguồn |
| Mở phiếu | Theo trạng thái; IMP-002 | Xem, ghi chú theo quyền | Xem lịch sử; chi tiết route Pending |
| Lưu inline | Chỉ trường được phép | Chỉ ghi chú được phép | Không bật mutation |
| Trả hàng nhập | Không | Có nếu còn lượng được trả và có quyền; chờ module Trả | Không |
| Xuất | Theo quyền | Theo quyền | Theo quyền |
| In chứng từ | Trong phạm vi; mẫu/trạng thái in Pending | Trong phạm vi; mẫu Pending | Mẫu/trạng thái Pending |
| In tem mã, Thiết lập giá, icon thẻ | Pending | Pending | Pending |

DRAFT lưu không post tồn/giá vốn/nợ. RECEIVED phát sinh các nguồn tương ứng theo module nguồn, không ghi một phần. DRAFT → CANCELLED qua xác nhận, giữ mã/lịch sử và không phát sinh biến động. DRAFT → RECEIVED chỉ được thực hiện qua hợp đồng IMP-002 D32–33; triển khai kỹ thuật chưa nghiệm thu. RECEIVED → CANCELLED không bật. Không xóa phiếu hoặc sửa lịch sử đã post. Không tự suy ra nút nào hiển thị ở phiếu tạm/đã hủy của KiotViet vì chưa có ảnh.

## 6. Luồng và lỗi

1. Vào danh sách → tải defaults → tìm/lọc → page/select/star → mở inline → xem hoặc điều hướng. Không ghi dữ liệu khi chỉ xem/lọc.
2. Hủy draft → kiểm quyền và trạng thái hiện tại → popup xác nhận → cập nhật trạng thái nếu còn draft → refresh row, detail, audit. Bỏ qua không thay đổi. Nếu bị hoàn thành đồng thời, chặn hủy và báo stale state; không thực hiện reversal.
3. Lưu metadata/ghi chú → xác thực allowlist theo trạng thái và quyền → server kiểm tra phiên bản → thành công refresh danh sách/detail; lỗi giữ giá trị đang nhập và thông báo; không cho sửa hàng/tài chính của RECEIVED. Hành vi dirty discard chi tiết là đề xuất UI, không khẳng định KiotViet.
4. Sao chép → chuẩn bị bản nháp mới NCC/dòng hàng → mở IMP-002 → chưa ghi tồn/nợ; không copy mã, ID chứng từ, lịch sử thanh toán. Đề xuất chưa tạo bản ghi cho đến lưu theo common; trường giá/giảm giá/ghi chú/ngày/đơn vị và SKU/NCC inactive phải chốt trong IMP-002. Không dùng bản sao như chứng từ đã nhận.
5. Trả hàng nhập → kiểm RECEIVED + quyền + lượng đủ điều kiện → chuyển module Trả hàng nhập với ID gốc; không ghi biến động khi chỉ điều hướng. Hợp đồng quantity còn được trả, trả trước đó, quy đổi, công nợ và refund Pending.
6. Xuất toolbar → chọn phiếu hoặc toàn bộ tập lọc → XLSX/CSV → kiểm quyền/phạm vi → tải hoặc báo lỗi. Đề xuất export chi tiết chỉ phiếu hiện tại theo common, loại dropdown và cột/sheet cụ thể Pending; không mặc định cột UI bằng cột file. Giữ mã text, dấu tiếng Việt, chống formula injection, không đổi trạng thái, không tạo phiếu. Không âm thầm xuất toàn bộ nếu selection mất quyền.
7. In chứng từ giữ scope, mẫu và trạng thái được in chờ; in tem mã, nút giá, bánh răng/? không kích hoạt khi Pending. Không cần thao tác trên dữ liệu thật để xác minh.

## 7. Hợp đồng dữ liệu logic (không phải API/schema)

`ReceiptSummary`: receiptId, receiptCode, status, receiptAt, createdAt, updatedAt, creatorId, receiverId, supplierId, supplierCode/displayName, note, lineCount?, quantityDisplay?, grossAmount?, discount?, payableAmount?, paidAmount?, paymentDiscount?, relatedReturnCodes?. `ReceiptLine`: lineId, skuId, unitId, code/name snapshot?, quantity, unitPrice, lineDiscount?, purchasePrice, lineAmount, lineNote?, conversionSnapshot?. Dấu ? thể hiện dữ liệu/semantics còn mở; không giả null = 0. `ReceiptDetail` = summary + lines + summary amounts. `Selection` là ID ổn định; `Star` phạm vi account + receiptId. `Audit` actor/time/action/old/new, tránh thông tin không cần thiết. Mã hóa/kiểu decimal/precision/format lưu trữ là Technical Design. Tách ngày tạo, ngày nhập và thời điểm post nghiệp vụ; ngày ghi sổ/backdate chưa xác nhận. Không sửa lịch sử khi master data đổi; phương pháp snapshot/lookup chính xác chờ lập phiếu.

## 8. Quyền, tích hợp và điều kiện release

Tách quyền xem, xem tiền/giá vốn/công nợ, tạo, sửa draft, ghi chú completed, hủy draft, sao chép, xuất, in và trả; mã RBAC cụ thể Pending. Chặn cả UI/API, kiểm quyền điều hướng NCC/SKU. Sổ quỹ không nhận phiếu chi trùng, NCC không nhận delta trùng; idempotency, transaction/concurrency, audit và test tích hợp là điều kiện kỹ thuật chưa làm. Một nguồn Inventory ghi tồn cơ sở, chuyển đổi số lượng trước khi post theo Product; không tự tạo tồn độc lập cho đơn vị bán. Giá vốn bình quân gia quyền di động đã chốt ở Inventory cho tồn không âm, C_nhập, giảm giá, làm tròn, zero-cost và giá nhập cuối đã có baseline IMP2-D13–27; tồn âm/hồi tố và nghiệm thu kỹ thuật vẫn mở. NCC SUP-R30/R31/R32 yêu cầu nguồn chứng từ hoàn thành/ledger hợp lệ, không lấy tổng danh sách hoặc nợ hiện tại thay thế. Ngày nhập lọc list không tự quyết định ngày ghi sổ công nợ. Không sửa Dashboard, stocktake snapshot, Product pricing hoặc NCC ledger từ một hành động xem. Không production-ready; xem Dependency Register, không bật các chức năng Deferred.

## 9. Feature index

| ID | Chức năng | D |
|---|---|---|
| FT-IMP-001 | Danh sách, phân trang và tổng | 01–02,12–16 |
| FT-IMP-002 | Tìm kiếm quick/advanced | 19–21 |
| FT-IMP-003 | Bộ lọc và nhân viên | 12–18 |
| FT-IMP-004 | Đánh dấu sao | 03–04 |
| FT-IMP-005 | Selection và cấu hình cột | 05–06,08–10 |
| FT-IMP-006 | Chi tiết inline, metadata, liên kết | 07,22–29 |
| FT-IMP-007 | Vòng đời, lưu, hủy tạm | 25–26,33–39,42 |
| FT-IMP-008 | Sao chép, mở phiếu | 40–41 |
| FT-IMP-009 | Trả hàng từ phiếu gốc | 43 |
| FT-IMP-010 | Xuất và in | 44–46 |
| FT-IMP-011 | Điều khiển chưa xác minh | 11,31–32,45 |

## 10. Business Rules

| ID | Quy tắc | Nguồn |
|---|---|---|
| BR-IMP-01 | Danh sách mới nhất theo ngày tạo; phân trang 20, chọn 10/20/50/100; thứ tự phụ ổn định là yêu cầu kỹ thuật đề xuất. | IMP-D01–02 |
| BR-IMP-02 | Sao riêng tài khoản; sao header lọc phiếu quan trọng; không thay đổi phiếu nghiệp vụ. | IMP-D03–04 |
| BR-IMP-03 | Selection chỉ xuất; giữ qua trang, reset khi tìm/lọc; không bulk cancel. | IMP-D05–06 |
| BR-IMP-04 | Một detail mở; checkbox/sao không tự mở detail (đề xuất UI). | IMP-D07 |
| BR-IMP-05 | 18 cột được phép, 6 mặc định; riêng tài khoản, tối thiểu 1, reset; bỏ Chi nhánh và Số hóa đơn đầu vào. | IMP-D08–10 |
| BR-IMP-06 | Bánh răng, dấu hỏi không bật khi chưa có đặc tả. | IMP-D11 |
| BR-IMP-07 | Trạng thái mặc định DRAFT/RECEIVED; rỗng = tất cả; không mặc định loại trừ CANCELLED nếu bỏ hết. | IMP-D12–13 |
| BR-IMP-08 | Ngày nhập là trường lọc; mặc định tháng này, preset common + tùy chỉnh; ngày tạo dùng sắp xếp, không dùng thay ngày nhập. | IMP-D14–16 |
| BR-IMP-09 | Người tạo/người nhập độc lập; OR trong một bộ lọc, AND giữa hai bộ lọc (đề xuất triển khai); nhân viên inactive vẫn lọc được. | IMP-D17–18 |
| BR-IMP-10 | Quick mã phiếu; advanced AND các trường; mã/tên OR; không phân biệt hoa thường, dấu; mỗi phiếu một kết quả. | IMP-D19–20 |
| BR-IMP-11 | Thu gọn giữ điều kiện, không reset ngầm; áp dụng bằng Tìm kiếm. | IMP-D21 |
| BR-IMP-12 | Người tạo tự động, bất biến; người nhập mặc định người tạo, ngày nhập và người nhập sửa ở DRAFT. | IMP-D22–24 |
| BR-IMP-13 | RECEIVED khóa dữ liệu hàng, số lượng, giá và tài chính; metadata ngày/người nhập cũng chỉ được sửa ở DRAFT; chỉ ghi chú được sửa nếu có quyền và audit. | IMP-D23–26 |
| BR-IMP-14 | Click NCC/SKU mở đúng thực thể, kiểm quyền đích; không dùng tên làm định danh. | IMP-D27–28 |
| BR-IMP-15 | Tìm dòng theo mã/tên chỉ lọc hiển thị, tổng không đổi; giá nhập 0 hợp lệ, không đánh đồng với thiếu giá. | IMP-D29–30 |
| BR-IMP-16 | Thiết lập giá và icon thẻ giá Pending, không bật khi chưa có chứng cứ. | IMP-D31–32 |
| BR-IMP-17 | DRAFT không có biến động tồn/giá vốn/nợ; RECEIVED có theo hợp đồng nguồn; CANCELLED giữ lịch sử. | IMP-D33–35 |
| BR-IMP-18 | DRAFT có thể hủy sau xác nhận; RECEIVED không cho hủy trong baseline này. | IMP-D36–37 |
| BR-IMP-19 | Mã phiếu tự sinh duy nhất, bất biến sau lưu; không ghi một phần các nguồn liên quan. | IMP-D38–39 |
| BR-IMP-20 | Sao chép tạo bản nháp mới NCC/dòng hàng; không sao mã, thanh toán; không post tồn, nợ, giá vốn. | IMP-D40 |
| BR-IMP-21 | Mở phiếu theo trạng thái; lưu chỉ trường được phép; kiểm tra server ngoài UI. | IMP-D41–42 |
| BR-IMP-22 | Trả hàng chỉ từ RECEIVED còn lượng được phép trả; công thức lượng đủ điều kiện chờ module trả. | IMP-D43 |
| BR-IMP-23 | Xuất Excel/CSV: chọn thì xuất đúng ID, không chọn thì toàn bộ tập lọc; chi tiết là phiếu đang xem (đề xuất theo common); mẫu/loại dropdown Pending. | IMP-D44 |
| BR-IMP-24 | In tem mã Pending; in chứng từ trong phạm vi nhưng mẫu Pending, không tự giả mẫu. | IMP-D45–46 |

## 11. Acceptance Criteria / Test Cases (đặc tả, chưa chạy)

| AC / TC | Kịch bản | Kết quả kỳ vọng | D |
|---|---|---|---|
| AC-IMP-01 / TC-IMP-01 | Mở danh sách: ngày tạo giảm dần, default20; đổi 10/50/100, trang cuối và không kết quả. | Đúng thứ tự, tổng/phân trang nhất quán, không lặp phiếu. | 01–02 |
| AC-IMP-02 / TC-IMP-02 | Hai tài khoản đánh dấu sao khác nhau; lọc sao header. | Sao không lan sang tài khoản khác; kết quả đúng. | 03–04 |
| AC-IMP-03 / TC-IMP-03 | Chọn trang 1, sang trang 2 chọn thêm; đổi lọc/tìm kiếm. | Selection giữ qua trang, reset khi đổi điều kiện. Không có bulk hủy. | 05–06 |
| AC-IMP-04 / TC-IMP-04 | Mở A rồi B; nhấn checkbox/sao. | Một detail mở, thao tác chọn không thực thi nghiệp vụ. | 07 |
| AC-IMP-05 / TC-IMP-05 | Cấu hình 18 cột; thử ẩn cột cuối, reset, reload, tài khoản khác. | 6 cột mặc định; không ẩn hết; lưu riêng; không Chi nhánh/Số HĐ. | 08–10 |
| AC-IMP-06 / TC-IMP-06 | Mở trang có ba trạng thái; bỏ toàn bộ checkbox. | Mặc định tạm+đã nhập; bỏ hết trả đủ trạng thái. | 12–13 |
| AC-IMP-07 / TC-IMP-07 | Dữ liệu có ngày tạo tháng trước, ngày nhập tháng này; custom và biên ngày. | Lọc theo ngày nhập; dùng common; trường hợp thiếu ngày chờ hợp đồng lập phiếu. | 14–16 |
| AC-IMP-08 / TC-IMP-08 | Chọn nhiều creator/receiver; có nhân viên nghỉ. | Hai filter độc lập, hiện nhãn inactive; kết hợp theo thiết kế lọc. | 17–18 |
| AC-IMP-09 / TC-IMP-09 | Tìm mã, tên có/không dấu, hoa/thường; nhiều hàng cùng khớp. | Không lặp phiếu, điều kiện giữa các trường AND. | 19–20 |
| AC-IMP-10 / TC-IMP-10 | Nhập ghi chú và ghi chú hàng, thu gọn rồi mở rộng. | Giữ giá trị; không loại bỏ điều kiện đã áp dụng. | 21 |
| AC-IMP-11 / TC-IMP-11 | Xem phiếu tạm, chọn người nhập/ngày nhập; thử sửa creator. | Người tạo bất biến; cho phép metadata draft theo quyền. | 22–24 |
| AC-IMP-12 / TC-IMP-12 | Xem RECEIVED; thử chỉnh hàng/giá/ngày/người nhập qua UI/API. | Bị chặn; dữ liệu nguồn không thay đổi. | 25,42 |
| AC-IMP-13 / TC-IMP-13 | Sửa ghi chú RECEIVED với và không có quyền. | Có quyền lưu kèm audit; không quyền chặn; không đổi tồn, tiền, nợ. | 26 |
| AC-IMP-14 / TC-IMP-14 | Click NCC và mã SKU khi có/thiếu quyền, thực thể inactive. | Mở đúng ID hoặc báo lỗi quyền, không mất ngữ cảnh. | 27–28 |
| AC-IMP-15 / TC-IMP-15 | Lọc một dòng trong chi tiết mẫu 4 dòng; có dòng giá 0. | Tổng kết vẫn 4 dòng, 370 theo dữ liệu mẫu, 84.750.000; giá 0 không hiển thị như null. | 29–30 |
| AC-IMP-16 / TC-IMP-16 | Lưu/đọc DRAFT, kiểm kho/công nợ/giá vốn. | Không post bất kỳ biến động; tích hợp thực tế chưa chạy. | 33 |
| AC-IMP-17 / TC-IMP-17 | Hoàn thành hợp lệ; lỗi một nguồn, gửi lặp. | Kỳ vọng tất cả hoặc không, không post trùng; BLOCKED nghiệm thu chờ hợp đồng kỹ thuật và Sổ quỹ; IMP-002 đã chốt nguyên tắc. | 34,39 |
| AC-IMP-18 / TC-IMP-18 | Hủy DRAFT: bỏ qua xác nhận, rồi xác nhận. | Bỏ qua giữ nguyên; xác nhận giữ lịch sử CANCELLED, không tạo biến động. | 35–36 |
| AC-IMP-19 / TC-IMP-19 | Thử hủy RECEIVED hoặc sửa CANCELLED qua action/API. | Không cho hủy RECEIVED; không bật mutation CANCELLED chưa chốt. | 37 |
| AC-IMP-20 / TC-IMP-20 | Lưu hai phiếu và thử đổi mã. | Mã duy nhất, bất biến; cơ chế phát sinh mã chờ API. | 38 |
| AC-IMP-21 / TC-IMP-21 | Sao chép phiếu có thanh toán, rồi hủy bản nháp chưa lưu. | NCC/dòng hàng được lấy, không ID cũ/thanh toán; không post; chính sách trường chi tiết chờ IMP-002. | 40 |
| AC-IMP-22 / TC-IMP-22 | Mở phiếu từng trạng thái; lưu trường không được phép. | Mở đúng trạng thái; server không chấp nhận sửa trái quyền. | 41–42 |
| AC-IMP-23 / TC-IMP-23 | Trả hàng từ DRAFT/CANCELLED/RECEIVED đã hết lượng và còn lượng. | Chỉ RECEIVED đủ điều kiện; BLOCKED chờ module trả xác nhận nguồn lượng. | 43 |
| AC-IMP-24 / TC-IMP-24 | Xuất nhiều trang hoặc không chọn; XLSX/CSV; không quyền, rỗng, mã có zero. | Đúng tập; không lộ trường/đổi trạng thái; bảo vệ formula injection. Mẫu pending. | 44 |
| AC-IMP-25 / TC-IMP-25 | Thử bánh răng, ?, Thiết lập giá, thẻ giá, in tem, in phiếu khi thiếu mẫu. | Không kích hoạt chức năng Pending; trạng thái in chứng từ chỉ scope, mẫu chưa nghiệm thu. | 11,31–32,45–46 |
| AC-IMP-26 / TC-IMP-26 | Request cũ trả sau request mới, đổi lọc khi đang tải detail, lỗi mạng. | Chỉ dùng phản hồi khớp context, loading/error/retry; không xuất sai ID. | 01–08; thiết kế an toàn |

## 12. Nhật ký đầy đủ 46 quyết định

| ID | Nội dung | Trạng thái |
|---|---|---|
| IMP-D01 | Ngày tạo mới nhất lên đầu; dùng thứ tự ổn định khi bằng nhau. | CONFIRMED |
| IMP-D02 | 20 dòng mặc định, 10/20/50/100. | CONFIRMED |
| IMP-D03 | Sao quan trọng riêng từng tài khoản, tái sử dụng Kiểm kho. | CONFIRMED |
| IMP-D04 | Sao tiêu đề lọc phiếu đã đánh dấu. | CONFIRMED |
| IMP-D05 | Checkbox chỉ phục vụ xuất, không hủy hàng loạt. | CONFIRMED |
| IMP-D06 | Giữ selection qua trang; xóa khi đổi tìm kiếm hoặc lọc. | CONFIRMED |
| IMP-D07 | Chỉ một phiếu inline mở tại một thời điểm. | CONFIRMED |
| IMP-D08 | Cột riêng tài khoản, ít nhất một cột, khôi phục mặc định. | CONFIRMED |
| IMP-D09 | Bỏ cột Chi nhánh vì một cửa hàng. | CONFIRMED |
| IMP-D10 | Bỏ Số hóa đơn đầu vào khỏi danh sách và lọc. | CONFIRMED |
| IMP-D11 | Bánh răng và dấu hỏi Pending, không triển khai. | CONFIRMED — Deferred/Pending theo quyết định |
| IMP-D12 | Mặc định Phiếu tạm và Đã nhập hàng. | CONFIRMED |
| IMP-D13 | Không chọn trạng thái nào nghĩa là tất cả. | CONFIRMED |
| IMP-D14 | Mặc định kỳ Tháng này. | CONFIRMED |
| IMP-D15 | Dùng bộ lọc ngày chung và Tùy chỉnh. | CONFIRMED |
| IMP-D16 | Lọc theo ngày nhập ghi trên phiếu, không theo ngày tạo. | CONFIRMED |
| IMP-D17 | Người tạo và Người nhập độc lập, mỗi bộ lọc nhiều nhân viên. | CONFIRMED |
| IMP-D18 | Nhân viên ngừng hoạt động vẫn hiện trong bộ lọc, kèm nhãn. | CONFIRMED |
| IMP-D19 | Tìm kiếm không phân biệt hoa thường, hỗ trợ tiếng Việt không dấu. | CONFIRMED |
| IMP-D20 | AND giữa trường, OR mã/tên trong cùng trường. | CONFIRMED |
| IMP-D21 | Thu gọn giữ giá trị đã nhập, không âm thầm xóa điều kiện. | CONFIRMED |
| IMP-D22 | Người tạo tự động và bất biến. | CONFIRMED |
| IMP-D23 | Người nhập mặc định người tạo; chọn người khác khi phiếu tạm. | CONFIRMED |
| IMP-D24 | Ngày nhập được sửa khi phiếu tạm. | CONFIRMED |
| IMP-D25 | Phiếu hoàn thành không sửa trực tiếp hàng, số lượng, giá nhập, dữ liệu tài chính. | CONFIRMED |
| IMP-D26 | Ghi chú phiếu hoàn thành sửa nếu có quyền và audit. | CONFIRMED |
| IMP-D27 | Tên NCC mở chi tiết NCC tương ứng. | CONFIRMED |
| IMP-D28 | Mã hàng mở chi tiết SKU tương ứng. | CONFIRMED |
| IMP-D29 | Tìm dòng trong chi tiết chỉ lọc hiển thị, không đổi tổng kết. | CONFIRMED |
| IMP-D30 | Cho phép giá nhập 0. | CONFIRMED |
| IMP-D31 | Thiết lập giá trong chi tiết Pending. | CONFIRMED — Deferred/Pending theo quyết định |
| IMP-D32 | Icon thẻ giá từng dòng Pending. | CONFIRMED — Deferred/Pending theo quyết định |
| IMP-D33 | Phiếu tạm không phát sinh tồn, giá vốn, công nợ. | CONFIRMED |
| IMP-D34 | Đã nhập hàng phát sinh tồn, giá vốn, công nợ theo nghiệp vụ nhập hàng. | CONFIRMED |
| IMP-D35 | Đã hủy giữ lịch sử, không xóa phiếu. | CONFIRMED |
| IMP-D36 | Cho hủy phiếu tạm sau xác nhận. | CONFIRMED |
| IMP-D37 | Hủy phiếu đã nhập Pending. | CONFIRMED — Deferred/Pending theo quyết định |
| IMP-D38 | Mã phiếu tự sinh, duy nhất, bất biến sau lưu. | CONFIRMED |
| IMP-D39 | Tồn, giá vốn, công nợ và chứng từ liên quan nhất quán, không ghi một phần. | CONFIRMED |
| IMP-D40 | Sao chép tạo bản nháp mới, NCC và dòng hàng, không sao mã/lịch sử thanh toán. | CONFIRMED |
| IMP-D41 | Mở phiếu đầy đủ, chỉnh sửa theo trạng thái. | CONFIRMED |
| IMP-D42 | Lưu chỉ trường được phép sửa. | CONFIRMED |
| IMP-D43 | Trả hàng nhập chỉ từ phiếu hoàn thành còn số lượng đủ điều kiện. | CONFIRMED |
| IMP-D44 | Xuất Excel/CSV theo selection hoặc toàn bộ kết quả lọc. | CONFIRMED |
| IMP-D45 | In tem mã Pending, đồng bộ Hàng hóa. | CONFIRMED — Deferred/Pending theo quyết định |
| IMP-D46 | In chứng từ trong phạm vi; mẫu in chi tiết Pending. | CONFIRMED — Deferred/Pending theo quyết định |

## 13. Pending và Final Review phạm vi

Ảnh dropdown export, popup Thiết lập giá, icon thẻ, detail draft/cancelled chưa cung cấp; giữ Pending theo yêu cầu, không hỏi lại. Bánh răng/?, in tem, mẫu in/xuất, hủy completed,  chi tiết trạng thái/nút của draft/cancelled, hợp đồng copy, chi tiết ghi sổ/hồi tố và định giá tồn âm, số lượng trả, Sổ quỹ/RBAC/Technical Design chưa khóa. Tài liệu là baseline giới hạn của danh sách và chi tiết, không phải hoàn thành cả module Mua hàng. Không chạy ứng dụng, không chỉnh mã nguồn hoặc máy người dùng. Quyết định mới không tự chốt khi thiếu dữ liệu.


## Cập nhật liên module — IMP2-D39, 02/12/2026

Nguồn chính thức: [SCR-PUR-IMP-002](SCR-PUR-IMP-002.md), Functional Baseline v1.0 giới hạn. Cần trả NCC = P = tổng thành tiền sau giảm giá dòng trừ giảm giá toàn phiếu, trước thanh toán. Hàng tổng cộng P của tất cả phiếu RECEIVED phù hợp tìm/lọc trên mọi trang; DRAFT/CANCELLED không cộng kể cả khi hiển thị. Không lấy số dư NCC thay thế; không suy ra số còn nợ riêng từng phiếu khi chưa có phân bổ thanh toán. Giá nhập cuối và giá vốn nhập không âm lấy theo IMP2-D22–26. Các AC liên nguồn chưa chạy và vẫn có điều kiện kỹ thuật. Giữ nguyên 46 quyết định danh sách; chi tiết sao chép trường giá/ghi chú/đơn vị và ảnh thiếu vẫn Pending.
