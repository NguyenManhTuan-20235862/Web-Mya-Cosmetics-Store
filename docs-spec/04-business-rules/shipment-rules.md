# BR-SHIP — Vận đơn

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| BR | Quy tắc | Trace |
|---|---|---|
| BR-SHIP-01 | Chứng từ nguồn là hóa đơn giao hàng đã ghi nhận; không tạo từ phiếu đặt hay hóa đơn tại shop; một vận đơn giao đi cho một hóa đơn. | D01–07 |
| BR-SHIP-02 | Mã nội bộ duy nhất, bất biến; tạo lặp không sinh bản thứ hai. Khóa duy nhất nguồn và cơ chế retry là đề xuất kỹ thuật, cần nghiệm thu. | D04–07,53 |
| BR-SHIP-03 | Bộ lọc và tìm kiếm dùng chung; đếm từng tab theo các điều kiện không gồm tab trạng thái đang chọn, độc lập phân trang; Tất cả không đếm trùng. | D08–37 |
| BR-SHIP-04 | Cấu hình riêng tài khoản, tối thiểu một cột, Bỏ qua không ghi; tab config Pending. | D38–44 |
| BR-SHIP-05 | Snapshot thông tin nhận từ hóa đơn, không ghi ngược hồ sơ khách; dữ liệu tài chính/hàng hóa hóa đơn chỉ đọc. | D45–52 |
| BR-SHIP-06 | Mã, người và giờ tạo bất biến; số kiện, khối lượng/kích thước giữ từ nguồn; không quy đổi cân nặng/carrier; người giao là nhân viên nội bộ. | D53–60 |
| BR-SHIP-07 | Lưu chỉ sửa trường hợp lệ theo quyền/trạng thái, audit; không dùng nút Lưu để vượt cổng chuyển trạng thái hoặc tài chính. | D47,61,83 |
| BR-SHIP-08 | In/reprint không đổi trạng thái giao, kho, tài chính; không tự coi mở print preview là đã in. | D62–63 |
| BR-SHIP-09 | COD dự kiến là khoản phải thu hộ hợp lệ còn lại; trả trước phân bổ không thu lại. COD dự kiến, thực thu và tiền nộp về shop không phải một chỉ số; hợp đồng custody/đối soát Pending. | D64–66,70–72 |
| BR-SHIP-10 | Giá hàng và phí giao tách riêng; payer sender/receiver; không có phí đối tác; phân loại phí, nguồn số liệu và công thức phân bổ Pending. | D67–69 |
| BR-SHIP-11 | Giao thành công không tự tạo phiếu thu COD. Chỉ ghi sự kiện thực thu hợp lệ một lần; doanh thu theo BR-REV, không tính phí thu hộ hay cọc lần hai. | D65,70–72 |
| BR-SHIP-12 | Tạo/chỉnh metadata vận đơn không ghi thẻ kho, giá vốn hoặc số lượng; thời điểm xuất hàng Pending, chỉ một nghiệp vụ nguồn ghi kho. | D73–74 |
| BR-SHIP-13 | Chuyển hoàn chỉ nhập lại hàng thực nhận, từng xuất và đủ điều kiện; liên kết nguồn để tránh nhập/hoàn tiền trùng với RET; hủy Pending. | D75–77 |
| BR-SHIP-14 | Sự kiện trạng thái chung được ghi lịch sử bất biến, thời gian/actor/state/note; ánh xạ từ vận đơn sang hóa đơn theo DEL-D49–50; thanh toán độc lập. | D36–37,78–82 |
| BR-SHIP-15 | Tách quyền xem, sửa, giao việc, cập nhật trạng thái, COD, in và xuất; kiểm tra phía server là đề xuất kỹ thuật bắt buộc nghiệm thu trước bật chức năng. | D83 |


| ID | Nội dung | Quyết định đã xác nhận |
|---|---|---|
| SHIP-D01 | Phạm vi | Vận đơn phục vụ tự giao hàng nội bộ shop. |
| SHIP-D02 | Đối tác | Không tích hợp hãng vận chuyển. |
| SHIP-D03 | Chi nhánh | Loại bỏ vì chỉ có một cửa hàng. |
| SHIP-D04 | Tạo vận đơn | Tự sinh từ hóa đơn giao hàng được ghi nhận thành công. |
| SHIP-D05 | Bán tại shop | Không sinh vận đơn. |
| SHIP-D06 | Mã vận đơn | Tự sinh mã nội bộ duy nhất. |
| SHIP-D07 | Số vận đơn | Một vận đơn giao đi trên một hóa đơn giai đoạn đầu; tách nhiều Pending. |
| SHIP-D08 | Sắp xếp | Mới nhất theo thời gian tạo. |
| SHIP-D09 | Phân trang | Mặc định 20; 10/20/50/100. |
| SHIP-D10 | Checkbox | Chọn nhiều để xuất file. |
| SHIP-D11 | Selection | Giữ qua các trang, xóa khi đổi bộ lọc hoặc tab. |
| SHIP-D12 | Chi tiết inline | Chỉ mở một vận đơn tại một thời điểm. |
| SHIP-D13 | Empty | Hiện không tìm thấy kết quả. |
| SHIP-D14 | Xuất file | Excel/CSV theo lựa chọn hoặc kết quả lọc. |
| SHIP-D15 | Thời gian tạo | Mặc định tháng này. |
| SHIP-D16 | Thời gian hoàn thành | Mặc định toàn thời gian. |
| SHIP-D17 | Bộ lọc ngày | Tái sử dụng bộ lọc thời gian chung. |
| SHIP-D18 | Trạng thái in | Đã in, Chưa in. |
| SHIP-D19 | Bên trả phí | Người nhận, Người gửi. |
| SHIP-D20 | Thu hộ tiền | Có COD, Không COD. |
| SHIP-D21 | Người tạo | Chọn nhiều nhân viên. |
| SHIP-D22 | Nhân viên ngừng hoạt động | Vẫn có trong bộ lọc lịch sử. |
| SHIP-D23 | Khu vực | Dùng chung dữ liệu địa chỉ. |
| SHIP-D24 | Đối tác giao hàng | Loại bỏ bộ lọc. |
| SHIP-D25 | Khai giá, bảo hiểm | Loại bỏ. |
| SHIP-D26 | Đối soát nhanh | Loại bỏ. |
| SHIP-D27 | Đối soát COD nội bộ | Pending Quản lý giao hàng và Sổ quỹ. |
| SHIP-D28 | Checkbox rỗng | Không giới hạn nhóm tương ứng. |
| SHIP-D29 | Tìm nhanh | Theo mã vận đơn. |
| SHIP-D30 | Tìm nâng cao | Mã vận đơn, tên hoặc điện thoại người nhận, mã hóa đơn, ghi chú giao hàng. |
| SHIP-D31 | Mã đối soát | Pending. |
| SHIP-D32 | Quy tắc tìm | Kế thừa Hóa đơn. |
| SHIP-D33 | Tab mặc định | Tất cả. |
| SHIP-D34 | Đếm tab | Theo bộ lọc hiện tại, độc lập trang phân trang. |
| SHIP-D35 | Khác | Chứa trạng thái không hiện trực tiếp. |
| SHIP-D36 | Nguồn trạng thái | Dùng chung với Hóa đơn và Quản lý giao hàng. |
| SHIP-D37 | Vòng đời | Chờ Quản lý giao hàng chốt đầy đủ. |
| SHIP-D38 | Cài đặt hiển thị | Popup hai tab. |
| SHIP-D39 | Cài đặt cột | Giữ 15 cột phù hợp tại mục cấu hình. |
| SHIP-D40 | Lưu cấu hình | Riêng theo tài khoản. |
| SHIP-D41 | Tối thiểu | Một cột. |
| SHIP-D42 | Bỏ qua | Không áp dụng thay đổi. |
| SHIP-D43 | Khôi phục | Cho phép về mặc định. |
| SHIP-D44 | Cài đặt tab | Pending giao diện và hành vi. |
| SHIP-D45 | Tab chi tiết | Thông tin và Lịch sử giao hàng. |
| SHIP-D46 | Người nhận | Snapshot từ hóa đơn khi tạo vận đơn. |
| SHIP-D47 | Sửa người nhận | Theo trạng thái và quyền. |
| SHIP-D48 | Sửa địa chỉ | Không tự cập nhật hồ sơ khách hàng. |
| SHIP-D49 | Mã hóa đơn | Mở hóa đơn nếu có quyền. |
| SHIP-D50 | Khách hàng | Mở hồ sơ nếu có quyền. |
| SHIP-D51 | Hàng hóa và giá trị | Chỉ đọc. |
| SHIP-D52 | Ghi chú hóa đơn | Chỉ đọc, sửa tại Hóa đơn. |
| SHIP-D53 | Mã vận đơn | Không sửa sau khi sinh. |
| SHIP-D54 | Người tạo, thời gian tạo | Không chỉnh sửa. |
| SHIP-D55 | Số kiện | Kế thừa dữ liệu đóng gói từ hóa đơn. |
| SHIP-D56 | Trọng lượng, kích thước | Giữ để hỗ trợ giao nội bộ. |
| SHIP-D57 | Trọng lượng quy đổi | Loại bỏ. |
| SHIP-D58 | Người giao | Chọn nhân viên giao hàng nội bộ. |
| SHIP-D59 | Dịch vụ vận chuyển | Loại bỏ. |
| SHIP-D60 | Ghi chú giao hàng | Sửa theo quyền. |
| SHIP-D61 | Lưu | Chỉ cập nhật dữ liệu hợp lệ, có audit. |
| SHIP-D62 | In | In hoặc in lại; mẫu in Pending. |
| SHIP-D63 | Trạng thái in | Cách xác nhận in thành công Pending; mở cửa sổ in không đồng nghĩa đã in. |
| SHIP-D64 | COD dự kiến | Từ nghĩa vụ còn phải thu của giao dịch giao hàng. |
| SHIP-D65 | Tiền trả trước | Không thu trùng. |
| SHIP-D66 | Trạng thái COD | Độc lập trạng thái giao hàng. |
| SHIP-D67 | Phí giao hàng | Lưu riêng giá trị hàng hóa. |
| SHIP-D68 | Bên chịu phí | Người gửi hoặc người nhận. |
| SHIP-D69 | Phí trả đối tác | Loại bỏ. |
| SHIP-D70 | Giao thành công | Không tự xác nhận COD đã thu. |
| SHIP-D71 | Phiếu thu COD | Chỉ ghi một lần theo sự kiện thực thu hợp lệ. |
| SHIP-D72 | Doanh thu | Kế thừa Dashboard thực thu. |
| SHIP-D73 | Tạo/sửa vận đơn | Không trực tiếp đổi tồn kho. |
| SHIP-D74 | Thời điểm xuất kho | Chờ Quản lý giao hàng, không xuất trùng hóa đơn. |
| SHIP-D75 | Chuyển hoàn | Chỉ hoàn tồn lượng đã xuất và thực nhận đủ điều kiện. |
| SHIP-D76 | Trả hàng/chuyển hoàn | Không nhập kho hoặc hoàn tiền trùng. |
| SHIP-D77 | Hủy vận đơn | Điều kiện và ảnh hưởng kho, tài chính Pending. |
| SHIP-D78 | Lịch sử | Tự ghi khi thay đổi trạng thái. |
| SHIP-D79 | Thông tin lịch sử | Thời gian, người thực hiện, trạng thái, ghi chú liên quan. |
| SHIP-D80 | Đối tác trong lịch sử | Loại bỏ. |
| SHIP-D81 | Sửa lịch sử | Không cho phép. |
| SHIP-D82 | Đồng bộ | Hóa đơn, Vận đơn, Quản lý giao hàng cùng nguồn trạng thái. |
| SHIP-D83 | Phân quyền | Tách xem, sửa, phân công, cập nhật trạng thái, xác nhận COD, in, xuất file. |

[Revenue](revenue-rules.md) · [Inventory](inventory-rules.md) · [Invoice](invoice-create-rules.md) · [Return](sales-return-rules.md) · [Đặc tả](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md)

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](delivery-rules.md).


## Liên kết Khách hàng — CUS v1.0 (04/12/2026)

Dùng snapshot địa chỉ nhận; sửa hồ sơ không đổi vận đơn cũ. COD đã thu không được thu lại qua công nợ khách; custody/đối soát Pending.

Nguồn chuẩn: customer-rules.md (BR-CUS).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Q07 xác nhận COD tại Vận đơn/Hóa đơn qua cùng handler; chỉ nhận thực tế vào quỹ, có từng phần. Giao thành công không tự thu; custody/ship allocation/đối soát chi tiết Pending. Không có đối tác. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff cần quyền `shipment.view` (kèm `invoice.view` và `customer.sensitive.view`); chỉ xem vận đơn mình lập hoặc được giao phụ trách, mở toàn bộ khi có `shipment.view.others`. Chuyển trạng thái và nhận hàng hãng chuyển hoàn cần `shipment.process`. In cần `invoice.print` và chứng từ đúng phạm vi. Phân công, đổi người bán, sửa thông tin phụ ngoài phạm vi đã cấp, hủy đơn, xác nhận COD, ghi nợ hãng, hoàn tiền, thiết lập, tổng quan và xuất file giữ Admin. Dòng tổng, bộ lọc và API chi tiết theo đúng phạm vi; ngoài phạm vi 404; ẩn giá vốn, quỹ, phiếu thu chi, khoản hãng nợ, vẫn hiện tiền khách cần trả.
