# SCR-IC-002 — Lập phiếu kiểm kho

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Phiên bản: Functional Baseline v1.0 (23/25 quyết định đã xác nhận; 05 và 19 chuyển tiếp; không production-ready). Nguồn: 20 câu trả lời của người dùng ngày 01/12/2026; [phân tích ảnh](../../../01-reference-analysis/hang-hoa/kiem-kho/lap-phieu.md). Mở từ **+ Kiểm kho** tại [SCR-IC-001](SCR-IC-001-stocktake-list.md).

## Phạm vi và bố cục

Route đề xuất `/inventory/stocktakes/new`; mở từ + Kiểm kho, chỉnh sửa phiếu DRAFT hoặc sao chép từ danh sách. Một kho, một cửa hàng. Desktop, Tablet, Mobile; chi tiết responsive chờ Figma. Form tạo hàng dùng nghiệp vụ Product, không định nghĩa lại. Quay lại danh sách giữ tìm kiếm, bộ lọc và trang hợp lệ.

## Mục đích và bố cục

Lập phiếu gồm tìm/chọn SKU, bảng kiểm với tab Tất cả/Khớp/Lệch/Chưa kiểm, panel thông tin phiếu, ghi chú, Kiểm gần đây, Lưu tạm và Hoàn thành. Bảng có mã, tên, ĐVT, tồn đối chiếu, thực tế, SL lệch và giá trị lệch. Nút ở ranh giới thu gọn/mở rộng panel. Bốn icon thanh công cụ và icon cuối dòng **chờ ảnh/mô tả**; không gán chức năng.

## Tương tác đã xác nhận

| ID | Hạng mục | Yêu cầu | Trạng thái |
|---|---|---|---|
| IC-DEC-01 | SKU mới | Thực tế trống, thuộc Chưa kiểm | Xác nhận 01/12/2026 |
| IC-DEC-02 | SKU trùng | Đưa tiêu điểm đến dòng đã có; không thêm dòng | Xác nhận 01/12/2026 |
| IC-DEC-03 | Chọn nhóm | Lọc kết quả tìm hàng theo nhóm | Xác nhận 01/12/2026 |
| IC-DEC-04 | Giá gợi ý | Giá bán hiện tại, không dùng để tính giá trị lệch | Xác nhận 01/12/2026 |
| IC-DEC-06 | Tạo hàng | Sau khi lưu thành công, tự thêm SKU với Thực tế trống | Xác nhận 01/12/2026 |
| IC-DEC-07 | Lưu tạm rỗng | Không cho lưu khi không có SKU | Xác nhận 01/12/2026 |
| IC-DEC-08 | Lưu tạm chưa kiểm | Cho lưu khi còn dòng Chưa kiểm | Xác nhận 01/12/2026 |
| IC-DEC-09 | Hoàn thành chưa kiểm | Chặn; yêu cầu kiểm hết | Xác nhận 01/12/2026 |
| IC-DEC-10 | Số đếm | Cho 0; cấm âm; độ chính xác theo ĐVT | Xác nhận 01/12/2026 |
| IC-DEC-11 | Tồn thay đổi | Cảnh báo SKU và yêu cầu xác nhận kiểm đếm lại | Xác nhận 01/12/2026 |
| IC-DEC-12 | Hoàn thành | Hiện hộp xác nhận trước khi cân bằng | Xác nhận 01/12/2026 |
| IC-DEC-13 | Mã phiếu | Sinh khi lưu, không sửa | Xác nhận 01/12/2026 |
| IC-DEC-14 | Ngày giờ/người tạo | Lấy giờ hệ thống và tài khoản đăng nhập, không sửa | Xác nhận 01/12/2026 |
| IC-DEC-15 | Excel | Giữ nhập XLSX; contract theo IC-DEC-23, mẫu gốc chờ kiểm chứng | Xác nhận 01/12/2026 |
| IC-DEC-16 | Rời trang | Cảnh báo thay đổi chưa lưu | Xác nhận 01/12/2026 |
| IC-DEC-17 | SKU ngừng kinh doanh | Cho kiểm SKU ngừng kinh doanh còn tồn khi sao chép, có cảnh báo | Xác nhận 01/12/2026 |
| IC-DEC-18 | Kiểm gần đây | Lịch sử SKU vừa kiểm đếm trong phiếu | Xác nhận 01/12/2026 |
| IC-DEC-20 | Panel | Nút ranh giới thu gọn/mở rộng thông tin phiếu | Xác nhận 01/12/2026 |

**IC-DEC-05:** Trường Khách đặt trong gợi ý tìm kiếm chờ đặc tả Đơn hàng; chưa xác nhận nguồn, cách tính hay hành vi hiển thị. **IC-DEC-19:** Các icon chờ ảnh/mô tả.

## Quyết định vòng 2 (đã xác nhận)

| ID | Câu | Nội dung |
|---|---|---|
| IC-DEC-21 | 21 | Tổng chênh lệch ròng = tăng − giảm |
| IC-DEC-22 | 22 | Tổng giá trị lệch có dấu, dùng giá vốn Inventory, snapshot khi cân bằng |
| IC-DEC-23 | 23 | Contract nhập XLSX theo mục dưới |
| IC-DEC-24 | 24 | Cấm hủy BALANCED trong baseline; lập phiếu mới nếu sai |
| IC-DEC-25 | 25 | Hai màn hình Functional Baseline v1.0, chưa production-ready |

## Bố cục và dữ liệu tìm kiếm

| Khu vực | Đặc tả |
|---|---|
| Thanh trên | Quay lại, tìm mã/tên, F3 quan sát từ ảnh (hành vi phím tắt cần kiểm), lọc nhóm, dấu cộng tạo hàng |
| Gợi ý | Ảnh, tên/biến thể/quy cách, mã SKU, giá bán hiện tại, tồn hệ thống (có thể âm), Khách đặt pending |
| Bảng | STT, mã, tên, ĐVT, tồn đối chiếu, thực tế, SL lệch, giá trị lệch; nút xóa dòng quan sát được, chi tiết xác nhận chưa có; icon cuối dòng pending |
| Tab | Tất cả, Khớp, Lệch, Chưa kiểm, số dòng; chỉ lọc hiển thị, không thay đổi tổng phiếu |
| Rỗng | Tải Excel mẫu, chọn file dữ liệu |
| Panel | Người tạo, ngày giờ, mã tự động, trạng thái, tổng thực tế, ghi chú, Kiểm gần đây, nút thu gọn/mở rộng |
| Footer | Lưu tạm, Hoàn thành |

Tạo hàng hóa và kiểm đếm là hai nghiệp vụ riêng; nếu tạo hàng có tồn ban đầu >0 thì Product/Inventory sinh chứng từ theo BR-IC-064; tự thêm SKU vào phiếu với thực tế trống, không ghi số tồn thành số đếm. Nếu thoát phiếu sau khi tạo hàng thành công, không tự xóa hàng hóa đã được lưu. Phạm vi form tạo hàng xem tài liệu tham chiếu và module Hàng hóa sau này.

## Trạng thái và dữ liệu

- Khi thêm SKU, lưu một dòng duy nhất, thực tế `null` (Chưa kiểm). `0` là số đếm hợp lệ và khác `null`. Chọn lại SKU đã có thì chuyển tiêu điểm tới dòng đó.
- Tồn đối chiếu và phiên bản tồn phải được ghi theo SKU khi chọn/kiểm; SL lệch chỉ tính cho dòng đã kiểm: `Thực tế − Tồn đối chiếu`. Bằng 0 là Khớp, khác 0 là Lệch. Tồn âm giữ dấu. Tổng thực tế không cộng các dòng `null` như 0; cách biểu diễn tổng chưa kiểm phải rõ trên UI.
- Giá trong gợi ý là giá bán hiện tại. Giá trị lệch từng dòng = SL lệch có dấu × giá vốn hợp lệ do Inventory cung cấp; tổng giá trị lệch = tổng giá trị lệch có dấu. Tổng chênh lệch = SL lệch tăng − SL lệch giảm. Phiếu tạm tạm tính nếu có; chốt snapshot khi cân bằng. Thiếu giá vốn hiển thị `—`, không gán 0 hay giá bán. Xem BR-IC-066–068.
- Phiếu tạm có thể còn dòng chưa kiểm; không thể lưu phiếu rỗng. Mã phiếu sinh tại lần lưu đầu. Ngày giờ/người tạo do hệ thống ghi. Giữ bản nháp đang nhập khi mở form tạo hàng; chỉ thêm SKU nếu tạo thành công.
- Nhập XLSX theo contract đã chốt tại BR-IC-069–073; mẫu gốc, giới hạn tệp, tên sheet và định dạng chi tiết vẫn chờ đối chiếu.
- Kiểm gần đây hiển thị những SKU vừa được kiểm đếm trong phiếu; thứ tự, số dòng và thời gian lưu lịch sử **chưa xác nhận**.

## Lưu tạm và hoàn thành

1. Lưu tạm: cần ít nhất một SKU; cho phép thực tế trống; lưu trạng thái Phiếu tạm, dữ liệu dòng và phiên bản tồn. Thao tác lặp không tạo phiếu khác (đề xuất kỹ thuật, chưa xác nhận).
2. Hoàn thành: mọi SKU phải có số thực tế hợp lệ theo ĐVT. Hiện hộp xác nhận trước khi cân bằng. Kiểm tra quyền ở máy chủ; quyền chi tiết chờ RBAC.
3. Nếu tồn thay đổi kể từ lần đếm, chỉ rõ SKU, tồn cũ/mới và yêu cầu người dùng **kiểm đếm lại, xác nhận trên phiên bản tồn mới**. Xóa xác nhận cũ khi phiên bản tồn đổi. Không tự thay số đếm hoặc tự cân bằng. Đây là cách triển khai an toàn cho IC-DEC-11; câu chữ UI chưa được người dùng xác nhận.
4. Trong một giao dịch nguyên tử, khóa/kiểm tra phiên bản tồn của **mọi SKU**, kiểm tra lại điều kiện hoàn thành và quyền, ghi phiếu đã cân bằng cùng các biến động tồn; commit cùng lúc. Nếu bất kỳ phiên bản nào lệch, rollback toàn bộ, báo xung đột và quay về bước 3. Chống yêu cầu lặp để không điều chỉnh hai lần. Dữ liệu hiển thị tại SCR-IC-001 và Dashboard cập nhật sau commit; không hiển thị cân bằng khi giao dịch thất bại.
5. Rời màn khi có thay đổi chưa lưu: hộp xác nhận rời trang; nếu ở lại, giữ dữ liệu. Không cho phép hủy phiếu đã cân bằng ở baseline hiện tại; nếu kiểm sai, lập phiếu mới để điều chỉnh.

## Ngoại lệ và phụ thuộc

SKU ngừng kinh doanh còn tồn được sao chép vào phiếu và có cảnh báo. Tạo hàng thất bại không thêm dòng. Không có kết quả tìm kiếm cần trạng thái rỗng rõ ràng. Lỗi lưu hoặc cân bằng giữ dữ liệu nhập và cho thử lại sau khi xử lý nguyên nhân. Giá vốn khi tồn âm, khả năng hủy BALANCED trong tương lai (ngoài phạm vi hiện tại), Khách đặt, icon, mẫu Excel thực tế, quyền RBAC và nội dung xuất/in còn ở [Dependency Register](../../../07-management/dependency-register.md).

## Liên kết kiểm chứng

[Feature](../../../03-feature-specs/hang-hoa/kiem-kho/FT-IC-019-create-stocktake.md) · [Rules](../../../04-business-rules/stocktake-rules.md) · [Flow](../../../05-user-flows/hang-hoa/kiem-kho/stocktake-flow.md) · [AC](../../../06-testing/hang-hoa/kiem-kho/create-acceptance-criteria.md) · [TC](../../../06-testing/hang-hoa/kiem-kho/create-test-cases.md).


## Hợp đồng nhập XLSX (IC-DEC-23)

| Trường | Yêu cầu |
|---|---|
| Mã SKU | Bắt buộc có cột và giá trị nhận diện SKU tồn tại; mã trùng trong file báo lỗi |
| Số lượng thực tế | Bắt buộc có cột, ô có thể trống (null); 0 hợp lệ, âm hoặc sai độ chính xác ĐVT không hợp lệ |

1. Chỉ hỗ trợ XLSX cho nhập; CSV chỉ thuộc xuất file. Đọc dữ liệu và validate tất cả dòng trước khi sửa bảng. Nếu lỗi, thông báo dòng/cột/lý do, giữ nguyên phiếu.
2. SKU đã có trong bảng: hiện yêu cầu xác nhận ghi đè. Nếu người dùng không đồng ý, không ghi đè; phương án bỏ toàn bộ lần nhập là mặc định an toàn đề xuất, chưa chốt chi tiết UI.
3. Khi hợp lệ và đã xác nhận ghi đè nếu cần, thêm/cập nhật số đếm trong bảng, không cập nhật tồn hệ thống, không tự lưu/cân bằng. Tồn đối chiếu và phiên bản phải tuân thủ BR-IC-075–076; không bỏ qua xung đột khi nhập.
4. Mẫu cột nghiệp vụ đã chốt, mẫu XLSX gốc chưa được kiểm chứng. Tên sheet, mapping tên cột thực tế, giới hạn kích thước/dòng, xử lý dòng trắng và công thức trong ô vẫn là chi tiết triển khai cần kiểm tra. Không chạy macro hay công thức không tin cậy (đề xuất kỹ thuật an toàn).

## Screen states và lỗi

| Trạng thái | Phản hồi cơ sở |
|---|---|
| Loading / lỗi tìm hàng | Chỉ báo tải riêng, thử lại, không mất bảng đã nhập |
| Empty / không tìm thấy | Hiện hướng dẫn thêm hàng hoặc nhập XLSX / thông báo không có kết quả |
| Import validating / invalid | Giữ nguyên dữ liệu cho tới khi toàn bộ hợp lệ; chỉ rõ lỗi |
| Import overwrite | Xác nhận trước khi thay số đếm |
| Draft saving / lỗi | Chống thao tác lặp, giữ nội dung nhập nếu lỗi |
| Confirm balance / conflict | Hộp xác nhận; nếu tồn thay đổi, yêu cầu kiểm lại; không tự cập nhật số đếm |
| Balanced / failure | Chỉ thông báo thành công sau commit; nếu thất bại không ghi dở dang |
| Unauthorized | Từ chối truy cập/thao tác ở máy chủ; mã quyền chờ RBAC |
| Unsaved | Cảnh báo rời trang; ở lại giữ dữ liệu |

Các trạng thái, chi tiết text UI và thiết kế là baseline đề xuất nơi chưa có ảnh; không thay thế các quyết định đã xác nhận.

## Điều kiện phát hành

Không triển khai production toàn module khi chưa hoàn thiện định giá tồn âm, RBAC, các phụ thuộc tính toàn vẹn Inventory, mẫu XLSX thực tế và những chức năng icon/Khách đặt chưa xác định. Có thể chuẩn bị UI và luồng đã chốt trong phạm vi phát hành được giới hạn, không bật hành vi pending. Không tự sử dụng giá 0 để vượt điều kiện định giá.
