# SCR-PUR-SUP-002 — Modal tạo/sửa Nhà cung cấp

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** Functional Baseline v1.0 giới hạn · **Ngày:** 2026-12-02 · **Nguồn:** D20–25, D29, D49–53 và mô tả ảnh 6–7 trong chat; nhóm mới là thiết kế được duyệt, chưa kiểm chứng UI. **Dùng chung khi Nhập hàng.** Chưa phải bản nghiệm thu production.

## 1. Mục tiêu và điểm mở

Tạo NCC từ toolbar danh sách hoặc từ luồng Nhập hàng; sửa từ chi tiết inline. Dùng một modal cùng layout và nhóm trường, dữ liệu đầu vào/đầu ra tương thích với Nhập hàng. Sau tạo từ Nhập hàng, chọn NCC mới cho phiếu đang lập mà không làm mất dữ liệu phiếu; kiểm tra trùng và refresh danh sách theo API khi hợp đồng Nhập hàng được chốt. Sau sửa, refresh detail/list và giữ ngữ cảnh. Chỉ người có quyền tạo/sửa được mở và lưu. Chi tiết quyền Pending.

## 2. Layout và trường

| Nhóm | Trường | Rule |
|---|---|---|
| Cơ bản | Tên nhà cung cấp | **Bắt buộc duy nhất theo D20**; trim khoảng trắng ngoài; tên rỗng sau trim không hợp lệ. Quy tắc trùng tên Pending. |
| Cơ bản | Mã nhà cung cấp | `Tự động`, hệ thống sinh; không nhập tay ở tạo. Mã bất biến sau khi tạo theo D52; quy tắc sinh chuỗi Pending. |
| Cơ bản | Điện thoại, Email | Tùy chọn; validate cơ bản nếu có nhập. Lưu dạng chuỗi, giữ số 0 đầu và dấu `+` nếu được chấp nhận; không ép format cố định khi ảnh có mã giả `000000102`. |
| Địa chỉ | Địa chỉ, Khu vực (Tỉnh/Thành phố), Phường/Xã | Tùy chọn; Phường/Xã chỉ chọn sau Khu vực. Đổi Khu vực thì xóa Phường/Xã không còn hợp lệ và báo rõ. |
| Phân loại | Nhóm nhà cung cấp, Ghi chú | Tùy chọn; chọn tối đa một nhóm từ danh mục; `Tạo mới` mở popup nhóm phẳng, tên bắt buộc không trùng, ghi chú tùy chọn (D49–51). |
| Xuất hóa đơn | Tên công ty, Mã số thuế, Số CCCD/CMND | Tùy chọn trong form này. Mã số thuế validate cơ bản nếu nhập; CCCD/CMND lưu chuỗi, không bỏ số 0 đầu. Điều kiện bắt buộc ở quy trình khác Pending, không tự áp pháp lý. |

Nút cuối: `Bỏ qua`, `Lưu`. `Bỏ qua` đóng modal; nếu có dữ liệu chưa lưu, cần xác nhận mất thay đổi theo common modal (nội dung xác nhận cần đối chiếu baseline). `Lưu` khóa lặp submit, báo validation tại trường, loading/success/error. Nếu API lỗi, giữ dữ liệu để sửa/thử lại; không tạo hai NCC do retry. Mã do server cấp phải duy nhất trong shop; xử lý va chạm bằng lỗi rõ và retry an toàn. Không ghi dữ liệu nhạy cảm vào log/analytics.

## 3. Tạo và sửa

**Tạo:** mở modal trống → nhập tên, tùy chọn các trường khác → kiểm tra tại client và server → lưu thành công → nhận ID/mã mới → đóng modal, làm mới nơi mở. Từ Nhập hàng, gắn NCC vừa tạo vào phiếu đang lập; nếu gắn thất bại, giữ phiếu và thông báo, không tạo thêm NCC khi retry.

**Sửa:** mở với dữ liệu NCC hiện tại → cùng layout và trường → chỉ thay các trường người dùng sửa → lưu → đồng bộ list/detail. Link `Thêm thông tin xuất hóa đơn` mở modal sửa và focus nhóm Xuất hóa đơn. Mã bất biến và công nợ không sửa trực tiếp trong form; mã và các trường không được quyền xem/sửa phải được bảo vệ cả UI và API; không để dữ liệu bị xóa khi submit form thiếu quyền. Nếu NCC đã đổi bởi người khác, xử lý xung đột cập nhật theo hợp đồng API Pending; tối thiểu không ghi đè im lặng.

**Nhóm mới:** link trong bộ lọc hoặc form mở popup nhóm không phân cấp, tên bắt buộc/không trùng, ghi chú tùy chọn. Sau lưu đề xuất refresh danh mục và chọn nhóm mới tại nơi mở; hành vi chi tiết, normalization tên, sửa/xóa nhóm Pending. NCC tối đa một nhóm, có thể không thuộc nhóm. Không làm mất dữ liệu modal NCC đang nhập.

## 4. Rules, trạng thái, cạnh biên

| ID | Quy tắc |
|---|---|
| SUP-R11 | Chỉ Tên NCC bắt buộc. |
| SUP-R12 | Mã tự sinh khi tạo, không nhập tay, bất biến sau tạo. |
| SUP-R13 | Tạo/sửa cùng layout và nhóm trường. |
| SUP-R14 | Email, điện thoại, mã số thuế validate cơ bản khi có giá trị; không format cứng hoặc mất leading zero. |
| SUP-R15 | Phường/Xã phụ thuộc Tỉnh/Thành phố. |
| SUP-R16 | Link hóa đơn mở form sửa và focus đúng nhóm. |
| SUP-R17 | Modal dùng được từ Nhập hàng và không làm mất phiếu đang lập. |

Trạng thái: `closed → open-clean/open-dirty → validating → saving → success/field-error/server-error`; `open-dirty → discard-confirmation → closed/open-dirty`. Trường hợp kết nối mất sau submit: không tự gửi lại tạo nếu chưa biết kết quả; cần idempotency/request key ở API. Với mã số thuế/CCCD lưu dạng text, export và import liên quan cũng giữ số 0 đầu. Giới hạn ký tự, normalization Unicode, quy tắc trùng điện thoại/email/tax và bảo vệ HTML ghi chú chờ thiết kế API; hiển thị phải escape nội dung không tin cậy.

## 5. Acceptance criteria và test cases

| AC/TC | Điều kiện và kết quả mong đợi |
|---|---|
| SUP-AC13 / TC13 | Chỉ tên bắt buộc; các trường còn lại để trống vẫn lưu được nếu server chấp nhận. |
| SUP-AC14 / TC14 | Mã không nhập tay ở tạo, được cấp sau lưu; va chạm mã không tạo bản ghi sai. |
| SUP-AC15 / TC15 | Tạo và sửa cùng trường/layout; sửa không xóa trường bị ẩn do quyền. |
| SUP-AC16 / TC16 | Giá trị `000000102`/số có zero đầu đi qua form và lưu không mất ký tự; không ép định dạng điện thoại cố định. |
| SUP-AC17 / TC17 | Email/phone/tax lỗi cơ bản hiển thị tại trường; không tự áp độ dài pháp lý CCCD/tax chưa chốt. |
| SUP-AC18 / TC18 | Đổi Tỉnh/Thành xóa Phường/Xã không hợp lệ; keyboard và nhãn điều khiển hoạt động. |
| SUP-AC19 / TC19 | Từ Nhập hàng tạo NCC rồi chọn đúng NCC, dữ liệu phiếu giữ nguyên; lỗi gắn NCC báo rõ. |
| SUP-AC20 / TC20 | Link hóa đơn mở edit/focus đúng nhóm; Bỏ qua sau sửa cảnh báo mất dữ liệu. |
| SUP-AC21 / TC21 | Lỗi server/retry không tạo trùng; giữ dữ liệu form và focus lỗi; kiểm viewport desktop/nhỏ được hỗ trợ. |
| SUP-AC22 / TC22 | Không quyền tạo/sửa hoặc xem trường nhạy cảm bị chặn cả UI/API. |

## 6. Phụ thuộc và quyết định mở

Quy tắc sinh mã; normalization tên nhóm, sửa/xóa nhóm; hợp đồng chọn NCC trong Nhập hàng; RBAC; trường nhạy cảm; quy tắc validate chi tiết và yêu cầu xuất hóa đơn ở nghiệp vụ khác. Xem [nhật ký quyết định](../../../07-management/decisions/supplier-decisions-dependencies.md).


## 7. Bổ sung D49–53: nhóm, sửa và lịch sử

Popup nhóm gồm Tên nhóm bắt buộc, Ghi chú tùy chọn, Bỏ qua/Lưu (bố cục đề xuất); validate tên rỗng/trùng ở server; nhóm phẳng, không tạo quan hệ cha/con. Việc sửa thông tin NCC không làm thay đổi chứng từ, lịch sử hoặc công nợ đã phát sinh; `supplierId` và mã giữ nguyên. Lưu tên/địa chỉ lịch sử theo hợp đồng chứng từ nguồn (cấu trúc snapshot chưa chốt), không âm thầm tái ghi dữ liệu lịch sử. Không cho sửa công nợ, trạng thái chưa có nghiệp vụ, hoặc mã NCC từ modal. Nhập hàng tái sử dụng cùng modal; lựa chọn sau tạo là hành vi thiết kế, contract gắn phiếu và lỗi còn chờ module Nhập hàng.

Xem [BR](../../../04-business-rules/supplier-rules.md), [AC/TC](../../../06-testing/mua-hang/nha-cung-cap/supplier-ac-tc.md) và [flow](../../../05-user-flows/mua-hang/nha-cung-cap/supplier-flow.md). Không chốt validation pháp lý hoặc giới hạn dữ liệu chưa có nguồn.
