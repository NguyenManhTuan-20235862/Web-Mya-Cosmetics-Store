# BR-IMP2 — Functional Baseline v1.0 giới hạn

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


42 quy tắc D01–42 đã được xác nhận, gồm quyết định hoãn. Không ghi đè BR-IMP-01–24; bổ sung nguồn danh sách theo D39. Technical Design và các chức năng Pending chưa được nghiệm thu.

| ID | Chủ đề | Quy tắc | Nguồn |
|---|---|---|---|
| BR-IMP2-01 | Phạm vi form | Bỏ Chi nhánh, Số hóa đơn đầu vào và Mã đặt hàng nhập vì chưa có nghiệp vụ đặt hàng nhập. | IMP2-D01 |
| BR-IMP2-02 | Người và ngày | Người tạo tự động, người nhập mặc định người tạo; chọn nhân viên đang hoạt động; ngày nhập mặc định hiện tại theo giờ shop. | IMP2-D02 |
| BR-IMP2-03 | Mã phiếu | Tự sinh khi lưu lần đầu, duy nhất và bất biến; mở form chưa sinh chứng từ. | IMP2-D03 |
| BR-IMP2-04 | Nhà cung cấp | Tìm theo mã/tên/điện thoại; chọn một NCC đang hoạt động; cho đổi NCC khi phiếu tạm. | IMP2-D04 |
| BR-IMP2-05 | Tạo NCC tại chỗ | Dấu + mở modal NCC dùng chung, lưu xong chọn NCC mới và giữ dữ liệu phiếu. | IMP2-D05 |
| BR-IMP2-06 | Tìm hàng | F3 focus, tìm mã/tên/barcode không dấu; chỉ hàng đang kinh doanh, mỗi đơn vị bán có mã riêng. | IMP2-D06 |
| BR-IMP2-07 | Kết quả gợi ý | Hiện ảnh, mã, tên, đơn vị, giá nhập tham khảo và tồn quy đổi; Khách đặt chưa có nguồn thì hoãn, không hiển thị 0 giả. | IMP2-D07 |
| BR-IMP2-08 | Thêm hàng | Chọn kết quả tạo dòng số lượng 1; trùng cùng SKU và đơn vị tăng số lượng, không ghi đè giá/giảm giá đang nhập. | IMP2-D08 |
| BR-IMP2-09 | Đơn vị | Chọn đơn vị đã cấu hình; khác đơn vị là dòng riêng, quy về cùng tồn vật lý; không tự sửa hệ số. | IMP2-D09 |
| BR-IMP2-10 | Thêm SKU | Dấu + cạnh tìm kiếm mở form hàng hóa dùng chung, lưu xong thêm đơn vị cơ bản; chưa nhập tồn ở form SKU. | IMP2-D10 |
| BR-IMP2-11 | Thao tác dòng | Sửa số lượng, đơn giá, giảm giá, ghi chú; xóa dòng; thành tiền chỉ đọc; thay đổi cập nhật tổng ngay. | IMP2-D11 |
| BR-IMP2-12 | Số lượng | Dương, đúng độ chính xác đơn vị; hệ số quy đổi dương, chụp snapshot khi hoàn thành; không nhập âm hay 0. | IMP2-D12 |
| BR-IMP2-13 | Đơn giá mặc định | Lấy giá nhập cuối hợp lệ theo đơn vị (quy từ đơn vị cơ bản); nếu chưa có thì để trống, không lấy giá bán hay 0 giả. | IMP2-D13 |
| BR-IMP2-14 | Hàng tặng | Đơn giá 0 được nhập rõ ràng; không coi là giá chưa nhập; giá âm không hợp lệ. | IMP2-D14 |
| BR-IMP2-15 | Độ chính xác tiền | Đơn giá/giá vốn lưu decimal tối thiểu 6 chữ số thập phân; chứng từ VND làm tròn từng thành tiền đến đồng gần nhất, half-up; không dùng float. | IMP2-D15 |
| BR-IMP2-16 | Giảm giá dòng | Cho nhập VND trên cả dòng hoặc %, % tính trên số lượng × đơn giá; không vượt tiền dòng, không âm. | IMP2-D16 |
| BR-IMP2-17 | Thành tiền dòng | Làm tròn tiền gốc dòng; trừ giảm giá dòng đã làm tròn; tổng tiền hàng là tổng thành tiền sau giảm giá dòng. | IMP2-D17 |
| BR-IMP2-18 | Giảm giá toàn phiếu | Cho VND hoặc %, tính trên tổng tiền hàng sau giảm dòng; không vượt tổng, không âm; tổng 0 chỉ giảm 0. | IMP2-D18 |
| BR-IMP2-19 | Cần trả NCC | Tổng tiền hàng − giảm giá toàn phiếu; không gồm chi phí vận chuyển/thuế riêng chưa chốt; không đồng nhất nợ toàn NCC. | IMP2-D19 |
| BR-IMP2-20 | Phân bổ giảm giá phiếu | Phân bổ theo thành tiền dòng sau giảm dòng; làm tròn xuống từng phần, phân dư theo phần lẻ lớn nhất, hòa theo ID dòng; tổng phân bổ khớp tuyệt đối. | IMP2-D20 |
| BR-IMP2-21 | Giá trị nhập kho | Giá trị ròng dòng = thành tiền − giảm toàn phiếu phân bổ; không trừ tiền thanh toán/chiết khấu thanh toán. | IMP2-D21 |
| BR-IMP2-22 | Số lượng nhập kho | Số lượng cơ bản = số lượng nhập × hệ số; cộng theo SKU vật lý; không nhân bản tồn theo đơn vị. | IMP2-D22 |
| BR-IMP2-23 | Giá vốn | Bình quân gia quyền di động trên tồn và giá trị nhập ròng theo SKU; tồn cũ 0 thì giá vốn = giá trị nhập / lượng cơ bản nhập. | IMP2-D23 |
| BR-IMP2-24 | Tồn âm | Chặn hoàn thành toàn phiếu nếu có SKU tồn âm tại thời điểm ghi sổ; chính sách định giá tồn âm tiếp tục Pending. | IMP2-D24 |
| BR-IMP2-25 | Giá nhập cuối | Giá ròng sau giảm dòng và giảm toàn phiếu trên lượng cơ bản của lần nhập; một phiếu nhiều đơn vị cùng SKU dùng bình quân của phiếu; phiếu đã hoàn thành mới cập nhật. | IMP2-D25 |
| BR-IMP2-26 | Hàng miễn phí và giá nhập cuối | Giá ròng 0 hợp lệ, có thể cập nhật giá nhập cuối về 0; không coi là thiếu nguồn. | IMP2-D26 |
| BR-IMP2-27 | Ngày ghi nhận | Tách ngày nhập và thời điểm ghi sổ thực tế; không cho ngày nhập tương lai; hoàn thành theo thứ tự ghi sổ, không hồi tố giá vốn; nhập lùi ngày trước kỳ đã khóa/đã phát sinh biến động SKU thì chặn, chính sách hồi tố Pending. | IMP2-D27 |
| BR-IMP2-28 | Tiền trả NCC | Mặc định 0; cho trả một phần/toàn bộ, 0 ≤ tiền trả ≤ cần trả; phương thức tiền mặt/chuyển khoản nếu trả >0. | IMP2-D28 |
| BR-IMP2-29 | Tính vào công nợ | Hiển thị nợ tăng thêm = cần trả − tiền trả (số dương hoặc 0), không có toggle bỏ qua công nợ; nguồn ảnh có số âm theo quy ước hiển thị khác. | IMP2-D29 |
| BR-IMP2-30 | Sổ công nợ và Sổ quỹ | Ghi một khoản nợ tăng theo cần trả và một khoản giảm theo tiền thực trả nếu >0; liên kết một phiếu chi duy nhất, 0 không tạo phiếu chi. | IMP2-D30 |
| BR-IMP2-31 | Lưu tạm | Có ít nhất một dòng; cho thiếu NCC/đơn giá nhưng không lưu dữ liệu sai định dạng; không ghi tồn, giá vốn, giá nhập cuối, công nợ hay Sổ quỹ. | IMP2-D31 |
| BR-IMP2-32 | Hoàn thành | Bắt buộc NCC hoạt động, ít nhất một dòng hợp lệ, mọi giá đã nhập (0 hợp lệ), số lượng/đơn vị/giảm/tiền trả hợp lệ; preview và xác nhận. | IMP2-D32 |
| BR-IMP2-33 | Nhất quán | Ghi phiếu, tồn, thẻ kho, giá vốn/giá nhập cuối, công nợ, phiếu chi cùng thành công hoặc cùng thất bại; chống hoàn thành trùng. | IMP2-D33 |
| BR-IMP2-34 | Phiếu hoàn thành | Khóa thông tin nghiệp vụ, chỉ sửa ghi chú có quyền và audit như IMP-001; hủy phiếu đã nhập Pending. | IMP2-D34 |
| BR-IMP2-35 | Rời trang | Có thay đổi chưa lưu thì cảnh báo; lỗi lưu giữ dữ liệu, không báo thành công giả; thành công mở chi tiết phiếu đã lưu. | IMP2-D35 |
| BR-IMP2-36 | Import XLSX | Mẫu riêng có mã đơn vị hàng, số lượng, đơn giá, loại/giá trị giảm giá dòng, ghi chú; file mẫu KiotViet và UI picker Pending. | IMP2-D36 |
| BR-IMP2-37 | Kiểm tra import | Preview, kiểm toàn file và lỗi từng dòng, không áp nếu có lỗi; giá 0 khác trống; mã không tồn tại không tự tạo SKU; import chỉ sửa bản nháp. | IMP2-D37 |
| BR-IMP2-38 | Trùng import | Trùng mã đơn vị trong file báo lỗi; trùng dòng đang có cho chọn ghi đè dòng hoặc bỏ qua (preview trước); không tự cộng dẫn đến nhập trùng. | IMP2-D38 |
| BR-IMP2-39 | Tổng ở danh sách | Cần trả NCC là giá trị phiếu sau giảm giá, trước thanh toán; nợ còn lại của riêng phiếu không mặc định suy ra nợ NCC; hàng tổng chỉ cộng RECEIVED phù hợp lọc, không cộng DRAFT/CANCELLED; tổng số lượng theo đơn vị hiển thị, không gọi là số vật lý chung. | IMP2-D39 |
| BR-IMP2-40 | Điều khiển chưa rõ | Grid, bốn icon toolbar, popup chọn giá/giảm giá, UI thanh toán/import/xác nhận và mẫu thực tế giữ Pending; không bật chức năng chưa xác minh. | IMP2-D40 |
| BR-IMP2-41 | Phân quyền | Tách quyền tạo/lưu tạm/hoàn thành/xem giá vốn/thanh toán; mã quyền và quỹ/tài khoản cụ thể Pending; không cho client vượt quyền. | IMP2-D41 |
| BR-IMP2-42 | Chi phí và hậu kiểm | Chi phí nhập ngoài giá hàng, thuế/hóa đơn, hồi tố, trả hàng, hoàn tiền và hủy completed chưa chốt; không tự tính hoặc giả lập phát sinh. | IMP2-D42 |

Công thức và ví dụ xem [spec](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md).

## Addendum Trả hàng nhập v1.0
IMP2-D42 đã có hợp đồng trả theo RET-D17–68: phiếu nguồn RECEIVED, giá ròng snapshot, residual, không sửa chứng từ gốc; chi phí/thuế/hủy/hồi tố tiếp tục Pending. Xem [BR-RET](purchase-return-rules.md).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Nhập hàng ghi phiếu chi phần thực trả; chưa trả không sinh chi. Không tự hạch toán chi phí vận hành từ thanh toán NCC. Hủy nguồn, âm quỹ ngoại lệ và cost chưa chốt giữ Pending. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).
