# SCR-CUS-001 — Khách hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn | 04/12/2026 | MOD-CUSTOMER**

Phê duyệt 132 đề xuất, trong đó D112–114 bị thay thế bởi yêu cầu cuối: không Chiết khấu thanh toán, không Tạo QR tại Khách hàng. D02–04 xác nhận bỏ toàn bộ chức năng nhóm. Không triển khai mã nguồn. Xem [quyết định](../../07-management/decisions/customer-decisions-v1.0.md), [ảnh tham chiếu](../../01-reference-analysis/khach-hang/reference-notes.md), [nghiệp vụ](../../04-business-rules/customer-rules.md), [tính năng](../../03-feature-specs/khach-hang/customer-features.md), [luồng](../../05-user-flows/khach-hang/customer-flow.md), [AC/TC](../../06-testing/khach-hang/customer-ac-tc.md).

## 1. Phạm vi và giao diện danh sách (D01–36)

Một màn danh sách với chi tiết inline, các popup không cần route riêng. Sidebar lọc; toolbar tìm nhanh/nâng cao, + Khách hàng, Import file, menu ... Xuất file, cài đặt cột. Không nhóm khách, chi nhánh, gear/help chưa có nghiệp vụ. Mở một dòng tại một thời điểm, mặc định tab Thông tin. Checkbox chọn qua trang, xóa chọn khi thay bộ lọc hoặc tìm kiếm. Mặc định mới nhất ngày tạo, 20 dòng; 10/20/50/100. Hàng tổng tính trên toàn bộ khách thỏa điều kiện, không cộng lại theo phân trang hay địa chỉ. Khách lẻ không là hồ sơ khách hàng, báo cáo Dashboard vẫn tổng hợp giao dịch khách lẻ.

| Bộ lọc | Mặc định và điều kiện |
|---|---|
| Ngày tạo | Toàn thời gian, bộ lọc ngày chung và tùy chỉnh |
| Người tạo | Nhiều nhân viên; kể cả đã ngừng hoạt động khi lọc lịch sử |
| Loại | Tất cả/Cá nhân/Công ty; đề xuất map cá nhân/hộ kinh doanh sang Cá nhân, doanh nghiệp sang Công ty |
| Giới tính | Tất cả gồm chưa khai báo; Nam/Nữ |
| Sinh nhật | Toàn thời gian; khoảng ngày/tháng, không phụ thuộc năm sinh; quy tắc 29/2 và khoảng qua năm là technical proposal cần kiểm thử |
| Ngày giao dịch cuối | Toàn thời gian; bán/trả hợp lệ gần nhất; khách chưa giao dịch chỉ lọc được ở toàn thời gian (đề xuất) |
| Tổng bán | Khoảng tiền Từ/Tới bao gồm hai đầu, kỳ riêng mặc định toàn thời gian, không tác động nợ hiện tại |
| Nợ hiện tại | Khoảng số có dấu, hai đầu bao gồm |
| Khu vực giao hàng | Địa chỉ hồ sơ hoặc địa chỉ nhận hàng đang sử dụng; khớp một khách chỉ một lần |
| Trạng thái | Đang hoạt động mặc định, Tất cả/Ngừng hoạt động |

Tìm nhanh mã, tên, cả hai điện thoại (OR). Tìm nâng cao 5 trường: mã/tên/điện thoại, email, địa chỉ, ghi chú, mã hóa đơn liên kết. Các trường đã nhập và bộ lọc kết hợp AND; chuẩn hóa tìm tiếng Việt, chữ hoa/thường. Không tìm dữ liệu bị cấm xem. Không truy cập chứng từ trái quyền. Giá trị Từ lớn hơn Tới báo lỗi; không tự hoán đổi. Loading/empty/error/retry phân biệt, không hiện lỗi thành danh sách rỗng. Các guard kỹ thuật là đề xuất triển khai, chưa phải hành vi KiotViet đã xác minh.

**22 cột:** Mã khách hàng, Tên khách hàng, Loại khách hàng, Điện thoại, Giới tính, Ngày sinh, Email, Facebook, Công ty, Mã số thuế, Số CCCD/CMND, Địa chỉ, Khu vực giao hàng, Phường/Xã, Người tạo, Ngày tạo, Ghi chú, Ngày giao dịch cuối, Nợ hiện tại, Tổng bán, Tổng bán trừ trả hàng, Trạng thái. Mặc định 6: Mã, Tên, Điện thoại, Nợ, Tổng bán, Bán trừ trả; áp dụng quyền trước hiển thị. Cột điện thoại đề xuất hiển thị số chính, số phụ trong chi tiết. Lưu riêng tài khoản, ít nhất một cột hợp quyền, Bỏ qua không lưu, khôi phục mặc định. Dữ liệu nhạy cảm/tiền không được lộ qua tổng, tìm kiếm, export hoặc API trái quyền.

## 2. Hồ sơ và popup tạo/sửa (D37–57)

| Trường | Quy tắc |
|---|---|
| Tên | Bắt buộc, trim, không chỉ khoảng trắng, cho trùng |
| Mã | Nhập tay hoặc sinh tự động nếu trống, unique trong shop; ID bất biến; lịch sử dùng ID, không đổi liên kết |
| Điện thoại 1/2 | Tùy chọn, chuỗi giữ số 0 đầu, cảnh báo trùng cả hai vị trí giữa khách; không gộp tự động |
| Email, Facebook | Tùy chọn; email đúng định dạng nếu nhập; không tích hợp Facebook |
| Sinh nhật, giới tính | Ngày không tương lai, chưa khai báo hợp lệ |
| Ảnh | Một JPG/PNG/WebP ≤2MB, lỗi định dạng/kích thước không lưu ảnh; avatar mặc định |
| Địa chỉ hồ sơ | Tùy chọn; tỉnh/thành, phường/xã phụ thuộc danh mục chung; không tự đổi địa chỉ cũ |
| Ghi chú | Tùy chọn, sửa nhanh theo quyền |
| Người tạo, ngày tạo | Server ghi, bất biến |
| Trạng thái, số dư | Tạo mới active và 0, không nhập trực tiếp công nợ |

Thông tin xuất hóa đơn là dữ liệu riêng: loại cá nhân/hộ kinh doanh mặc định hoặc doanh nghiệp, MST, tên đơn vị, CCCD/CMND, tên người mua, địa chỉ, tỉnh/thành, phường/xã, email, hộ chiếu, ngân hàng, điện thoại, số tài khoản. Các trường nhạy cảm chỉ thu khi cần; không đưa vào export mặc định. Validation chuyên biệt doanh nghiệp, tra cứu MST, nguồn ngân hàng và chính sách lưu/che thông tin Pending. Đây là hồ sơ xuất hóa đơn, không bao hàm phát hành hóa đơn điện tử. Form chia phần collapsible như ảnh, footer Bỏ qua/Lưu; nếu dirty đóng phải hỏi, lưu hợp lệ đóng/refresh, lỗi giữ form và báo theo trường. Thêm nhanh ở Hóa đơn/Đặt hàng/Bán hàng dùng chung nguồn và validation; không có trường nhóm. Mã sửa/unique và snapshot lịch sử cần kiểm tra kỹ thuật; không đổi ID.

## 3. Bốn tab chi tiết (D58–80)

### Thông tin
Avatar, tên/mã, người/ngày tạo, 2 điện thoại, sinh nhật, giới tính, email, Facebook, địa chỉ, ghi chú, thông tin xuất hóa đơn. Trống hiển thị Chưa có. Chỉnh sửa mở form chung; link thêm thông tin xuất hóa đơn mở form đúng phần. Xóa chỉ khi đủ điều kiện chưa chốt; ngừng hoạt động theo mục 6. Không chi nhánh hoặc nhóm.

### Địa chỉ nhận hàng
Bảng Tên địa chỉ, Tên người nhận, SĐT, Địa chỉ nhận, Ngày tạo. Empty message và + Địa chỉ mới. Popup 6 trường: tên địa chỉ bắt buộc, người nhận, điện thoại, địa chỉ chi tiết, tỉnh/thành, phường/xã. Đủ dữ liệu bắt buộc khi sử dụng để giao; cho lưu nháp hồ sơ chưa đầy đủ là đề xuất chưa xác nhận. Tối đa một mặc định; sửa/ngừng sử dụng theo quyền, giữ lịch sử; không chọn địa chỉ ngừng sử dụng cho đơn mới. Bỏ qua/Xong, lỗi giữ dữ liệu. Địa chỉ hồ sơ, hóa đơn và địa chỉ giao là riêng biệt. Snapshot người nhận/địa chỉ ở hóa đơn/vận đơn; không cập nhật dây chuyền. Không tự ghi lại hồ sơ khi nhân viên sửa địa chỉ vận đơn.

### Lịch sử bán/trả hàng
Mã giao dịch, Thời gian, Người bán, Tổng cộng, Trạng thái; mới nhất trước. Hóa đơn dương, trả âm, link chứng từ có quyền, xuất Excel/CSV toàn bộ phạm vi lọc lịch sử. Chứng từ không hoàn thành hoặc hủy không vào chỉ số; hiển thị lịch sử chứng từ theo trạng thái gốc, chính sách hiện các chứng từ hủy trong lịch sử là chi tiết Pending. Không cộng phiếu đặt hàng như hóa đơn. Tổng bán = tổng giá trị hàng trên hóa đơn hoàn thành hợp lệ sau giảm giá, không gồm khoản thu hộ ngoài tiền hàng; Tổng bán trừ trả = tổng bán − giá trị hàng trả hoàn tất hợp lệ theo ngày trả trong cùng kỳ, không phụ thuộc ngày hóa đơn gốc. Có thể âm trong kỳ nếu trả nhiều hơn bán; không ép 0. Ví dụ tham chiếu 31.391.000 − 759.000 = 30.632.000. Không phải doanh thu thực thu. Ngày giao dịch cuối từ bán/trả hợp lệ, không từ cập nhật hồ sơ/thu nợ.

### Nợ cần thu từ khách
Dropdown Tất cả giao dịch mặc định, Bán hàng, Trả hàng, Thanh toán, Thanh toán (Sổ quỹ), bổ sung Điều chỉnh khi nguồn sẵn sàng. Các mục ngoài phần quan sát chưa biết; không thêm nghiệp vụ chiết khấu thanh toán. Bảng Mã phiếu, Thời gian, Loại, Giá trị có dấu, Dư nợ sau giao dịch; link theo quyền. Mới nhất trước; phân trang nội bộ đề xuất 10 như ảnh. Dư nợ lịch sử không tính lại theo lọc. Nút Xuất file công nợ, Xuất file, Thanh toán, Điều chỉnh; **không Chiết khấu thanh toán, không Tạo QR**. Có thể xem lịch sử chứng từ cũ thuộc loại đã loại nếu có và được phép, không sinh mới.

## 4. Công nợ / Thanh toán (D81–102, D115–117)

Ledger bất biến theo sự kiện nghiệp vụ. Số dư dương khách nợ; âm shop có nghĩa vụ hoặc khoản trả trước chưa xử lý; 0 nợ ròng bằng 0 không chứng minh từng hóa đơn đã tất toán. Ghi tăng toàn bộ nghĩa vụ bán hợp lệ và ghi giảm khoản thực thu riêng nếu trả ngay, không vừa ghi nợ ròng vừa trừ tiền lần nữa. Trả hàng hợp lệ giảm nghĩa vụ, hoàn tiền thực tế tăng lại phần số dư âm đã được trả; không tự hoàn tiền chỉ vì nhận hàng. Ưu tiên xử lý nợ hóa đơn gốc; không tự cấn hóa đơn khác. COD/cọc đã nhận không thu lại. Không có khách định danh thì không cấp công nợ. Công thức: dư cuối = dư đầu + nghĩa vụ bán − khoản thanh toán − giá trị trả hợp lệ + hoàn thực chi ± điều chỉnh hợp lệ. Các nghĩa vụ đang tranh chấp, phí, cọc, hàng đổi, điều chỉnh khác vẫn theo hợp đồng nguồn; không mặc định là tiền hàng.

Popup Thanh toán: tên/nợ hiện tại chỉ đọc; thời gian mặc định hiện tại, người thu mặc định tài khoản thao tác, đổi theo quyền; tiền mặt/chuyển khoản; số tiền >0; nợ còn preview, ghi chú tùy chọn. Nếu vượt nợ hoặc nợ không dương: không phát sinh thu theo luồng nợ thường đến khi có chính sách trả trước/số dư. Phân bổ vào hóa đơn mặc định bật, bảng Mã hóa đơn/Thời gian/Giá trị/Đã thu trước/Còn cần thu/Tiền thu. FIFO hóa đơn cũ nhất chưa tất toán; người có quyền sửa phân bổ; từng khoản ≤ dư nợ hóa đơn, tổng phân bổ ≤ tiền thu, không âm. Tắt phân bổ hoặc phân bổ thiếu: theo dõi phần chưa phân bổ riêng; quy tắc sử dụng lại, cấn trừ và xử lý khi tổng nợ lệch nợ hóa đơn Pending, không tự tái thu hay tự đóng hóa đơn. Đề xuất chặn thu phần đang được bảo đảm bởi tiền chưa phân bổ cho tới khi đối chiếu. Ví dụ nợ 500k/400k/300k, thu 700k: FIFO 500k/200k/0, nợ còn 500k; không tạo thêm doanh số. Trước ghi kiểm tra lại số dư/đủ quyền, tránh race; phiếu thu và ledger/allocation atomic hoặc cơ chế tương đương (thiết kế kỹ thuật). Một lần thu một ID dùng chung Sổ quỹ; doanh thu Dashboard chỉ phần đủ điều kiện ngày thực thu; allocation sau không tạo thu mới. Bỏ qua không ghi. Tạo phiếu thu & In ghi trước mở print; cancel print không rollback. Lỗi lưu không tự hiển thị đã thu. Mẫu in, hợp đồng tài khoản ngân hàng/kỳ khóa sổ, hủy/đảo chứng từ, cutoff và thực thu COD chờ Sổ quỹ; không sinh chứng từ giả. Không đổi tồn kho.

## 5. Điều chỉnh công nợ (D103–111)

Popup nợ hiện tại chỉ đọc, thời gian, số dư mục tiêu, lý do bắt buộc. Preview delta = mục tiêu − số dư cũ; xác nhận tác động và cảnh báo điều chỉnh tổng không đổi nợ từng hóa đơn/phiếu trả. Ví dụ 1.000.000 → 800.000, sự kiện −200.000, chi tiết hóa đơn giữ nguyên. Không sửa ledger cũ; người thực hiện, trước/sau, thời gian, lý do, ID lưu audit. Admin hoặc quyền riêng; kiểm tra lại dư khi submit, nếu thay đổi yêu cầu preview lại; delta 0 đề xuất không ghi. Không tự sinh thu/chi, doanh thu, tồn kho. Theo dõi khoản chênh lệch riêng, không tự cấn các hóa đơn; giải quyết chênh lệch Pending. Điều chỉnh số âm có thể biểu thị nghĩa vụ nhưng quy tắc xử lý số âm và kỳ lịch sử vẫn Pending. Không triển khai chiết khấu thanh toán và QR tại module này.

## 6. Ngừng hoạt động, kích hoạt lại, xóa (D118–123)

Popup xác nhận: thông tin/giao dịch giữ nguyên. Khách ngừng hoạt động không dùng cho bán/đặt mới; vẫn truy xuất lịch sử, xử lý giao dịch cũ, trả theo hóa đơn cũ, thanh toán nợ cũ theo quyền; không tự hủy vận đơn/công nợ. Kích hoạt lại được phép theo quyền, chi tiết UI chưa quan sát. Xóa chỉ xem xét nếu không có giao dịch/công nợ/địa chỉ hay liên kết nghiệp vụ; tiêu chí đầy đủ và kiểu xóa Pending; không bật chức năng xóa thật khi chưa chốt, không cascade. Audit trạng thái.

## 7. Import / Export / RBAC (D124–132)

XLSX mẫu tải được, kiểm tra toàn bộ trước ghi, báo lỗi theo dòng, không tự ghi đè mã trùng, cảnh báo điện thoại trùng, cập nhật chỉ theo chế độ chủ động được duyệt chi tiết. Không import số dư, lịch sử giao dịch hay dữ liệu công nợ bằng hồ sơ. Contract cột/limit/rollback/mẫu import Pending. Export Excel/CSV theo dòng đã chọn hoặc toàn bộ lọc; quyền kiểm tra server, không mặc định chứa CCCD/hộ chiếu/tài khoản ngân hàng; lọc dữ liệu tài chính theo quyền. Export công nợ riêng khách, khác export lịch sử; mẫu báo cáo Pending. Quyền tách xem hồ sơ, tạo/sửa, địa chỉ, ngừng/kích hoạt, xóa, import/export, xem tài chính, thu tiền, điều chỉnh; quyền chính xác/ma trận Pending. Audit không ghi dữ liệu nhạy cảm thô vào log. Technical Design về concurrency, idempotency, schema, API, dữ liệu nhạy cảm và retention còn mở.

## 8. Liên module và phạm vi thay đổi

[Thiết lập giá](../hang-hoa/thiet-lap-gia/SCR-PRICE-001.md): bỏ nhóm khách khỏi phạm vi bảng giá (CUS-D02–04 ưu tiên PRICE-D31 và phần nhóm của D33), giữ người tạo, hiệu lực, trạng thái, membership hàng hóa, snapshot, bảng chung mặc định. Không xóa lịch sử cũ hoặc nhóm Nhà cung cấp. Hóa đơn/Đặt hàng thêm nhanh không nhóm. Dashboard Top khách lẻ không phải nhóm khách hàng cấu hình. Không thay đổi chiết khấu giá hàng hóa hay chiết khấu Nhà cung cấp, QR hóa đơn ngoài phạm vi này. Đặt hàng không đổi kho; xuất kho giao hàng lúc Đã lấy hàng; mọi thanh toán công nợ không đổi kho. RET-002 vẫn Draft v0.2. Các dependency ở [register](../../07-management/dependency-register.md).
