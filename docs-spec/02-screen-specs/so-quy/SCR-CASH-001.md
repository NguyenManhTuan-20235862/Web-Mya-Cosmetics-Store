# SCR-CASH-001 — Sổ quỹ

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn · 04/12/2026 · MOD-CASHBOOK**

123 xác nhận (115 quyết định + 8 phương án), 16 ảnh tham chiếu, 13 yêu cầu ảnh thiếu Pending. Đây là hợp đồng chức năng, không phải chứng nhận chạy được hoặc production-ready. Phạm vi một cửa hàng; không mở API ngân hàng, ví điện tử, khóa sổ tháng, kế toán chuyên nghiệp, khai thuế, bảng cân đối, hay đối tác giao hàng. Không thay thế quy tắc kho và không mở nhánh RET-002 Draft v0.2.

## 1. Bố cục và điều hướng

Menu Sổ quỹ → màn hình chính, sidebar lọc cuộn độc lập; thanh tìm mã, tìm nâng cao, + Phiếu thu, + Phiếu chi, Xuất file và cài đặt cột; khu KPI 4 số; danh sách; chi tiết inline. Quỹ mặc định Tiền mặt, thời gian Tháng này. Chọn Ngân hàng (nhiều tài khoản) hoặc Tổng quỹ. Trong Tổng quỹ khi tạo phiếu phải xác định quỹ thực; không có quỹ lưu trữ tên Tổng quỹ. Thao tác chuyển quỹ, tài khoản ngân hàng, loại thu chi và số dư khởi tạo cần UI thiết kế bổ sung; ảnh chưa có. Gear/? chưa quan sát nội dung, không gán chức năng suy đoán.

| KPI | Định nghĩa |
|---|---|
| Quỹ đầu kỳ O | Số dư từ khởi tạo hợp lệ và các sự kiện thu/chi hợp lệ trước kỳ |
| Tổng thu I | Tổng giá trị thu dương trong kỳ |
| Tổng chi E | Tổng giá trị chi âm trong kỳ |
| Tồn quỹ C | O + I + E |

Số dư theo sổ, không phải số dư ngân hàng xác minh trực tuyến. Khi xem quỹ đơn, tính chuyển quỹ vào và ra quỹ đó; khi xem tập nhiều quỹ, đề xuất kỹ thuật loại cặp nội bộ nằm trọn trong tập, không loại chuyển qua ranh giới tập. Tổng quỹ loại cặp nội bộ khỏi tổng thu/chi bên ngoài. Ví dụ tiền mặt 10 triệu, ngân hàng 5 triệu, chuyển 3 triệu: 7 và 8 triệu, tổng 15 triệu; không doanh thu/chi phí. Chỉ phụ thuộc quỹ/kỳ, không đổi vì từ khóa hay bộ lọc danh sách. Phiếu hủy không tham gia số dư hiện hành. Quy tắc as-of lịch sử, ngày hiệu lực hủy, cutover và backdate còn Pending; không chạy cập nhật lịch sử thiếu hợp đồng. Tháng này theo múi giờ cửa hàng (đề xuất Asia/Ho_Chi_Minh, biên đầu kỳ inclusive/cuối exclusive).

## 2. Danh sách, bộ lọc và cột

| Bộ lọc | Mặc định / hành vi |
|---|---|
| Quỹ | Tiền mặt, Ngân hàng, Tổng quỹ; không ví |
| Thời gian | Tháng này; Hôm nay, Hôm qua, 7 ngày qua, Tháng này, Tháng trước và tùy chỉnh theo common; Toàn thời gian nếu cần xem lịch sử (đề xuất UI) |
| Loại chứng từ | Không chọn = cả thu và chi |
| Loại thu chi | Multi-select theo danh mục hợp lệ; loại ngừng sử dụng vẫn dùng để lọc lịch sử |
| Trạng thái | Đã thanh toán mặc định; Đã hủy có thể tra cứu |
| Hạch toán KQKD | Tất cả / Có / Không |
| Người tạo | Employee Selector lịch sử, gồm inactive |
| Nhân viên | Người thu hoặc chi, không đồng nhất người tạo |
| Đối tượng | Tất cả / Khách hàng / NCC / Nhân viên / Khác |
| Tên, mã / điện thoại | Tìm gần đúng, phân biệt các đối tượng trùng tên bằng mã |
| Công nợ | Tính vào công nợ / Không tính vào công nợ / Không có công nợ (mặc định cả ba) |

Công nợ ba lựa chọn cần định nghĩa: đề xuất kỹ thuật phân loại theo bản chất voucher và khả năng có ledger, không theo số dư hiện tại của đối tượng; nghĩa chính xác và trạng thái ngược cần nghiệm thu. OR trong nhóm nhiều lựa chọn, AND giữa nhóm; mã/ghi chú tìm nâng cao AND nếu cùng nhập, tìm nhanh mã. Tìm kiếm không dấu, không phân biệt hoa thường theo common; trạng thái không chọn hết còn cần xác nhận hành vi cụ thể. Sort transaction time DESC; tie-break ID bất biến (đề xuất). Phân trang 10/20/50/100 default20. Sao cá nhân, giữ chọn qua trang, xóa khi đổi điều kiện; mở tối đa một inline. Cột lưu theo tài khoản, ít nhất một, có restore. Tổng số kết quả tính toàn tập, không nhầm với KPI. Không hỗ trợ chi nhánh.

| Cột mặc định (5) | Cột tùy chọn (12) |
|---|---|
| Mã phiếu | Thời gian tạo |
| Thời gian | Người tạo |
| Loại thu chi | Nhân viên |
| Người nộp/nhận | Tên tài khoản |
| Giá trị | Số tài khoản |
| | Mã người nộp/nhận |
| | Số điện thoại |
| | Địa chỉ |
| | Nội dung chuyển khoản |
| | Ghi chú |
| | Loại sổ quỹ |
| | Trạng thái |

Số tài khoản/điện thoại/địa chỉ là dữ liệu giới hạn quyền. Empty: không có kết quả, giữ bộ lọc; Loading: khóa tác vụ trùng; lỗi: thông báo thử lại và không thay bằng số 0; hết trang thì về trang hợp lệ (đề xuất UI).

## 3. Form dùng chung tạo phiếu thu/chi

| Trường | Kiểu / ràng buộc |
|---|---|
| Mã phiếu | Auto khi trống hoặc mã nhập duy nhất, bất biến sau lưu |
| Thời gian | Mặc định giờ hiện tại; sửa theo quyền và gate kỳ/backdate |
| Loại thu/chi | Bắt buộc, đúng chiều, đang hoạt động; loại hệ thống gắn nguồn hợp lệ |
| Người tạo | Tự ghi actor xác thực, không sửa |
| Người thu/chi | Mặc định actor; chọn nhân viên hoạt động theo quyền |
| Quỹ | Tiền mặt hoặc tài khoản ngân hàng cụ thể |
| Đối tượng | Khách/NCC/NV/Khác, bắt buộc |
| Người nộp/nhận | ID đúng loại, tên bắt buộc, lưu liên kết; không tạo trùng từ nguồn |
| Số tiền | Nhập dương >0; chi hiển thị âm; đề xuất VND nguyên, không float |
| Ghi chú | Tùy chọn, bắt buộc khi loại hoặc thao tác cần lý do |
| Hạch toán | Theo loại, khóa khi đã hạch toán qua nghiệp vụ gốc |

Chọn đối tượng Khác → tìm chung, Tạo mới → popup tên bắt buộc; điện thoại, địa chỉ, tỉnh/thành, phường/xã, ghi chú tùy chọn; xã phụ thuộc tỉnh. Lưu popup tạo và chọn bản ghi, giữ form cha (đề xuất UI); Bỏ qua không tạo. Không có menu riêng cho danh bạ khác. Chọn Khách/NCC/NV dùng nguồn chung; không duplicate hồ sơ. Đối tượng inactive dùng xử lý nghĩa vụ lịch sử theo quyền nếu nguồn cho phép, không dùng làm giao dịch mới không liên quan (đề xuất).

Bỏ qua: không phát sinh phiếu; nếu sửa chưa lưu cảnh báo (đề xuất). Lưu: validate quyền, tiền thực tế, quỹ, đối tượng, nguồn, cap công nợ và số dư khi chi thủ công; tạo voucher, cập nhật liên quan nguyên tử; không tạo phiếu tạm. Lưu & In: ghi nhận xong mới mở print; đóng/hủy print không hủy phiếu. Khi lỗi giữ dữ liệu form; retry không sinh phiếu mới từ cùng sự kiện. Không tự cho rằng chuyển khoản đã thành công; người có quyền xác nhận thực tế.

## 4. Danh mục loại thu chi

| Thu (8 loại) | Nguồn | Hạch toán bổ sung mặc định |
|---|---|---|
| Thu tiền bán hàng | Hóa đơn | Không |
| Thu tiền khách trả nợ | Khách hàng/Sổ quỹ | Không |
| Thu tiền đặt cọc | Đặt hàng | Không |
| Thu tiền COD | Giao hàng | Không |
| Thu tiền NCC hoàn lại | Trả hàng nhập/NCC | Không |
| Chủ shop bổ sung vốn | Thủ công | Không |
| Thu chuyển quỹ nội bộ | Chuyển quỹ | Không |
| Thu nhập khác | Thủ công | Có nếu hợp lệ |

| Chi (13 loại) | Nguồn | Hạch toán bổ sung mặc định |
|---|---|---|
| Chi tiền nhập hàng | Nhập hàng | Không |
| Chi thanh toán công nợ NCC | NCC/Sổ quỹ | Không |
| Chi hoàn tiền khách hàng | Trả hàng | Không |
| Chi hoàn lại tiền đặt cọc | Đặt hàng | Không |
| Chi phí vận chuyển | Thủ công/Giao hàng | Theo bản chất, ship thu hộ không tự tính chi phí |
| Chi tiền thuê mặt bằng | Thủ công | Có |
| Chi tiền điện, nước, Internet | Thủ công | Có |
| Chi quảng cáo, marketing | Thủ công | Có |
| Chi đóng gói, vật tư | Thủ công | Có |
| Chi tiền lương | Thủ công, không tính lương | Có |
| Chủ shop rút vốn | Thủ công | Không |
| Chi chuyển quỹ nội bộ | Chuyển quỹ | Không |
| Chi phí khác | Thủ công | Có nếu hợp lệ |

Admin tạo loại tùy chỉnh đúng chiều, cấu hình hạch toán; không xóa loại hệ thống hoặc loại có lịch sử. Chỉ ngừng loại tùy chỉnh; lịch sử giữ loại/snapshot. Loại nguồn tự động không được giả mạo bằng phiếu thủ công ngoài luồng chung. Mã/tên duy nhất theo chiều, snapshot cấu hình, ngừng dùng là đề xuất kỹ thuật. Không hạch toán không nghĩa không vào quỹ. Thu tiền hàng/thu nợ không cộng thêm thu nhập; chi nhập hàng/trả NCC không cộng thêm chi phí vận hành; giá vốn theo module hàng hóa. Báo cáo KQKD là dependency riêng, chưa chốt công thức P&L hoàn chỉnh.

## 5. Chi tiết inline và form sửa

Một tab Thông tin: mã, loại phiếu, trạng thái, hạch toán, actor, người thu/chi, thời gian, giá trị có dấu, đối tượng, phương thức/quỹ, ghi chú. Khối nguồn có link chứng từ, thời gian, giá trị gốc, đã thu/chi trước, tiền phân bổ, trạng thái và phần chưa phân bổ nếu có. Link mở đúng khách/NCC/hóa đơn/phiếu nhập theo quyền, không lấy dữ liệu suy đoán khi thiếu. Không hiển thị Chi nhánh. Chi tiết và form sửa phải thống nhất cùng số liệu gốc; ảnh 6/7 có khác biệt không sao chép.

| Trường | Thủ công | Tự động |
|---|---|---|
| Mã, actor, nguồn, đối tượng, tiền | Không sửa trực tiếp | Không sửa trực tiếp |
| Ghi chú, người thu/chi | Theo quyền và audit | Theo quyền và audit |
| Thời gian/quỹ | Điều chỉnh có kiểm tra ảnh hưởng | Qua nghiệp vụ điều chỉnh nguồn |
| Phân bổ | Nghiệp vụ riêng, không thu lại | Nghiệp vụ riêng; không tự bỏ liên kết |

Hủy chỉ sửa ghi nhận sai, lý do bắt buộc, giữ bản ghi/audit. Chặn khi chưa thể hoàn tác đầy đủ phân bổ/nguồn/quỹ; không đảo riêng một vế chuyển quỹ. Nếu tiền đã thực sự thu/chi, tạo chứng từ đối ứng cho hoàn tiền thực tế; không hủy giao dịch có thật. Chưa có popup mẫu, ngày ghi hiệu lực và reversal phức tạp Pending. Không trực tiếp cập nhật kho, trạng thái giao nhận độc lập với thu chi.

## 6. Posting, công nợ, COD và doanh thu

Xem hợp đồng liên module ở phần 7 và BR. Phân biệt: (1) cash event thực tế, (2) nghĩa vụ phải thu/trả và phân bổ, (3) doanh thu đủ điều kiện theo BR-REV. Không dùng checkbox hạch toán để sửa doanh thu nguồn. Một sự kiện tiền thực tế một chứng từ; các điểm vào khác nhau dùng cùng nghiệp vụ. Không ghi phiếu khi chỉ cấn nợ hoặc điều chỉnh nợ. Đặt hàng không giữ hoặc trừ kho; nhận cọc chỉ tăng quỹ, khi chuyển hóa đơn phân bổ đúng khoản đã nhận, không ghi thu lại; doanh thu cọc chỉ khi đủ điều kiện. COD chưa thực nhận vào quỹ không có phiếu; giao thành công không đồng nghĩa đã nhận COD. Người có quyền xác nhận tại Hóa đơn hoặc Vận đơn, xử lý dùng chung. Khoản COD nhận từng phần tạo phiếu phần thực nhận; không cộng trùng lúc giao và lúc bàn giao, phân bổ hàng/ship còn mở.

| Ví dụ | Kết quả |
|---|---|
| Đơn đặt 1 triệu, cọc 300k, sau đó hóa đơn và thu 700k | Thu 300k + 700k, tổng quỹ tăng 1 triệu; không thu lần hai cọc. |
| Hóa đơn 1 triệu đã thu 700k, còn nợ 300k, trả hàng 400k | Cấn nợ gốc 300k; nghĩa vụ hoàn 100k; chi khi thực trả 100k, không chi 400k. |
| COD hàng 399k + ship thu hộ 30k | Khi thực nhận đủ, quỹ tăng 429k; chỉ 399k tiền hàng đủ điều kiện doanh thu. |
| Nhập hàng 1 triệu, thực trả 600k | Phiếu chi 600k, nợ NCC 400k. |
| Chi điện 200k | Quỹ giảm 200k, hạch toán chi phí hợp lệ. |

FIFO mặc định khi bật phân bổ, thủ công theo quyền. Đảm bảo tổng phân bổ không vượt khoản thực thu/chi và từng nghĩa vụ còn đủ điều kiện. Theo dõi chưa phân bổ, dùng lại khoản đã thu không sinh thu mới. Nếu số dư tổng đã tính khoản chưa phân bổ thì không trừ khoản đó lần nữa. Trường hợp số dư tổng âm, điều chỉnh tổng không khớp chi tiết, dư cọc, cấn NCC nâng cao hoặc chuyển khoản dư: không tự suy diễn; cap theo nghĩa vụ hợp lệ đã đối chiếu, chặn nếu chưa có hợp đồng. Không thu nợ cho khách lẻ vô danh. Trả hàng cấn nợ hóa đơn gốc trước, không tự cấn hóa đơn khác. Hàng đổi RET-002 vẫn Draft. Chiết khấu thanh toán KH, QR tại KH và nhóm KH đã loại; không suy rộng sang NCC. Không tạo lại tab Lịch sử thanh toán/chiết khấu của Hóa đơn đã loại UI.

## 7. Chuyển quỹ, số dư đầu kỳ và tài khoản

Một quỹ tiền mặt, nhiều tài khoản ngân hàng, một ID quỹ trên từng giao dịch. Tổng quỹ chỉ là view. Admin thiết lập số dư đầu kỳ có audit; đề xuất ghi sự kiện mở đầu riêng, không giả làm doanh thu hay phiếu bán, không cộng hai lần dữ liệu chuyển đổi. Mốc cutover, số dư âm khi nhập dữ liệu, lịch sử sửa số dư mở đầu Pending. Không khóa sổ theo tháng, nhưng không có nghĩa cho sửa tự do. Chặn chi thủ công khi không đủ số dư; chuyển quỹ kiểm tra quỹ nguồn, đích khác nguồn, số tiền >0. Hai bút toán thu/chi cùng ID chuyển, tiền, thời điểm, ghi cả hai hoặc không. Không tính nội bộ vào thu/chi Tổng quỹ. Phí chuyển ngân hàng nếu thực tế có là khoản chi riêng, chưa chốt tự động. Nếu chuyển đang trên đường/chưa nhận, chưa có hợp đồng ghi nhận trung gian; không giả đã nhận. Không cho sử dụng quỹ ngân hàng không hợp lệ hoặc đã ngừng cho giao dịch mới; lịch sử giữ nguyên (đề xuất).

## 8. Phân quyền, xuất, in và dữ liệu

Admin quản lý quỹ/tài khoản, loại và số dư đầu kỳ; Staff deny-by-default, chỉ được quyền đã cấp. Tách xem sổ, xem số dư, thu, chi, sửa, hủy, điều chỉnh, chuyển, in, xuất, audit. Nghiệp vụ nguồn có quyền được sinh voucher tự động qua handler nội bộ mà không cấp quyền xem/tạo phiếu thủ công. API, export, drilldown đều kiểm quyền tài chính. Không mở nhánh Pending chỉ vì có quyền. Xuất Excel/CSV theo dòng chọn hoặc toàn tập lọc, không chỉ trang; mẫu Excel thực tế Pending. In lại theo quyền; mẫu in Pending; không phát sinh nghiệp vụ mới. Lưu audit actor, assignee, thời điểm thao tác và hiệu lực, lý do, trước/sau, nguồn, kết quả; tránh ghi bí mật/PII thừa. 

Mô hình logic đề xuất (chưa phải schema triển khai): FundAccount, Voucher, PartyRef, VoucherCategory, SourceEvent, PaymentAllocation, FundTransfer, OpeningBalance, AuditEvent. Voucher: immutable ID/code/creator/source; direction; amount VND; fund; effective_at/created_at; party_type/id; operator_id/name snapshot; accounting flag; status; note; allocation list; event idempotency key. Kiểm tra concurrency ở commit; định danh sự kiện duy nhất, không dùng mỗi mã hóa đơn làm idempotency vì có thu nhiều lần. Transfer khóa cả hai quỹ theo thứ tự ổn định. Không lưu bí mật ngân hàng; dữ liệu danh tính kiểm quyền. Đây là đề xuất kỹ thuật, chưa chốt DB/API.

## 9. Trạng thái và giới hạn

- CONFIRMED: 115 quyết định và 8 phương án trong phạm vi chức năng.
- OBSERVED: 16 ảnh; không xem ảnh thiếu là đã kiểm chứng.
- EXCLUDED: ví điện tử mới, nhiều chi nhánh, API bank, đối tác, khóa sổ tháng v1, kế toán chuyên nghiệp.
- PENDING: 13 ảnh; hợp đồng chi tiết tài chính theo register, gồm backdate/cutover/reversal, phân bổ COD ship và custody, hàng đổi, nợ âm/credit, cọc dư, thẻ nếu có, mẫu export/in, quyền kỹ thuật. Các xử lý thiếu điều kiện không bật; không coi số liệu thiếu là 0.

## 10. Trace và tài liệu

| ID | Tính năng | CASH-D |
|---|---|---|
| FT-CASH-001 | Quỹ và KPI | 001–016, 093–097 |
| FT-CASH-002 | Danh sách và bộ lọc | 017–039 |
| FT-CASH-003 | Tạo thu/chi và đối tượng khác | 040–056 |
| FT-CASH-004 | Loại thu chi và hạch toán | 057–067 |
| FT-CASH-005 | Posting từ nghiệp vụ nguồn | 068–078,084–086 |
| FT-CASH-006 | Công nợ và phân bổ | 079–085 |
| FT-CASH-007 | COD thủ công | 087–092 |
| FT-CASH-008 | Chuyển quỹ | 093–097 |
| FT-CASH-009 | Chi tiết, sửa và hủy | 098–106 |
| FT-CASH-010 | Xuất và in | 020–021,055–056,107–108 |
| FT-CASH-011 | RBAC và Audit | 109–112 |
| FT-CASH-012 | Biên giới tích hợp | 113–115 |

[Quyết định](../../07-management/decisions/cashbook-decisions-v1.0.md) · [Ảnh](../../01-reference-analysis/so-quy/reference-notes.md) · [BR](../../04-business-rules/cashbook-rules.md) · [Flow](../../05-user-flows/so-quy/cashbook-flow.md) · [AC/TC](../../06-testing/so-quy/cashbook-ac-tc.md) · [Hợp đồng tích hợp](../../07-management/integrations/cashbook-integration-register.md)

## Cập nhật phạm vi Báo cáo (05/12/2026)

REPORT-D04–06: không triển khai màn Báo cáo tài chính/Kênh bán hàng. Không hiển thị liên kết Xem báo cáo nếu dẫn đến Báo cáo tài chính đã loại. Giữ checkbox hạch toán, dữ liệu, ledger, công nợ và quy tắc nguồn. Thu chi cuối ngày là màn đọc dữ liệu Sổ quỹ, không thay thế báo cáo tài chính. [SCR-REPORT-001](../bao-cao/cuoi-ngay/SCR-REPORT-001.md).
