# BR-DEL — Hợp đồng Quản lý giao hàng

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Quyết định DEL-D01–77 đã xác nhận 04/12/2026 (gồm quyết định Pending). Ưu tiên quy tắc mới đối với mốc giao hàng trước đây chưa chốt; không mở rộng sang chính sách chưa duyệt.

| ID | Nội dung | Quyết định xác nhận |
|---|---|---|
| DEL-D01 | Hai màn | Tổng quan và Chi tiết đơn giao |
| DEL-D02 | Dòng tiền | Loại bỏ trang |
| DEL-D03 | Hình thức kết nối | Loại bỏ |
| DEL-D04 | Đối tác giao hàng | Loại bỏ |
| DEL-D05 | Menu phụ | Bỏ vì chỉ còn Thống kê |
| DEL-D06 | Bộ lọc | Chuyển thời gian lên đầu màn |
| DEL-D07 | Mặc định | 7 ngày qua gồm hôm nay và 6 ngày trước |
| DEL-D08 | Tùy chọn | Hôm nay, hôm qua, 7 ngày qua, tháng này, tháng trước, tùy chọn |
| DEL-D09 | Làm mới | Đổi lọc tự tải; hỗ trợ làm mới thủ công |
| DEL-D10 | Timestamp | Thời điểm tải thành công gần nhất |
| DEL-D11 | Giao thất bại | Giữ cảnh báo |
| DEL-D12 | Chờ chuyển hoàn | Giữ cảnh báo |
| DEL-D13 | Điều chỉnh cước 24h | Loại bỏ |
| DEL-D14 | Quá hạn | Giữ cảnh báo |
| DEL-D15 | Phạm vi cảnh báo | Toàn bộ đơn tồn đọng bất kể ngày tạo |
| DEL-D16 | Click cảnh báo | Mở danh sách vận đơn tương ứng |
| DEL-D17 | Giao thất bại | Đếm vận đơn có lần giao thất bại chưa xử lý, có thể trùng nhóm chờ chuyển hoàn |
| DEL-D18 | Quá hạn | Đơn chưa kết thúc vượt mốc giao dự kiến hợp lệ |
| DEL-D19 | Thiếu mốc | Không tự đánh dấu quá hạn |
| DEL-D20 | Số lượng | Đếm vận đơn, không đếm sản phẩm |
| DEL-D21 | COD | Tổng COD dự kiến, không cộng đã hủy |
| DEL-D22 | Phí | Tổng phí áp dụng, không phải phí trả đối tác |
| DEL-D23 | Biểu đồ | Doughnut |
| DEL-D24 | Chỉ số | Số lượng, COD dự kiến, phí giao hàng |
| DEL-D25 | Mặc định biểu đồ | Số lượng |
| DEL-D26 | Hover | Trạng thái, giá trị, tỷ lệ |
| DEL-D27 | Click trạng thái | Mở chi tiết trạng thái tương ứng |
| DEL-D28 | Màu | Chung với Vận đơn |
| DEL-D29 | Tổng bằng 0 | Không có dữ liệu tỷ lệ, không chia 0 |
| DEL-D30 | Bảng | Trạng thái, số lượng, COD, phí |
| DEL-D31 | COD thực tế | Thêm đã thu và còn thu khi nguồn sẵn sàng |
| DEL-D32 | Bồi hoàn/GTB | Bỏ bồi hoàn hãng; GTB Pending |
| DEL-D33 | Hàng tổng | Toàn bộ kết quả lọc |
| DEL-D34 | Xem chi tiết | Mở SCR-ORD-DEL-002 |
| DEL-D35 | Điều hướng | Giữ thời gian và trạng thái |
| DEL-D36 | Phân trang | 20 mặc định; 10/20/50/100 |
| DEL-D37 | Sắp xếp | Mới nhất theo thời gian tạo |
| DEL-D38 | Xuất Excel | Toàn bộ kết quả lọc |
| DEL-D39 | Action | Xem vận đơn |
| DEL-D40 | Vai trò | Thống kê/điều hướng, cập nhật tại Vận đơn |
| DEL-D41 | Trạng thái | 11 trạng thái quan sát và Đã hủy |
| DEL-D42 | Ban đầu | Chờ xử lý |
| DEL-D43 | Đang lấy hàng | Chuẩn bị, đóng gói |
| DEL-D44 | Đã lấy hàng | Xác nhận bàn giao hàng thực tế để vận chuyển |
| DEL-D45 | Chờ lấy lại | Cho phép quay lại Đang lấy hàng |
| DEL-D46 | Giao thất bại | Bắt buộc lý do |
| DEL-D47 | Chờ giao lại | Cho phép quay lại Đang giao hàng |
| DEL-D48 | Chuyển hoàn | Chờ chuyển hoàn → Đang chuyển hoàn → Đã chuyển hoàn; hỗ trợ Chờ chuyển hoàn lại |
| DEL-D49 | Giao thành công | Hóa đơn Hoàn thành, độc lập thanh toán |
| DEL-D50 | Đã chuyển hoàn | Hóa đơn Không giao được |
| DEL-D51 | Kết thúc | Không chuyển ngược tùy ý |
| DEL-D52 | Hủy | Chỉ xem xét hủy trực tiếp khi chưa xuất; sau xuất phải chuyển hoàn; tài chính hủy Pending |
| DEL-D53 | Lịch sử | Actor, thời gian, trước/sau, lý do |
| DEL-D54 | Xuất kho | Khi xác nhận Đã lấy hàng |
| DEL-D55 | Trước bàn giao | Hóa đơn giao hàng và vận đơn chưa trực tiếp trừ tồn |
| DEL-D56 | Vượt tồn | Kế thừa cảnh báo tồn đã chốt |
| DEL-D57 | Giá vốn xuất | Giá vốn hợp lệ tại thời điểm xuất |
| DEL-D58 | Giao thành công | Không xuất thêm |
| DEL-D59 | Giao lại | Không xuất/nhập thêm nếu hàng vẫn vận chuyển |
| DEL-D60 | Chuyển hoàn | Nhập lại khi thực nhận hàng đã xuất trước đó |
| DEL-D61 | Giá vốn hoàn | Giá vốn lịch sử lần xuất tương ứng |
| DEL-D62 | Hàng mất/hỏng | Không tự cộng tồn có thể bán; xử lý riêng Pending |
| DEL-D63 | Chống trùng RET | Không nhập lại cùng lượng hai lần |
| DEL-D64 | Nhất quán | Chống bấm lặp, xử lý đồng thời |
| DEL-D65 | COD dự kiến | Nghĩa vụ còn phải thu hợp lệ từ hóa đơn |
| DEL-D66 | COD đã thu | Chỉ thực thu xác nhận |
| DEL-D67 | COD còn thu | Nghĩa vụ sau điều chỉnh trừ khoản thực thu hợp lệ |
| DEL-D68 | Thu từng phần | Cho phép theo quy tắc thanh toán từng phần |
| DEL-D69 | Bàn giao COD | Chờ Sổ quỹ |
| DEL-D70 | Đối soát nội bộ | Pending, không tạo trang Dòng tiền |
| DEL-D71 | Phí giao | Tách khỏi giá trị hàng |
| DEL-D72 | Phí thu hộ | Không tính doanh thu bán hàng |
| DEL-D73 | Chuyển hoàn đã thu | Hoàn tiền, nợ, phí tiếp tục Pending |
| DEL-D74 | Dashboard | Chỉ thực thu đủ điều kiện, chống trùng |
| DEL-D75 | Quyền thống kê | Tách quyền xem lượng và tiền |
| DEL-D76 | Quyền xuất | Riêng, tuân thủ quyền tài chính |
| DEL-D77 | Nguồn | Hai màn cùng nguồn Vận đơn/Hóa đơn, không trạng thái riêng |

## Hợp đồng dùng chung (DEL-D41–77)
### Nguồn và vòng đời
Vận đơn nội bộ là nguồn trạng thái giao; hóa đơn có trạng thái nghiệp vụ bán và thanh toán độc lập. Chỉ hóa đơn giao hàng ghi nhận thành công sinh một vận đơn giao đi; không tạo từ phiếu đặt, hóa đơn nháp hoặc bán tại shop. Mã vận đơn duy nhất, không đổi. Hai màn DEL chỉ đọc, điều hướng về SHIP-001. Không dùng bảng thống kê làm nguồn cập nhật.
| Trạng thái | Ý nghĩa | Hướng tiếp theo đã duyệt/giới hạn |
|---|---|---|
| Chờ xử lý | Vừa sinh vận đơn | Đang lấy hàng; xem xét hủy nếu chưa xuất |
| Đang lấy hàng | Chuẩn bị/đóng gói | Đã lấy hàng hoặc Chờ lấy lại |
| Chờ lấy lại | Lấy hàng chưa xong | Đang lấy hàng |
| Đã lấy hàng | Bàn giao vật lý đã xác nhận | Đang giao hàng; ghi xuất một lần |
| Đang giao hàng | Hàng đang vận chuyển | Giao thành công, Chờ giao lại hoặc Chờ chuyển hoàn; thất bại cần lý do |
| Chờ giao lại | Thất bại, sẽ thử lại | Đang giao hàng; không ghi kho mới |
| Giao thành công | Đã giao | Kết thúc; hóa đơn Hoàn thành, thanh toán độc lập |
| Chờ chuyển hoàn | Không tiếp tục giao, chờ đưa về | Đang chuyển hoàn |
| Đang chuyển hoàn | Trên đường về | Đã chuyển hoàn hoặc Chờ chuyển hoàn lại |
| Chờ chuyển hoàn lại | Chuyển hoàn chưa xong | Quay lại Đang chuyển hoàn |
| Đã chuyển hoàn | Shop xác nhận nhận hàng | Kết thúc; hóa đơn Không giao được |
| Đã hủy | Chứng từ bị hủy hợp lệ trước xuất | Kết thúc; mapping và tài chính hủy Pending |
Bảng thể hiện đường đi chính và nhánh retry; guard chi tiết, xử lý ngoại lệ, quyền cụ thể và thao tác hủy chưa đủ hợp đồng để bật. Không chuyển ngược trạng thái kết thúc. Giao thất bại là sự kiện, không thêm trạng thái thứ 13; lưu lý do, actor, timestamp, trạng thái trước/sau, note; không sửa lịch sử. Các trạng thái chưa kết thúc giữ hóa đơn Đang xử lý; mapping phiếu đặt liên quan vẫn Pending nếu chưa đủ điều kiện hoàn tất.
### Kho và giá vốn
- Phiếu đặt không giữ/trừ tồn; hóa đơn giao hàng và sinh vận đơn chưa xuất. Bán tại shop kế thừa mốc ghi nhận bán hiện có. Cơ chế giữ tồn riêng cho hóa đơn giao hàng trước bàn giao chưa chốt.
- Đã lấy hàng là sự kiện bàn giao thực tế và mốc xuất kho duy nhất. Kiểm tra SKU vật lý, đơn vị lịch sử, lượng được bàn giao và liên kết dòng hóa đơn; giá vốn hợp lệ tại thời điểm xuất. Cảnh báo vượt tồn theo baseline; không tự giả định giá vốn nếu thiếu, tồn âm/định giá và xử lý ngoại lệ chưa đủ hợp đồng. Không tự lấy giá bán làm cost.
- Giao thành công, chờ giao lại, giao lại không tạo xuất lần hai. Tạo/sửa metadata, phân công hoặc in không tác động kho. Chuyển hoàn đang vận chuyển không tăng tồn. Đã chuyển hoàn chỉ nhập lượng thực nhận đủ điều kiện từng xuất, dùng giá vốn lịch sử của lượt xuất. Hàng hỏng/mất không tự vào tồn bán được; xử lý lượng thiếu/ngoại lệ Pending.
- Trả hàng bán và chuyển hoàn cùng tham chiếu lượng nguồn để không nhập trùng. Không tự sinh phiếu hoàn tiền theo trạng thái giao. Sau xuất không hủy trực tiếp; xử lý chuyển hoàn; tài chính hủy Pending.
- Đề xuất kỹ thuật: dùng event ID/idempotency key và khóa phiên bản/nguồn, commit trạng thái+lịch sử+biến động kho nhất quán, kiểm tra đã xuất trước khi retry; không tự nhập lại chứng từ lịch sử hoặc trừ lần hai nếu có movement cũ, migration/reconcile Pending.
Ví dụ: tồn 100, giao 10, lập hóa đơn/tạo vận đơn còn 100; bàn giao còn 90; giao lại hoặc thành công vẫn 90; nếu chuyển hoàn đủ điều kiện 8 thì tồn 98, hai hàng còn lại không tự nhập.
### COD và tài chính
COD dự kiến là nghĩa vụ thu hộ hợp lệ từ hóa đơn sau khoản trả trước đã phân bổ. COD đã thu là tổng sự kiện thực nhận hợp lệ, không phải số nhập trên form. COD còn thu là nghĩa vụ sau điều chỉnh hợp lệ trừ thực thu; không âm, xử lý dư/hoàn/điều chỉnh Pending. Cho phép thu từng phần, mỗi khoản thực thu ghi một lần; không ghi trùng nợ/cọc/COD. Giao thành công không tự xác nhận tiền. Phân biệt tiền khách đã trả, tiền nhân viên giữ và tiền bàn giao shop; custody/đối soát/cutoff và chứng từ Sổ quỹ Pending. Không ghi doanh thu hai lần lúc thu và bàn giao; theo BR-REV chỉ thực thu đủ điều kiện, phí thu hộ không tính doanh thu bán hàng. Phí giao riêng, không có phí carrier. Không tự hoàn COD khi chuyển hoàn; tiền đã thu, công nợ, phí hoàn còn Pending. Không tạo trang Dòng tiền. Không bật ghi nhận tài chính chưa đủ hợp đồng.
### Quyền và nhất quán
Tách xem lượng, xem tài chính, xuất, sửa vận đơn, phân công, chuyển trạng thái và xác nhận COD. Quyền xem tài chính kiểm tra cả API, export và drilldown; cụ thể RBAC Pending. Dữ liệu chưa sẵn sàng phải hiện “Chưa có dữ liệu” hoặc không hiện chỉ số phụ thuộc, không coi là 0. Một lần tải lấy cùng tập nguồn và mốc dữ liệu; lỗi giữ lần thành công trước, báo lỗi; đề xuất kỹ thuật snapshot nhất quán, chống phản hồi cũ ghi đè bộ lọc mới.

[Inventory](inventory-rules.md) · [Hóa đơn](invoice-create-rules.md) · [Vận đơn](shipment-rules.md) · [Trả hàng](sales-return-rules.md) · [Revenue](revenue-rules.md)

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Q07 dùng chung handler INV/SHIP xác nhận COD thực nhận; không mở trang Dòng tiền hay đối tác. Giữ xuất kho tại Đã lấy hàng. Custody, ship, cutoff, hoàn tiền chuyển hoàn và đối soát nội bộ vẫn Pending. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff cần quyền `shipment.view` (kèm `invoice.view` và `customer.sensitive.view`); chỉ xem vận đơn mình lập hoặc được giao phụ trách, mở toàn bộ khi có `shipment.view.others`. Chuyển trạng thái và nhận hàng hãng chuyển hoàn cần `shipment.process`. In cần `invoice.print` và chứng từ đúng phạm vi. Phân công, đổi người bán, sửa thông tin phụ ngoài phạm vi đã cấp, hủy đơn, xác nhận COD, ghi nợ hãng, hoàn tiền, thiết lập, tổng quan và xuất file giữ Admin. Dòng tổng, bộ lọc và API chi tiết theo đúng phạm vi; ngoài phạm vi 404; ẩn giá vốn, quỹ, phiếu thu chi, khoản hãng nợ, vẫn hiện tiền khách cần trả.
