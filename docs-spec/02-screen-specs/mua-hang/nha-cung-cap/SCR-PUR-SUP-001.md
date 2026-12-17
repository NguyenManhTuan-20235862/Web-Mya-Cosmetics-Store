# SCR-PUR-SUP-001 — Danh sách và chi tiết inline Nhà cung cấp

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** Functional Baseline v1.0 giới hạn · **Ngày:** 2026-12-02 · **Nguồn:** 62 câu đã xác nhận (bao gồm quyết định hoãn), hai bản Draft v0.2 và mô tả 11 ảnh trong chat. Các hành vi mới là thiết kế được duyệt, không phải kiểm chứng KiotViet. **Không phải bản nghiệm thu production.**

## 1. Mục tiêu, phạm vi, quyền

Xem, tìm, lọc, xuất danh sách NCC và xem chi tiết inline để phục vụ Mua hàng. Menu Mua hàng chỉ có Nhà cung cấp, Nhập hàng, Trả hàng nhập; các chữ nhỏ “Nhà cung cấp”/“Mua hàng” là đề mục không click. Không đưa hóa đơn đầu vào hoặc mua dịch vụ vào menu. Một shop, một kho; chi nhánh chỉ hiển thị nếu dữ liệu có. Quyền xem danh sách, xem trường nhạy cảm, xuất/import và xem công nợ phải tách theo RBAC; ma trận quyền chi tiết Pending. Không hiện dữ liệu nhạy cảm trong log/analytics.

## 2. Bố cục và dữ liệu

Tiêu đề `Nhà cung cấp`; tìm nhanh placeholder `Theo mã, tên, số điện thoại`; icon mở tìm nâng cao. Toolbar: `+ Nhà cung cấp`, `Import file`, `Xuất file`, cấu hình cột, bánh răng, dấu hỏi. Import XLSX chỉ tạo mới, có mẫu tải về; quy tắc tại mục 8, chi tiết mẫu/mapping Pending; bánh răng và dấu hỏi Pending, không tự gán tác dụng. Không có star.

Thanh lọc trái: Nhóm nhà cung cấp (`Tạo mới`), Tổng mua Từ/Tới, Thời gian Toàn thời gian/Tùy chỉnh, Nợ hiện tại Từ/Tới, Trạng thái Tất cả/Đang hoạt động/Ngừng hoạt động. D36 thay D10: **Thời gian là kỳ phát sinh mua hàng**. Tổng mua gộp và Tổng mua trừ trả hàng tính theo kỳ, Nợ cần trả hiện tại độc lập với kỳ. Công thức logic tại mục 9; mốc ghi sổ, giá trị phiếu, số dư đầu kỳ và phát sinh nợ âm thực tế còn phụ thuộc module nguồn.

Tìm nâng cao có `Theo mã, tên, số điện thoại`, `Theo ghi chú`, nút `Tìm kiếm`. Khi tìm/lọc, về trang đầu và bỏ selection. Sắp xếp mặc định ngày tạo mới nhất trước; khi trùng cần thứ tự ổn định bằng ID để phân trang, quy tắc ID kỹ thuật. Phân trang mặc định 20; tùy chọn 10/20/50/100. D37 thay phần đổi trang của D05: **giữ selection khi chuyển trang**; xóa khi đổi tìm kiếm hoặc bộ lọc, thống nhất với Kiểm kho. Giữ lựa chọn khi đổi cỡ trang là đề xuất nhất quán với common, chưa xác nhận riêng.

### 2.1 Cấu hình cột

18 cột dữ liệu configurable theo hai nhóm 9+9 trong menu ảnh 8; 6 cột mặc định: Mã nhà cung cấp, Tên nhà cung cấp, Điện thoại, Email, Nợ cần trả hiện tại, Tổng mua. Mười hai cột còn lại có thể bật: Nhóm nhà cung cấp, Địa chỉ, Khu vực, Phường/Xã, Công ty, Ghi chú, Mã số thuế, Số CCCD/CMND, Người tạo, Ngày tạo, Tổng mua trừ trả hàng, Trạng thái. Checkbox là điều khiển riêng, không tính vào 18. Cách chia chính xác từng nhóm 9 cột phải đối chiếu ảnh 8 khi tích hợp, không tự gán nhóm. Lưu cấu hình theo tài khoản, có khôi phục mặc định. Cột nhạy cảm chỉ cho bật/xuất khi có quyền.

### 2.2 Selection và xuất

Checkbox chọn dòng/trang phục vụ xuất, không kéo theo xóa hoặc cập nhật hàng loạt. Có chọn: xuất các NCC đang chọn. Không chọn: xuất toàn bộ kết quả theo tìm kiếm/lọc hiện tại. Hỗ trợ Excel và CSV, theo hợp đồng common export; mã/điện thoại/CCCD phải giữ số 0 đầu và phòng CSV formula injection. Đổi tìm kiếm/lọc xóa selection; chuyển trang giữ selection theo ID và hiển thị tổng số đã chọn; báo số đã chọn và trạng thái loading/error/success cho xuất. Xuất dữ liệu nhạy cảm theo RBAC. Trường hợp tập kết quả rỗng phải thông báo, không phát file sai.

## 3. Chi tiết inline

Click một dòng mở khối ngay dưới dòng; chỉ một NCC mở cùng lúc. Click dòng khác đóng khối cũ; đóng/đổi trang/lọc/tìm về trạng thái đóng. Không để click checkbox tự mở detail. Có ba tab đúng nhãn:

1. **Thông tin:** tên, mã, chi nhánh nếu có, người tạo, ngày tạo, nhóm, điện thoại, email, địa chỉ, ghi chú, link `Thêm thông tin xuất hóa đơn`; cuối khối có Xóa, Chỉnh sửa, Ngừng hoạt động/Kích hoạt lại theo trạng thái. Link hóa đơn mở modal sửa và focus phần hóa đơn. Xóa và thay đổi hoạt động Pending, không đặc tả luồng thực thi.
2. **Lịch sử nhập/trả hàng:** Mã phiếu, Thời gian, Người tạo, Tổng cộng, Trạng thái; `Xuất file` theo common nếu phạm vi dữ liệu được chốt. Mã phiếu mở chi tiết phiếu Nhập hàng/Trả hàng nhập tương ứng. Trạng thái đủ điều kiện và xuất ở tab này cần module phiếu xác nhận.
3. **Nợ cần trả nhà cung cấp:** dropdown `Tất cả giao dịch` lọc loại giao dịch; bảng Mã phiếu, Thời gian, Loại, Giá trị, Nợ cần trả nhà cung cấp. Nút `Xuất file công nợ` và `Xuất file` còn Pending về mẫu và phạm vi; `Thanh toán`, `Điều chỉnh`, `Chiết khấu thanh toán` đã chốt nghiệp vụ cơ sở D38–48, xem mục 9–10. Chưa kiểm chứng giao diện thực tế của các popup. Không suy ra công thức nợ từ một dòng mẫu.

Các tab cần loading, empty, error, retry; không biến lỗi quyền thành bảng rỗng. Khi click mã phiếu không truy cập được, báo lỗi rõ và giữ ngữ cảnh. Thời gian/giá trị hiển thị theo common; múi giờ và quy tắc làm tròn theo baseline cần đối chiếu khi tích hợp.

## 4. Rules, trạng thái và ngoại lệ

| ID | Quy tắc |
|---|---|
| SUP-R01 | Menu có đúng 3 mục; đề mục không tương tác. |
| SUP-R02 | Tìm quick theo mã/tên/điện thoại, advanced thêm ghi chú. |
| SUP-R03 | Kỳ phát sinh mua theo D36 thay D10; nợ hiện tại độc lập kỳ. |
| SUP-R04 | Tổng mua gộp, tổng mua ròng, nợ hiện tại theo D59–61; nguồn chứng từ Pending. |
| SUP-R05 | Bộ lọc nhóm chọn một; mỗi NCC tối đa một nhóm theo D51. |
| SUP-R06 | D37 giữ selection qua trang; bỏ khi đổi lọc/tìm (thay D05). |
| SUP-R07 | Chỉ một detail mở, có đúng 3 tab. |
| SUP-R08 | Cấu hình 18 cột, 6 mặc định, lưu theo tài khoản. |
| SUP-R09 | Export selected hoặc filtered, Excel/CSV, quyền và an toàn dữ liệu. |
| SUP-R10 | Xóa/trạng thái Pending; các thao tác tài chính có baseline logic riêng, chưa bật khi thiếu tích hợp/quyền. |

Trạng thái chính: `loading-list → list/empty/error`; `list → detail-open → tab-loading → tab-content/empty/error`; `selection → export-loading → success/error`. Đổi tìm/lọc xóa selection và detail; đổi trang chỉ đóng detail, giữ selection. Yêu cầu mới sau yêu cầu cũ phải không ghi đè UI bằng kết quả cũ. Với dữ liệu được sửa/xóa đồng thời, refresh và thông báo thay đổi; không dùng selection cũ để xuất sai bản ghi.

## 5. Luồng

**Tìm/lọc:** vào màn → tải danh sách → nhập quick hoặc mở advanced → Tìm kiếm → áp bộ lọc → reset trang/selection/detail → hiển thị kết quả hoặc empty/error.

**Xem:** click dòng → mở inline tab Thông tin → đổi 3 tab → click mã phiếu mở phiếu tương ứng hoặc Chỉnh sửa mở SCR-PUR-SUP-002.

**Xuất:** chọn dòng hoặc để trống → Xuất file → chọn Excel/CSV theo common → kiểm quyền và kết quả → tải file/thông báo lỗi.

## 6. Acceptance criteria và test cases

| AC/TC | Điều kiện và kết quả mong đợi |
|---|---|
| SUP-AC01 / TC01 | Menu chỉ 3 mục; đề mục không click/không vào tab order như link. |
| SUP-AC02 / TC02 | Quick và advanced trả đúng trường; ghi chú chỉ qua advanced; empty/error rõ. |
| SUP-AC03 / TC03 | Kỳ mua D36: giao dịch trong kỳ tính vào tổng mua; nợ hiện tại không bị lọc theo kỳ. |
| SUP-AC04 / TC04 | Lọc Tổng mua gộp và Nợ hiện tại theo D59–61; tích hợp nguồn còn **blocked**. |
| SUP-AC05 / TC05 | Đổi lọc/tìm bỏ selection, chuyển trang giữ các ID đã chọn và tổng đếm. |
| SUP-AC06 / TC06 | 18 cột gồm 6 mặc định; lưu riêng 2 tài khoản, reset về mặc định, cột nhạy cảm theo quyền. |
| SUP-AC07 / TC07 | Selected export đúng ID; không chọn export đúng tập lọc; Excel/CSV giữ leading zero, CSV không chạy formula. |
| SUP-AC08 / TC08 | Chỉ một inline mở; ba tab đúng nhãn; lỗi mỗi tab không phá danh sách. |
| SUP-AC09 / TC09 | Mã phiếu mở đúng loại chi tiết; link hóa đơn focus đúng phần modal sửa. |
| SUP-AC10 / TC10 | Người thiếu quyền không xem/xuất trường nhạy cảm hoặc gọi action tài chính. |
| SUP-AC11 / TC11 | Bàn phím mở/đóng detail, chuyển tab, focus, nhãn đọc màn hình; kiểm desktop và viewport nhỏ được hỗ trợ. |
| SUP-AC12 / TC12 | Request chậm/lỗi và dữ liệu thay đổi đồng thời không tạo selection/export sai. |

## 7. Chưa chốt / phụ thuộc

Xem [nhật ký quyết định](../../../07-management/decisions/supplier-decisions-dependencies.md) và [Dependency Register](../../../07-management/dependency-register.md). D36–62 đã được xác nhận; các chi tiết nguồn, quyền, hủy, nợ âm, import và xuất công nợ còn mở. Đã đối chiếu ZIP baseline Hàng hóa 54 file trong lần tích hợp này.


## 8. Import file nhà cung cấp — D54–57

- Điểm mở: `Import file` từ toolbar; popup đề xuất có Tải file mẫu, Chọn file `.xlsx`, vùng kết quả kiểm tra và nút nhập sau khi kiểm tra hợp lệ; bố cục/nhãn chưa kiểm chứng.
- File mẫu đề xuất dùng các trường của SCR-PUR-SUP-002, chỉ tên bắt buộc; không có trường nợ, không có phép sửa mã/NCC hiện hữu. Mã hệ thống cấp khi tạo. Tên sheet, tiêu đề cột, giới hạn file/dòng, encoding dữ liệu ô, quy tắc nhận diện bản ghi trùng, quy tắc blank row và xử lý cột lạ là Pending; mẫu gốc không có.
- Đọc và validate toàn bộ trước ghi, hiển thị lỗi theo số dòng/tên trường. Có bất kỳ lỗi thì không nhập. Không dùng import để thay đổi bản ghi hiện hữu hoặc công nợ. Không đưa công thức Excel không tin cậy vào thực thi; text phải giữ số 0 đầu. D56 chốt pre-validation; cách rollback lỗi khi ghi, concurrent duplicate/idempotency cần Technical Design, không công bố tính nguyên tử import là quyết định đã chốt.
- Sau nhập thành công làm mới danh sách; trạng thái: chưa chọn file → kiểm tra → có lỗi / hợp lệ → xác nhận nhập (đề xuất) → đang nhập → thành công/lỗi. Không tự nhận thành công khi server chưa xác nhận.

## 9. Tổng mua, Tổng mua trừ trả hàng và nợ hiện tại — D36, D59–62

Với NCC `s`, kỳ `P`, thời điểm xem `t`:

| Chỉ số | Công thức logic đã chốt |
|---|---|
| Tổng mua | `Σ giá trị phải trả của phiếu nhập đã hoàn thành thuộc s trong P` trước trừ thanh toán và trả hàng. |
| Tổng mua trừ trả hàng | `Tổng mua(P) − Σ giá trị phiếu trả hàng nhập đã hoàn thành của s trong P`. |
| Nợ cần trả hiện tại | `Σ biến động công nợ có dấu của các chứng từ hợp lệ của s đến t`. |
| Hàng tổng đầu bảng | Tổng tương ứng của mọi NCC phù hợp bộ lọc, không chỉ trang hoặc các dòng checkbox. |

Nợ hiện tại không giảm vì đổi kỳ thống kê; các khoản thanh toán không làm giảm Tổng mua. Chỉ số mua ròng có thể âm về mặt công thức nếu kỳ trả lớn hơn nhập; không ép về 0. Kỳ mua và kỳ trả dùng ngày nghiệp vụ do module nguồn cung cấp; biên ngày, timezone, ngày hoàn thành vs ngày chứng từ, thành phần giá trị phải trả (giảm giá/thuế/chi phí/rounding), số dư đầu kỳ, thu hồi chứng từ và định giá trả hàng **chưa chốt**. Không sử dụng giá bán, giá vốn hiện tại hay tiền đã trả thay cho giá trị phiếu. Không tính phiếu tạm vào Tổng mua. Chỉ lọc Nợ hiện tại trên nợ hiện tại, không trên tổng mua ròng.

Ví dụ minh họa: trong kỳ nhập hoàn thành 100 triệu, trả hoàn thành 20 triệu; Tổng mua 100 triệu, Tổng mua trừ trả 80 triệu. Giả sử số dư đầu kỳ bằng 0 và các chứng từ này tạo nợ tương ứng +100/-20 triệu, đã thanh toán 30 triệu, điều chỉnh tăng 2 triệu và chiết khấu 1 triệu thì nợ hiện tại là 51 triệu nếu không có phát sinh khác. Đây là giả định minh họa, không quy định công nợ phải ghi toàn giá trị phiếu bất kể trả ngay; hợp đồng Nhập hàng cần xác định phát sinh thanh toán ngay và chống đếm trùng.

## 10. Nghiệp vụ công nợ

### 10.1 Sổ phát sinh

Nguồn logic là các chứng từ hợp lệ, liên kết `supplierId` bất biến, mã chứng từ, loại, thời điểm, giá trị có dấu, số dư sau phát sinh, tác nhân, ghi chú và tham chiếu nghiệp vụ. Không sửa trực tiếp số dư hay lịch sử. Dấu cộng tăng nghĩa vụ phải trả, dấu trừ giảm nghĩa vụ. Hình thức lưu số dư vật hóa và replay, điều chỉnh lịch sử/hủy, sắp xếp giao dịch trùng thời gian và quyền xem còn chờ thiết kế. Lọc loại giao dịch chỉ lọc dòng hiển thị, không tính lại số dư lịch sử của dòng từ tập lọc.

Dropdown gồm: Tất cả giao dịch, Nhập hàng, Trả hàng nhập, Thanh toán, Điều chỉnh công nợ, Chiết khấu thanh toán (D48). Tất cả không áp điều kiện loại; nguồn các phiếu vẫn cần module tương ứng. Chưa có contract cho giao dịch ứng trước/hoàn tiền hoặc loại số dư đầu kỳ.

### 10.2 Thanh toán công nợ

Form đề xuất được duyệt nghiệp vụ: nhà cung cấp và nợ hiện tại read-only; số tiền, phương thức Tiền mặt/Chuyển khoản, ghi chú, preview nợ sau, Bỏ qua/Xác nhận. Số tiền dương và không vượt nợ hiện tại; cho trả một phần hoặc toàn bộ. Nếu nợ bằng/nhỏ hơn 0 thì không cho thao tác trả nợ theo luồng này. Công thức preview `nợ sau = nợ trước − số tiền`; trước xác nhận hiển thị NCC, số tiền, phương thức, nợ sau. Commit phải tái kiểm tra số dư và quyền; dữ liệu thay đổi thì yêu cầu đọc/preview lại (biện pháp an toàn đề xuất).

Ghi chứng từ thanh toán, biến động nợ âm và **một phiếu chi Sổ quỹ liên kết** trong cùng giao dịch nghiệp vụ; không ghi giảm nợ lần hai vì phiếu chi, không ghi doanh thu bán hàng. ID liên kết/đối soát và khóa chống lặp còn chờ Sổ quỹ/Technical Design. Nếu bất kỳ phần nào thất bại, không công bố kết quả thành công hoặc để trạng thái ghi một nửa. Chưa bật thao tác trước khi tích hợp quyền, tài khoản quỹ, hoàn tác và đối soát. Không tự sinh dòng tiền từ lịch sử phiếu không thuộc phạm vi thanh toán.

### 10.3 Điều chỉnh công nợ

Form đề xuất: NCC, nợ hiện tại, chọn tăng/giảm, số tiền dương, lý do bắt buộc, preview, xác nhận. Tạo chứng từ riêng; delta `+số tiền` hoặc `−số tiền`; không tự phát sinh tiền thu/chi, không sửa trực tiếp các phiếu cũ. Giảm quá số dư, điều chỉnh khi nợ âm và số dư đầu kỳ chưa chốt: không bật nhánh chưa có quy tắc; giữ Pending. Không giả định có quyền ghi lùi ngày. Commit và audit nguyên tử với công nợ.

### 10.4 Chiết khấu thanh toán

Form đề xuất: NCC, nợ hiện tại, số tiền được chiết khấu, lý do/ghi chú, preview, xác nhận. Tạo chứng từ giảm nợ; không phát sinh thu/chi tiền, không tự sửa giá vốn hay giá trị phiếu nhập đã hoàn thành. Giới hạn chiết khấu, chiết khấu vượt nợ, áp vào phiếu cụ thể, điều kiện chiết khấu và hạch toán khác Pending. Chưa bật các nhánh chưa có quy tắc; không tự ép nợ về 0.

### 10.5 Điều kiện chung và giao diện an toàn

D46: chứng từ, công nợ và Sổ quỹ liên quan phải thành công/thất bại cùng nhau. D47: popup xác nhận trước mọi nghiệp vụ tài chính. D45: nợ âm có thể phát sinh trong tương lai khi ứng trước hoặc NCC còn phải hoàn tiền; cách ghi nhận/hiển thị/lọc/hoàn tiền chi tiết chưa chốt. Không triển khai ứng trước hoặc nhận hoàn tiền theo suy diễn. Hủy chứng từ tài chính chưa chốt; không cho sửa hoặc xóa trực tiếp để đảo số dư. Đề xuất giữ transaction ID, version check, idempotency, audit trước/sau, trạng thái pending/success/error; giải pháp kỹ thuật chưa nghiệm thu. Khi bấm Bỏ qua ở popup không ghi dữ liệu. Mẫu hai file xuất công nợ và chính xác UI KiotViet tiếp tục Pending.

### 10.6 Trạng thái và quyền

`idle → input → validation-error/preview → confirm → saving → success/error/conflict`; chỉ success làm mới số dư; khi timeout chưa rõ commit, truy vấn kết quả bằng ID thay vì tự tạo chứng từ thứ hai (đề xuất kỹ thuật). Tách quyền xem công nợ, thanh toán, điều chỉnh, chiết khấu, xuất công nợ; mã quyền/ma trận chưa chốt. Số tiền và thông tin nhà cung cấp do server xác minh; không tin dữ liệu preview gửi từ client. Không hiển thị dữ liệu nhạy cảm cho người thiếu quyền. Giao diện Figma và công thức làm tròn/giới hạn giá trị chờ Technical Design.

## 11. Quy tắc và kiểm thử mở rộng

Nguồn chuẩn cho SUP-R01–33 là [Supplier Business Rules](../../../04-business-rules/supplier-rules.md); [AC/TC SUP-AC01–42](../../../06-testing/mua-hang/nha-cung-cap/supplier-ac-tc.md) chứa 22 ca kế thừa đã sửa mâu thuẫn và 20 ca bổ sung. Xem [luồng](../../../05-user-flows/mua-hang/nha-cung-cap/supplier-flow.md) và [chức năng](../../../03-feature-specs/mua-hang/nha-cung-cap/supplier-features.md). Không có kết quả chạy ứng dụng.
