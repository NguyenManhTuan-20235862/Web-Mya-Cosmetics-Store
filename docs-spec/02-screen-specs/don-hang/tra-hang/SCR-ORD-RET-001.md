# SCR-ORD-RET-001 — Danh sách và chi tiết Trả hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn · 04/12/2026 · 77/77 quyết định đã xác nhận · 9 ảnh · chưa production-ready.**

## 1. Phạm vi và nguồn
Menu Đơn hàng → Trả hàng (khách trả hàng bán, khác Trả hàng nhập). RET-001 chỉ danh sách, inline, nguyên tắc nghiệp vụ và hợp đồng liên module. RET-002 chưa có ảnh, chưa đặc tả giao diện tạo; không coi các luồng ghi kho, hoàn tiền, hủy là sẵn sàng chạy. Scope một shop/một kho. Không kênh bán, chi nhánh, đối tác giao hàng trên màn này. Giữ lịch sử thanh toán của Trả hàng, không mở lại tab bị loại của Hóa đơn.

[Bảng đối chiếu 9 ảnh](../../../01-reference-analysis/don-hang/tra-hang/reference-notes.md) · [Feature](../../../03-feature-specs/don-hang/tra-hang/sales-return-features.md) · [Business Rules](../../../04-business-rules/sales-return-rules.md) · [User Flows](../../../05-user-flows/don-hang/tra-hang/sales-return-flow.md) · [AC/TC](../../../06-testing/don-hang/tra-hang/sales-return-ac-tc.md)

## 2. Layout và hành vi danh sách
- Sidebar scroll độc lập có thể thu gọn (tham chiếu); toolbar tìm mã phiếu, mở nâng cao, + Trả hàng, Xuất file, cấu hình cột; gear/help Pending. Vùng danh sách có checkbox, sao, header, hàng tổng và scroll ngang nếu vượt chiều rộng. Dòng hiển thị trạng thái, mở inline khi chọn; mở B đóng A, không thay đổi selection; click link/checkbox/sao không được kích hoạt nhầm thao tác hàng (đề xuất kỹ thuật).
- Mặc định tháng này, trạng thái Đang xử lý + Đã trả; tất cả loại được hỗ trợ, sắp xếp mới tạo trước, 20 dòng. Chọn 10/20/50/100. Phân trang không nhân đôi bản ghi. Hiển thị đếm theo tập lọc. Dòng tổng theo toàn tập lọc, loại phiếu hủy khỏi số tài chính; tổng hàng/giá trị cần trả/đã trả tách riêng. Nếu có phiếu đang xử lý, không gắn nhãn tổng này là doanh thu hoặc tiền đã hoàn. Định nghĩa cột tài chính phụ thuộc chưa chốt không hiển thị số giả.
- Sao cá nhân, header sao lọc theo tài khoản. Checkbox chỉ xuất, giữ qua trang, reset khi đổi tìm/lọc (bao gồm sao); không hủy hàng loạt. Chọn tất cả trên trang là đề xuất UI; không tự suy diễn phạm vi chọn toàn bộ tập từ ảnh.
- Trạng thái UI đề xuất: loading không dùng dữ liệu giả; empty khi không có kết quả, có đường đổi bộ lọc; error có retry; permission denied không rò dữ liệu; xử lý phản hồi stale khi đổi filter. Không coi lỗi tải là danh sách rỗng.

## 3. Bộ lọc và tìm kiếm
| Bộ lọc | Mặc định / hành vi | Phụ thuộc |
|---|---|---|
| Loại trả hàng | Theo hóa đơn; các loại Trả nhanh, Chuyển hoàn, Hoàn tiền ghi nhận tên nhưng chưa kích hoạt nghiệp vụ; chọn tất cả loại hỗ trợ | RET-002, giao hàng |
| Trạng thái | Đang xử lý + Đã trả; tùy chọn Đã hủy | Chuyển trạng thái Pending |
| Trạng thái giao hàng | Chưa chọn; dùng cây Hóa đơn, chọn cha/con, áp dụng | Mapping trạng thái trả Pending, không tự coi phiếu không giao là hủy |
| Thời gian | Tháng này theo ngày trả, tùy chỉnh và preset chung | FT-COMMON-001 |
| Người tạo | Chưa chọn; multi | Nhân viên hiện tại và lịch sử |
| Người nhận trả | Chưa chọn; multi độc lập | Nhân viên hiện tại và lịch sử |
| Loại thu khác | Chưa chọn | Nguồn và công thức Pending |
| Kênh bán / Đối tác giao hàng | Không hiển thị | Ngoài scope |

OR trong nhóm, AND giữa nhóm; bỏ hết checkbox không giới hạn theo nhóm. Nhân viên ngừng hoạt động có nhãn, vẫn lọc lịch sử. Ngày tạo và ngày trả là hai trường khác nhau; timezone shop và boundary theo bộ lọc chung.

Tìm nhanh: mã phiếu trả. Nâng cao thu gọn gồm 5 trường: mã phiếu trả, mã hóa đơn, mã vận đơn bán, mã vận đơn trả, mã/tên hàng; mở rộng thêm mã/tên/số điện thoại khách hàng, ghi chú phiếu, ghi chú hàng hóa. Bấm Tìm kiếm áp dụng; thu gọn không xóa điều kiện. Dùng chung Hóa đơn/Đặt hàng: không dấu, không phân biệt hoa thường, AND giữa trường, OR giữa thuộc tính trong trường. Trường vận đơn chưa có nguồn: giữ đặc tả nhưng không bật lọc giả; kết quả không nhân bản khi nhiều dòng hàng cùng khớp. Quy tắc tìm theo cùng dòng đối với nhiều trường item là đề xuất kỹ thuật cần chốt nếu phát sinh.

## 4. Cấu hình cột
24 cột tham chiếu, loại 2 còn 22 trong danh mục, 10 bật mặc định trong ảnh. Cột phụ thuộc nguồn chỉ bật khi nguồn và quyền đã chốt; do đó 10 là mặc định tham chiếu, không cam kết đủ 10 cột hoạt động ngay. Cấu hình lưu theo tài khoản, tối thiểu một cột hợp lệ, reset về mặc định đã có nguồn và quyền. Checkbox/sao không tính vào số cột dữ liệu.

| Cột | Mặc định ảnh | Phạm vi shop |
|---|---|---|
| Mã trả hàng | Có | Giữ, theo quyền |
| Mã hóa đơn | Không | Giữ, theo quyền |
| Mã vận đơn bán | Không | Phụ thuộc nguồn, chưa bật khi thiếu |
| Mã vận đơn trả | Không | Phụ thuộc nguồn, chưa bật khi thiếu |
| Người bán | Có | Giữ, theo quyền |
| Thời gian | Có | Giữ, theo quyền |
| Thời gian tạo | Không | Giữ, theo quyền |
| Mã KH | Có | Giữ, theo quyền |
| Khách hàng | Có | Giữ, theo quyền |
| Chi nhánh | Không | Loại bỏ |
| Người nhận trả | Không | Giữ, theo quyền |
| Người tạo | Không | Giữ, theo quyền |
| Kênh bán | Không | Loại bỏ |
| Ghi chú | Không | Giữ, theo quyền |
| Tổng tiền hàng | Có | Giữ, theo quyền |
| Giảm giá | Không | Giữ, theo quyền |
| Tổng sau giảm giá | Không | Giữ, theo quyền |
| Giảm thuế hoàn lại | Không | Phụ thuộc nguồn, chưa bật khi thiếu |
| Phí trả hàng | Không | Phụ thuộc nguồn, chưa bật khi thiếu |
| Thu khác hoàn lại | Không | Phụ thuộc nguồn, chưa bật khi thiếu |
| Cần trả khách | Có | Giữ, theo quyền |
| Đã trả khách | Có | Giữ, theo quyền |
| Trạng thái | Có | Giữ, theo quyền |
| Trạng thái giao hàng | Có | Phụ thuộc nguồn, chưa bật khi thiếu |

## 5. Inline — tab Thông tin
| Trường | Hành vi |
|---|---|
| Mã trả, mã/tên khách, trạng thái | Định danh và badge; khách mở đối tượng nếu quyền |
| Người bán | Hiển thị dữ liệu nguồn lịch sử trên danh sách; không tự đồng nhất người nhận trả |
| Người tạo | Bất biến |
| Người nhận trả | Sửa nếu trạng thái và quyền cho phép, chi tiết quyền Pending |
| Ngày trả | Hiển thị; chính sách sửa Pending |
| Mã hóa đơn gốc | Liên kết nguồn nếu quyền; bắt buộc với loại Theo hóa đơn |
| Mã phiếu chi | Link chứng từ thật nếu có/quyền; không tạo link giả; nhiều phiếu chi xem lịch sử |
| Bảng giá | Snapshot lịch sử |
| Chi nhánh, Kênh bán | Không hiển thị |

Bảng dòng: Mã hàng (link quyền), Tên hàng, Số lượng, Giá trả hàng, Giảm giá, Giá nhập lại, Thành tiền. Giữ đơn vị/hệ số nguồn trong dữ liệu, hiển thị đơn vị khi cần tránh mơ hồ (đề xuất UI). Giá nhập lại là nhãn ảnh, công thức chưa chốt; không dùng để thay cost tồn kho. Giá vốn lịch sử chỉ trả cho người có quyền. Ghi chú phiếu được lưu có audit, không ghi lại dữ liệu tài chính khi sửa ghi chú.

Panel tổng: tổng lượng, tổng tiền hàng trả, giảm giá phiếu trả, phí trả hàng, VAT, cần trả khách, đã trả khách; phân biệt nghĩa vụ và thực chi, các khoản phí/VAT/thu khác giữ Pending. Ví dụ ảnh: 31 đơn vị, 1.476.000 đ, giảm giá/phí/VAT = 0, cần trả = đã trả = 1.476.000 đ; không suy diễn trường hợp khác từ dữ liệu này. Còn phải hoàn là chỉ số nghiệp vụ riêng, cách đặt vị trí UI chưa chốt. Đừng nhập 0 thay cho dữ liệu không có.

## 6. Inline — tab Lịch sử thanh toán
Chỉ đọc. Bảng mã phiếu, thời gian, người tạo, giá trị phiếu, phương thức, trạng thái, tiền chi (ảnh bị cắt cuối); nguồn chứng từ thật. Link phiếu chi nếu có quyền; chứng từ hủy/lỗi không cộng thực chi. Trạng thái nhận hàng và trạng thái hoàn tiền độc lập; không suy ra Đã trả = đã hoàn đủ. Ví dụ một khoản chuyển khoản 1.476.000 đ đã thanh toán. Không cho sửa trực tiếp bảng, không hiển thị dữ liệu nhạy cảm không cần thiết.

## 7. Các thao tác
| Nút | Điều kiện/hành vi | Giới hạn |
|---|---|---|
| + Trả hàng | Đi tới RET-002 | Chờ ảnh, không chốt UI/luồng ghi nhận |
| Hủy | Kiểm quyền và trạng thái | Hủy hoàn thành Pending; không suy diễn reversal; chưa bật thao tác nguy hiểm |
| Sao chép | Phiếu mới từ nguồn, kiểm lại lượng còn trả | Không sao chép mã phiếu, thực chi, cấn nợ, sự kiện kho; tạo phiếu chờ RET-002 |
| Xuất file | XLSX/CSV; có chọn thì xuất lựa chọn, không chọn xuất toàn bộ kết quả lọc | Mẫu thực tế Pending; kiểm quyền từng trường và bản ghi |
| Lưu | Chỉ trường được phép chỉnh sửa; audit | Không thay đổi trực tiếp nghiệp vụ đã ghi nhận |
| In | In/in lại chứng từ hợp lệ | Mẫu và hành vi chi tiết Pending, in không thay tài chính |

## 8. Hợp đồng tồn kho, giá trị và hoàn tiền
### Công thức và biên an toàn
- `q_sold`: lượng đủ điều kiện trên từng dòng bán nguồn; `q_returned`: lượng đã ghi nhận trả hợp lệ (không gồm phiếu hủy/nháp chưa ghi nhận); `q_max = q_sold − q_returned`. Định nghĩa sự kiện ghi nhận và chuyển trạng thái cụ thể chờ RET-002. Không dùng tồn hiện tại để giới hạn hàng khách trả; tồn chỉ dùng để kiểm soát nghiệp vụ Inventory phù hợp.
- `V_src`: tổng tiền hàng ròng của dòng bán nguồn sau toàn bộ phân bổ giảm giá; `Q_src`: số lượng nguồn của dòng. Diễn giải kỹ thuật của D51: giá trị lũy kế mục tiêu `round(V_src × Q_cum / Q_src)`, lần trả mới = giá trị lũy kế mục tiêu − tổng giá trị đã ghi nhận trước; lần cuối bằng đúng phần dư V_src. Dùng số thập phân/đồng nguyên; thứ tự làm tròn chi tiết, độ chính xác UOM và phân bổ phí còn Pending. Không chia cho 0; dữ liệu nguồn thiếu hoặc sai không thay bằng 0.
- Giá trị tiền hoàn và giá vốn nhập lại là hai đại lượng khác nhau. Ví dụ bán giá 300.000 giảm 50.000 → giá trị trả 250.000; cost xuất 150.000 → cost nhập lại 150.000 nếu thực nhận đủ điều kiện. Nếu nguồn xuất theo nhiều sự kiện/giá vốn, cách chọn và phân bổ cost cần chốt trước khi ghi kho; không dùng giá bán để thay cost. Công thức bình quân thông thường khi tồn không âm/mẫu số dương theo BR-INV; giá vốn tồn âm vẫn Pending.
- Kiểm tra tồn theo SKU vật lý và hệ số nguồn; mỗi lượng restock không vượt lượng đã thực xuất và chưa restock; không tự cộng hàng chưa xuất (đặc biệt giao hàng). Hàng hỏng/đã mở/không đủ điều kiện không nhập vào tồn bán được; cách ghi nhận vật lý riêng chưa chốt, không tự tiêu hủy hoặc bỏ qua audit.
- Tách giá trị phiếu trả `R`, công nợ gốc còn lại hợp lệ `D`, khoản thực thu còn có thể hoàn `P`, khoản cấn trừ `O`, nghĩa vụ hoàn `F`, số đã thực chi hoàn `A`. Ví dụ không phí/COD: `O=min(R,D)`, `F=R−O`. Chỉ cho chi số mới không vượt `F−A` và P còn khả dụng; mọi giá trị không âm. P đã tính các khoản hoàn trước, liên kết đúng nguồn và không tái sử dụng cọc đã phân bổ. Nếu dữ liệu không đủ/chênh, không giả định đã thu/đã hoàn; giữ chờ xử lý theo RET-002/Sổ quỹ. F chưa chi là nghĩa vụ trả khách, không phải phiếu chi. Không cấn trừ ngoài hóa đơn gốc.
- Ví dụ hóa đơn 1.000.000, đã thu 700.000, nợ 300.000, trả hàng 400.000: giảm nợ 300.000, nghĩa vụ hoàn 100.000; chỉ khi thực chi mới tạo chứng từ và giảm doanh thu tiền hàng đủ điều kiện 100.000. Không giảm doanh thu thêm 300.000. Không áp dụng ví dụ cho phí/COD, hoàn trước, thuế hoặc giao hàng chưa xuất.
- Đề xuất kỹ thuật chưa xác nhận riêng: dùng khóa/kiểm tra phiên bản dòng nguồn tại commit, khóa định danh sự kiện restock/offset/refund; kiểm tra số lượng, khoản tiền và snapshot trong transaction phù hợp với từng sự kiện; retry không sinh bản ghi thứ hai. Nếu hoàn tiền diễn ra sau nhập kho, không giả định tất cả sự kiện có cùng thời điểm; chỉ ghi sự kiện thực tế, giữ nghĩa vụ chưa thanh toán. Cơ chế đồng bộ ngoài hệ thống, reversal, phân bổ tiền thực thu/phí và trạng thái hoàn tất còn Pending.


## 9. Phân quyền và release gate
Tách quyền xem, tạo, sửa, nhận hàng, hoàn tiền, hủy, xem giá vốn; kiểm cả UI/API, kiểm quyền đối tượng đích và export. Audit đề xuất: người thao tác, thời điểm, định danh nguồn và chứng từ, giá trị trước/sau, lý do với nghiệp vụ thay đổi. Không ghi thông tin thanh toán bí mật vào log. Mã RBAC, API, schema, concurrency, lịch sử sự kiện, số tiền âm/tồn âm, phân bổ phí, thuế, COD, damaged stock, hủy hoàn thành, mẫu in và kiểm thử tích hợp còn Pending. Không kích hoạt RET-002 hoặc thao tác làm biến động kho/tài chính khi chưa qua release gate.

## 10. Truy vết 77 quyết định
| ID | Nội dung | Quyết định | Trạng thái |
|---|---|---|---|
| SRET-D01 | Phân chia đặc tả | RET-001 danh sách/chi tiết; RET-002 tạo phiếu, chờ ảnh. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D02 | Sắp xếp | Ngày tạo giảm dần; thứ tự phụ ổn định là đề xuất kỹ thuật. | Xác nhận |
| SRET-D03 | Phân trang | 20 mặc định; 10/20/50/100. | Xác nhận |
| SRET-D04 | Sao cá nhân | Đánh dấu lưu riêng tài khoản. | Xác nhận |
| SRET-D05 | Sao tiêu đề | Lọc các phiếu đã đánh dấu của chính tài khoản. | Xác nhận |
| SRET-D06 | Checkbox | Chỉ xuất dữ liệu; không hủy hàng loạt. | Xác nhận |
| SRET-D07 | Selection | Giữ qua trang, xóa khi đổi tìm kiếm hoặc bộ lọc. | Xác nhận |
| SRET-D08 | Inline | Chỉ một phiếu mở tại một thời điểm. | Xác nhận |
| SRET-D09 | Cột | Lưu theo tài khoản, ít nhất một cột, có khôi phục mặc định. | Xác nhận |
| SRET-D10 | Cột ngoài phạm vi | Bỏ Chi nhánh và Kênh bán. | Xác nhận |
| SRET-D11 | Hàng tổng | Toàn tập kết quả lọc, không cộng phiếu hủy vào số liệu tài chính; phân biệt giá trị phiếu và thực chi. | Xác nhận |
| SRET-D12 | Gear/help | Pending, không bật nghiệp vụ chưa biết. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D13 | Loại trả | Ghi nhận bốn loại tham chiếu: Theo hóa đơn, Trả nhanh, Chuyển hoàn, Hoàn tiền. | Xác nhận |
| SRET-D14 | Trả theo hóa đơn | Ưu tiên luồng có hóa đơn gốc. | Xác nhận |
| SRET-D15 | Trả nhanh | Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D16 | Chuyển hoàn | Chờ Quản lý giao hàng. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D17 | Hoàn tiền riêng | Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D18 | Trạng thái | Đang xử lý, Đã trả, Đã hủy. | Xác nhận |
| SRET-D19 | Trạng thái mặc định | Đang xử lý và Đã trả. | Xác nhận |
| SRET-D20 | Loại trả mặc định | Tất cả loại được hỗ trợ. | Xác nhận |
| SRET-D21 | Bỏ hết checkbox | Không giới hạn theo nhóm tương ứng. | Xác nhận |
| SRET-D22 | Trạng thái giao hàng | Tái sử dụng cây của Hóa đơn; nguồn trạng thái trả Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D23 | Đối tác giao hàng | Bỏ bộ lọc, không triển khai đối tác. | Xác nhận |
| SRET-D24 | Kênh bán | Bỏ bộ lọc. | Xác nhận |
| SRET-D25 | Ngày | Tháng này; lọc theo ngày trả, dùng bộ lọc ngày chung. | Xác nhận |
| SRET-D26 | Nhân viên | Người tạo và Người nhận trả độc lập, chọn nhiều. | Xác nhận |
| SRET-D27 | Nhân viên nghỉ | Giữ trong bộ lọc lịch sử, phân biệt bằng nhãn. | Xác nhận |
| SRET-D28 | Loại thu khác | Giữ đặc tả; nguồn và công thức Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D29 | Tìm nhanh | Theo mã phiếu trả. | Xác nhận |
| SRET-D30 | Tìm nâng cao | Tám trường như ảnh; nguồn vận đơn còn phụ thuộc. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D31 | Tìm kiếm | Dùng chung Hóa đơn/Đặt hàng, AND giữa trường, OR trong trường mã/tên/điện thoại, không dấu và không phân biệt hoa thường. | Xác nhận |
| SRET-D32 | Thu gọn | Giữ điều kiện đã nhập. | Xác nhận |
| SRET-D33 | Tab | Thông tin và Lịch sử thanh toán; khác Hóa đơn. | Xác nhận |
| SRET-D34 | Chi tiết ngoài scope | Bỏ Chi nhánh và Kênh bán. | Xác nhận |
| SRET-D35 | Người tạo | Không sửa. | Xác nhận |
| SRET-D36 | Người nhận trả | Chỉ sửa theo quyền và trạng thái. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D37 | Ngày trả | Quy tắc sửa chờ RET-002. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D38 | Mã hóa đơn | Mở hóa đơn gốc nếu đủ quyền. | Xác nhận |
| SRET-D39 | Mã phiếu chi | Mở chứng từ nếu đủ quyền. | Xác nhận |
| SRET-D40 | Khách hàng/hàng | Mở đối tượng dùng chung nếu đủ quyền. | Xác nhận |
| SRET-D41 | Bảng giá | Snapshot lịch sử, không tái tính. | Xác nhận |
| SRET-D42 | Bảng dòng trả | Giữ cột ảnh; công thức Giá nhập lại Pending; không đồng nhất với cost. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D43 | Ghi chú | Chỉ sửa có quyền và audit. | Xác nhận |
| SRET-D44 | Lịch sử thanh toán | Chỉ đọc, không sửa trực tiếp chứng từ. | Xác nhận |
| SRET-D45 | Trạng thái thanh toán | Độc lập trạng thái nhận/trả hàng. | Xác nhận |
| SRET-D46 | Hóa đơn nguồn | Bắt buộc cho luồng Theo hóa đơn. | Xác nhận |
| SRET-D47 | Trả nhiều lần | Cho phép trả từng phần theo dòng nguồn, lũy kế. | Xác nhận |
| SRET-D48 | Giới hạn | Không vượt lượng bán hợp lệ trừ lượng đã trả. | Xác nhận |
| SRET-D49 | Đơn vị | Giữ đơn vị và hệ số quy đổi lịch sử. | Xác nhận |
| SRET-D50 | Giá trị trả | Giá bán ròng gốc sau phân bổ giảm giá. | Xác nhận |
| SRET-D51 | Làm tròn | Phân bổ lũy kế; xử lý phần dư ở lần trả cuối. | Xác nhận |
| SRET-D52 | Giá hiện tại | Không dùng để tự tính giá trị trả. | Xác nhận |
| SRET-D53 | Hàng giá 0 | Cho phép nếu hợp lệ, giá trị trả 0. | Xác nhận |
| SRET-D54 | Chờ nhận hàng | Không tăng tồn khi đang lập/yêu cầu trả, chưa nhận. | Xác nhận |
| SRET-D55 | Nhập lại | Chỉ khi thực nhận, đủ điều kiện nhập lại và từng xuất kho. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D56 | Hàng lỗi/hỏng/đã sử dụng | Không tự nhập vào tồn có thể bán; xử lý riêng Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D57 | Giá vốn | Lấy giá vốn lịch sử thực tế khi xuất bán của lượng nhập lại. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D58 | Bình quân | Inventory cập nhật bình quân, không sửa lịch sử cost. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D59 | Giá bán/nhập cuối | Không thay đổi vì khách trả hàng. | Xác nhận |
| SRET-D60 | Cấn trừ | Ưu tiên công nợ còn lại của chính hóa đơn gốc. | Xác nhận |
| SRET-D61 | Hoàn tiền | Phần còn lại sau cấn trừ. | Xác nhận |
| SRET-D62 | Phương thức hoàn | Tiền mặt/chuyển khoản. | Xác nhận |
| SRET-D63 | Giới hạn hoàn | Không vượt nghĩa vụ hoàn hợp lệ và tiền thực nhận còn có thể hoàn. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D64 | Phiếu chi | Chỉ khi hoàn tiền thực tế. | Xác nhận |
| SRET-D65 | Chưa hoàn | Theo dõi riêng nghĩa vụ còn phải trả khách. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D66 | Dashboard | Giảm doanh thu theo khoản hoàn tiền thực tế đủ điều kiện, theo baseline tiền thực thu. | Xác nhận |
| SRET-D67 | Cấn trừ và doanh thu | Không phải thực chi; không giảm doanh thu tiền thực thu trùng lần nữa. | Xác nhận |
| SRET-D68 | Phí/VAT/thu khác | Công thức chi tiết Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D69 | Phí vận chuyển/COD | Không tự hoàn toàn bộ; chờ giao hàng. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D70 | Nhất quán | Chống nhập kho trùng, trả vượt lượng và hoàn tiền trùng. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D71 | + Trả hàng | Chờ ảnh màn tạo phiếu. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D72 | Hủy | Hủy phiếu đã hoàn thành Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D73 | Sao chép | Tạo phiếu mới, kiểm lại lượng còn trả được, không sao chép tài chính. | Xác nhận |
| SRET-D74 | Lưu | Chỉ trường được phép sửa. | Xác nhận |
| SRET-D75 | Xuất file | Excel/CSV, theo lựa chọn hoặc toàn tập lọc. | Xác nhận |
| SRET-D76 | In | Giữ; mẫu chi tiết Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D77 | Phân quyền | Tách xem, tạo, sửa, nhận hàng, hoàn tiền, hủy, xem giá vốn. | Xác nhận; còn phụ thuộc/Pending theo nội dung |

## 11. Phụ thuộc và nghiệm thu
[Dependency Register](../../../07-management/dependency-register.md) · [Review RET-001](../../../07-management/reviews/sales-return-list-review-v1.0.md) · [AC/TC chưa chạy](../../../06-testing/don-hang/tra-hang/sales-return-ac-tc.md)

Không thay mã nguồn, không nghiệm thu production. Các đề xuất kỹ thuật bổ sung được ghi rõ; toàn bộ quyết định Pending là hoãn, không phải xác nhận chức năng đã chạy.

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff có `sales_return.view` chỉ xem phiếu trả từ hóa đơn mình có quyền xem; nhận hàng khách trả tại quầy hoặc từ đơn đã giao cần `sales_return.create`. Giữ điều kiện đối soát COD của đơn giao. Ghi nhận trả cập nhật tồn và nghĩa vụ hoàn như Admin, gửi lặp không ghi lần hai. Chưa hoàn hết hiện “Chờ Admin hoàn tiền”, Admin lọc được; hoàn tiền và xuất phiếu trả chỉ Admin. Staff có `invoice.print` in được phiếu đúng phạm vi. Không thêm trả nhanh không hóa đơn.
