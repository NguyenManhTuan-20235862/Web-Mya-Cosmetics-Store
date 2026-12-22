# Thiết lập Hàng hóa · SCR-SETTINGS-GOODS-001

[Đặc tả](../../docs-spec/02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) · [105 tiêu chí và 10 ca bổ sung](../../docs-spec/06-testing/settings-goods-acceptance-test-cases.md) · [Phạm vi lô và hạn sử dụng](../adr/0003-no-lot-expiry-tracking.md)

Ngày 17/12/2026 · [Chặng 35](../archive/stages-35-63/stage-35-verification.md) đã kiểm khung SGO001–010 trên giao diện với dữ liệu thử. Chủ shop đã nghiệm thu SGO001–010. Chặng 36 đã kiểm cục bộ SGO011–035 (25/25). [Chặng 37](../archive/stages-35-63/stage-37-verification.md) đã kiểm cục bộ SGO036–066 (31/31). [Chặng 38](../archive/stages-35-63/stage-38-verification.md) đã kiểm cục bộ 20/21 mục; SGO082 được bổ sung và kiểm cục bộ trong [Chặng 63](../archive/stages-35-63/stage-63-verification.md). [Chặng 39](../archive/stages-35-63/stage-39-verification.md) đã kiểm SGO088–105 (18/18) và 9/10 ca liên phân hệ. Chưa phải nghiệm thu chủ shop hoặc phát hành. SGO001 tương ứng AC-SGO-001 và TC-SGO-001. Các mục còn lại ghi chặng đối chiếu, kể cả chức năng đã có ở màn con.

## A. Giao diện và điều hướng chung

- [x] **SGO001** · Chặn Staff qua URL và menu · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Chỉ chủ shop (Admin) được truy cập Thiết lập Hàng hóa.
- [x] **SGO002** · Bánh răng từ Hàng hóa, Kiểm kho và Thiết lập giá · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Nút bánh răng tại các trang nghiệp vụ Hàng hóa điều hướng đến thiết lập tương ứng.
- [x] **SGO003** · Ba vùng ở 1440 px, kiểm tràn ngang ở 390 px · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Giữ bố cục sidebar bên trái, nội dung ở giữa và mục lục điều hướng bên phải.
- [x] **SGO004** · Kiểm cuộn đến Giá vốn và về đầu trang · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Mục lục bên phải tự cập nhật theo vị trí cuộn trang.
- [x] **SGO005** · Tìm ĐƠN VỊ và don vi · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Thanh tìm kiếm hỗ trợ tiếng Việt có dấu và không dấu.
- [x] **SGO006** · Kiểm Enter mở Đơn vị tính, tìm Thuộc tính trên điện thoại. Kiểm Enter đưa tiêu điểm đến Thương hiệu trên cùng trang · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Kết quả tìm kiếm cho phép điều hướng trực tiếp đến chức năng thiết lập tương ứng.
- [x] **SGO007** · Dùng số mục của năm danh mục, kiểm riêng lỗi và thử lại Vị trí · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Hiển thị số lượng đơn vị tính, thuộc tính, nhóm hàng, thương hiệu và vị trí hiện có.
- [x] **SGO008** · Đơn vị và thuộc tính có liên kết tới trang tạo. Nhóm hàng, thương hiệu và vị trí có nút tạo nhanh. Đã kiểm tạo thương hiệu đầu tiên và cập nhật số lượng · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Khi chưa có dữ liệu, hiển thị trạng thái trống và nút tạo mới tương ứng.
- [x] **SGO009** · Quay lại từ Đơn vị tính và Thuộc tính · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Giữ nút quay lại từ các trang danh mục con về Thiết lập Hàng hóa.
- [x] **SGO010** · Kiểm nội dung quảng cáo và dùng thử · [Ca kiểm](../../tests/ui/goods-settings.spec.ts) · Bỏ quảng cáo, hotline KiotViet, thông báo dùng thử và liên kết hướng dẫn của KiotViet.

## B. Mã vạch và thông tin hàng hóa

- [x] **SGO011** · Đã kiểm chặng 36 · Mã vạch hàng hóa luôn được hỗ trợ, không có công tắc tắt toàn hệ thống.
- [x] **SGO012** · Đã kiểm chặng 36 · Không bắt buộc mọi SKU phải có mã vạch.
- [x] **SGO013** · Đã kiểm chặng 36 · Giữ quy tắc kiểm tra trùng mã vạch đã chốt trong module Hàng hóa.
- [x] **SGO014** · Đã kiểm chặng 36 · Bỏ chức năng tự động gợi ý tên, mã, mô tả và hình ảnh từ cơ sở dữ liệu KiotViet.
- [x] **SGO015** · Đã kiểm chặng 36 · Không xây dựng thêm hệ thống AI gợi ý thông tin hàng hóa trong phạm vi hiện tại.

Bằng chứng SGO011–015: [Kiểm thử Chặng 36](../archive/stages-35-63/stage-36-verification.md). Đã kiểm cục bộ; không phải nghiệm thu toàn chặng.

## C. Đơn vị tính

- [x] **SGO016** · Đã kiểm chặng 36 · Giữ trang quản lý danh mục đơn vị tính.
- [x] **SGO017** · Đã kiểm chặng 36 · Đơn vị tính luôn được hỗ trợ, không cho tắt toàn hệ thống.
- [x] **SGO018** · Đã kiểm chặng 36 · Bổ sung nút + Tạo đơn vị tính ngay tại trang này.
- [x] **SGO019** · Đã kiểm chặng 36 · Form tạo gồm tên đơn vị tính, Bỏ qua và Lưu.
- [x] **SGO020** · Đã kiểm chặng 36 · Tên đơn vị tính bắt buộc, không trùng sau khi chuẩn hóa khoảng trắng và chữ hoa/thường.
- [x] **SGO021** · Đã kiểm chặng 36 · Danh sách hiển thị tên đơn vị tính, số hàng hóa đang sử dụng và thao tác.
- [x] **SGO022** · Đã kiểm chặng 36 · Cho phép chỉnh sửa tên đơn vị tính, giữ nguyên ID liên kết.
- [x] **SGO023** · Đã kiểm chặng 36 · Chỉ cho xóa đơn vị tính chưa được tham chiếu bởi hàng hóa hoặc giao dịch.
- [x] **SGO024** · Đã kiểm chặng 36 · Hệ số quy đổi được thiết lập tại từng hàng hóa, không đặt chung cho toàn bộ đơn vị tính.
- [x] **SGO025** · Đã kiểm chặng 36 · Không thay đổi hệ số quy đổi, số lượng tồn kho hoặc dữ liệu chứng từ khi đổi tên đơn vị tính.

Bằng chứng SGO016–025: [Kiểm thử Đơn vị tính](../archive/stages-35-63/stage-36-verification.md#đơn-vị-tính--sgo016025). Đã kiểm cục bộ, chưa phải nghiệm thu toàn chặng.

## D. Thuộc tính

- [x] **SGO026** · Đã kiểm chặng 36 · Giữ trang quản lý thuộc tính.
- [x] **SGO027** · Đã kiểm chặng 36 · Thuộc tính luôn được hỗ trợ nhưng không bắt buộc sử dụng cho mọi sản phẩm.
- [x] **SGO028** · Đã kiểm chặng 36 · Giữ nút Tạo thuộc tính.
- [x] **SGO029** · Đã kiểm chặng 36 · Form tạo thuộc tính chỉ yêu cầu tên thuộc tính như ảnh 4.
- [x] **SGO030** · Đã kiểm chặng 36 · Không cho tạo thuộc tính trùng tên.
- [x] **SGO031** · Đã kiểm chặng 36 · Cho phép tìm kiếm và chỉnh sửa tên thuộc tính.
- [x] **SGO032** · Đã kiểm chặng 36 · Nhập giá trị khi tạo biến thể hoặc thêm SKU cùng loại. Form Sửa hàng hóa và API PATCH đã cho sửa giá trị trên SKU hiện có, chặn tổ hợp trùng và giữ nguyên SKU, tồn, giá, mã vạch và chứng từ cũ.
- [x] **SGO033** · Đã kiểm chặng 36 · Đổi tên thuộc tính không làm thay đổi SKU, mã vạch, giá bán hoặc tồn kho.
- [x] **SGO034** · Đã kiểm chặng 36 · Chỉ cho xóa thuộc tính chưa được sử dụng hoặc tham chiếu trong giao dịch.
- [x] **SGO035** · Đã kiểm chặng 36 · Không tự động tạo, gộp hoặc xóa biến thể SKU khi chỉnh sửa danh mục thuộc tính.

Bằng chứng Thuộc tính: [Kiểm thử Chặng 36](../archive/stages-35-63/stage-36-verification.md). Đạt 10/10; SGO032 đã bổ sung và kiểm luồng sửa giá trị trên SKU hiện có.

## E. Nhóm hàng

- [x] **SGO036** · Đã kiểm chặng 37 · Giữ mô hình nhóm hàng dạng cây cha – con.
- [x] **SGO037** · Đã kiểm chặng 37 · Cho phép mở rộng và thu gọn nhóm cha.
- [x] **SGO038** · Đã kiểm chặng 37 · Danh sách gồm Tên nhóm hàng, SL hàng hóa và Thao tác.
- [x] **SGO039** · Đã kiểm chặng 37 · SL hàng hóa tính theo hàng hóa được gán trực tiếp vào nhóm, không cộng nhóm con. Dùng thống nhất quy ước đếm của module Hàng hóa.
- [x] **SGO040** · Đã kiểm chặng 37 · Form tạo nhóm hàng gồm Tên nhóm hàng và Nhóm cha.
- [x] **SGO041** · Đã kiểm chặng 37 · Không chọn nhóm cha thì tạo nhóm cấp cao nhất.
- [x] **SGO042** · Đã kiểm chặng 37 · Tên nhóm hàng bắt buộc và không trùng trong cùng một cấp, cùng nhóm cha.
- [x] **SGO043** · Đã kiểm chặng 37 · Cho phép chỉnh sửa tên và thay đổi nhóm cha.
- [x] **SGO044** · Đã kiểm chặng 37 · Không cho chọn chính nó hoặc nhóm con của nó làm nhóm cha, tránh vòng lặp.
- [x] **SGO045** · Đã kiểm chặng 37 · Giữ popup Đổi thứ tự hiển thị nhóm hàng.
- [x] **SGO046** · Đã kiểm chặng 37 · Cho phép kéo thả để thay đổi thứ tự các nhóm cùng cấp.
- [x] **SGO047** · Đã kiểm chặng 37 · Kéo thả chỉ thay đổi thứ tự, không tự động thay đổi nhóm cha.
- [x] **SGO048** · Đã kiểm chặng 37 · Thứ tự hiển thị được áp dụng thống nhất tại các bộ lọc nhóm hàng trên toàn hệ thống.
- [x] **SGO049** · Đã kiểm chặng 37 · Không cho xóa nhóm đang chứa hàng hóa hoặc có nhóm con.
- [x] **SGO050** · Đã kiểm chặng 37 · Xóa nhóm không được dẫn đến xóa hàng hóa, SKU, tồn kho hoặc chứng từ liên quan.

## F. Thương hiệu

- [x] **SGO051** · Đã kiểm chặng 37 · Giữ trang quản lý thương hiệu.
- [x] **SGO052** · Đã kiểm chặng 37 · Form tạo thương hiệu gồm tên thương hiệu, Bỏ qua và Lưu.
- [x] **SGO053** · Đã kiểm chặng 37 · Tên thương hiệu bắt buộc và không được trùng.
- [x] **SGO054** · Đã kiểm chặng 37 · Danh sách gồm tên thương hiệu, số hàng hóa sử dụng và thao tác.
- [x] **SGO055** · Đã kiểm chặng 37 · Cho phép tìm kiếm, tạo mới và chỉnh sửa thương hiệu.
- [x] **SGO056** · Đã kiểm chặng 37 · Mỗi hàng hóa được gán tối đa một thương hiệu theo baseline đã chốt.
- [x] **SGO057** · Đã kiểm chặng 37 · Không cho xóa thương hiệu đang được sử dụng.
- [x] **SGO058** · Đã kiểm chặng 37 · Đổi tên thương hiệu cập nhật thông tin danh mục hiện tại, không thay đổi giá trị giao dịch lịch sử.

## G. Vị trí

- [x] **SGO059** · Đã kiểm chặng 37 · Giữ chức năng quản lý vị trí lưu trữ.
- [x] **SGO060** · Đã kiểm chặng 37 · Form tạo vị trí gồm tên vị trí, Bỏ qua và Lưu.
- [x] **SGO061** · Đã kiểm chặng 37 · Tên vị trí bắt buộc và không được trùng.
- [x] **SGO062** · Đã kiểm chặng 37 · Danh sách gồm tên vị trí, số hàng hóa sử dụng và thao tác.
- [x] **SGO063** · Đã kiểm chặng 37 · Cho phép tìm kiếm và chỉnh sửa vị trí.
- [x] **SGO064** · Đã kiểm chặng 37 · Một SKU có thể được gán nhiều vị trí trong cùng một kho.
- [x] **SGO065** · Đã kiểm chặng 37 · Vị trí chỉ hỗ trợ tìm kiếm, sắp xếp và kiểm kê, không tạo tồn kho độc lập theo từng kệ.
- [x] **SGO066** · Đã kiểm chặng 37 · Không cho xóa vị trí đang được hàng hóa sử dụng.

## H. Giá vốn và tồn kho

- [x] **SGO067** · Đã kiểm chặng 38 · Chỉ sử dụng phương pháp giá vốn bình quân gia quyền di động đã chốt.
- [x] **SGO068** · Đã kiểm chặng 38 · Bỏ lựa chọn Giá vốn cố định.
- [x] **SGO069** · Đã kiểm chặng 38 · Hiển thị phương pháp tính giá vốn dưới dạng thông tin chỉ đọc, kể cả đối với Admin.
- [x] **SGO070** · Đã kiểm chặng 38 · Việc tính lại giá vốn tuân theo nghiệp vụ kho đã đặc tả, không xử lý riêng tại trang Thiết lập.
- [x] **SGO071** · Đã kiểm chặng 38 · Không cho sửa trực tiếp giá vốn lịch sử từ trang Thiết lập.
- [x] **SGO072** · Đã kiểm chặng 38 · Không cho bán hàng hoặc xuất hàng vượt số lượng tồn kho khả dụng.
- [x] **SGO073** · Đã kiểm chặng 38 · Backend phải kiểm tra lại tồn kho trước khi xác nhận giao dịch, không chỉ kiểm tra trên giao diện.
- [x] **SGO074** · Đã kiểm chặng 38 · Phiếu đặt hàng không làm thay đổi tồn kho và không giữ hàng.
- [x] **SGO075** · Đã kiểm chặng 38 · Quản lý theo lô và hạn sử dụng để Pending, chưa cho bật khi nghiệp vụ liên quan chưa được đặc tả đầy đủ.

## I. Loại bỏ chức năng không cần thiết

- [x] **SGO076** · Đã kiểm chặng 38 · Bỏ bảo hành hàng hóa.
- [x] **SGO077** · Đã kiểm chặng 38 · Bỏ bảo trì hàng hóa.
- [x] **SGO078** · Đã kiểm chặng 38 · Bỏ yêu cầu sửa chữa.
- [x] **SGO079** · Đã kiểm chặng 38 · Bỏ sản xuất hàng hóa.
- [x] **SGO080** · Đã kiểm chặng 38 · Bỏ quản lý nguyên liệu và định mức sản xuất.
- [x] **SGO081** · Đã kiểm chặng 38 · Bỏ phân quyền nhân viên theo từng nhóm hàng.
- [x] **SGO082** · Đã kiểm cục bộ · Admin quản lý quyền theo module và thao tác trên màn thật. Chromium và API xác nhận Staff được cấp rồi bị thu hồi quyền Hàng hóa trong cùng phiên; Thiết lập vẫn chỉ dành cho chủ shop. Chủ shop đã nghiệm thu luồng này trong FE-27 tại [chặng 141](../archive/stages-123-143/stage-141-schedule-checklist.md).

## J. Thiết lập khác

- [x] **SGO083** · Đã kiểm chặng 38 · Giữ mục Cho phép thay đổi thời gian giao dịch dưới dạng liên kết đến Thiết lập Đơn hàng.
- [x] **SGO084** · Đã kiểm chặng 38 · Chỉ có một nơi định nghĩa chính sách thay đổi thời gian giao dịch, tránh cấu hình mâu thuẫn.
- [x] **SGO085** · Đã kiểm chặng 38 · Hiển thị chính sách không cho xuất vượt tồn kho dưới dạng chỉ đọc.
- [x] **SGO086** · Đã kiểm chặng 38 · Không tạo thêm cấu hình quản lý đa chi nhánh hoặc đa kho.
- [x] **SGO087** · Đã kiểm chặng 38 · Không hiển thị các thiết lập chưa được hỗ trợ dưới dạng công tắc có thể bật.

## K. Đồng bộ dữ liệu, bảo mật và xử lý lỗi

- [x] **SGO088** · Đã kiểm chặng 39 · Các danh mục thiết lập là nguồn dữ liệu dùng chung duy nhất.
- [x] **SGO089** · Đã kiểm chặng 39 · Không tạo bảng danh mục riêng cho từng module nghiệp vụ.
- [x] **SGO090** · Đã kiểm chặng 39 · Sau khi tạo danh mục thành công, các dropdown liên quan phải nhận được dữ liệu mới.
- [x] **SGO091** · Đã kiểm chặng 39 · Tái sử dụng chức năng tạo nhanh danh mục tại form Hàng hóa theo quyền đã chốt, không cấp thêm quyền cho nhân viên.
- [x] **SGO092** · Đã kiểm chặng 39 · Khi chỉnh sửa danh mục, giữ nguyên ID nội bộ.
- [x] **SGO093** · Đã kiểm chặng 39 · Kiểm tra dữ liệu trùng lặp tại cả frontend và backend.
- [x] **SGO094** · Đã kiểm chặng 39 · Tự động loại bỏ khoảng trắng thừa khi nhập tên danh mục.
- [x] **SGO095** · Đã kiểm chặng 39 · Đề xuất giới hạn tên danh mục tối đa 100 ký tự.
- [x] **SGO096** · Đã kiểm chặng 39 · Nút Lưu chỉ hoạt động khi dữ liệu hợp lệ.
- [x] **SGO097** · Đã kiểm chặng 39 · Nút Bỏ qua không làm thay đổi dữ liệu.
- [x] **SGO098** · Đã kiểm chặng 39 · Cảnh báo khi đóng form có nội dung đã thay đổi nhưng chưa lưu.
- [x] **SGO099** · Đã kiểm chặng 39 · Chống tạo trùng bản ghi khi nhấn nút Lưu nhiều lần.
- [x] **SGO100** · Đã kiểm chặng 39 · Hiển thị popup xác nhận trước khi xóa danh mục.
- [x] **SGO101** · Đã kiểm chặng 39 · Kiểm tra liên kết dữ liệu tại backend trước khi thực hiện xóa.
- [x] **SGO102** · Đã kiểm chặng 39 · Ghi lịch sử tạo, sửa, xóa và thay đổi thứ tự danh mục.
- [x] **SGO103** · Đã kiểm chặng 39 · Lịch sử thao tác lưu người thực hiện, thời gian, dữ liệu trước và sau thay đổi.
- [x] **SGO104** · Đã kiểm chặng 39 · Xử lý đầy đủ trạng thái Loading, Empty, Error và Success.
- [x] **SGO105** · Đã kiểm chặng 39 · Mọi thay đổi danh mục không được trực tiếp phát sinh giao dịch kho, công nợ hoặc sổ quỹ.

## Chặng 148 · FE-04 — Hồi quy thiết lập Hàng hóa (23/12/2026)

| Mã | Tiêu chí đã bật | Kết quả | Bằng chứng |
|---|---|---|---|
| FE-04 | SGO001–105: điều hướng, danh mục, đơn vị, thuộc tính, nhóm, thương hiệu, vị trí, quy tắc kho, bảo mật, audit và quyền Staff, gồm SGO082 | Các bộ test liên quan đã chạy đạt local; không thay trạng thái nghiệm thu | [goods-settings.spec.ts](../../tests/ui/goods-settings.spec.ts), [catalog-management.spec.ts](../../tests/ui/catalog-management.spec.ts), [units.spec.ts](../../tests/ui/units.spec.ts), [attributes.spec.ts](../../tests/ui/attributes.spec.ts), [staff-permission-matrix.spec.ts](../../tests/ui/staff-permission-matrix.spec.ts), [catalog-settings-http.test.ts](../../tests/integration/catalog-settings-http.test.ts), [catalog-master-data.test.ts](../../tests/integration/catalog-master-data.test.ts), [units.test.ts](../../tests/integration/units.test.ts), [attributes.test.ts](../../tests/integration/attributes.test.ts), [staff-permissions-http.test.ts](../../tests/integration/staff-permissions-http.test.ts), [rbac.test.ts](../../tests/integration/rbac.test.ts), [inventory-post.test.ts](../../tests/integration/inventory-post.test.ts), [invoice-pos.test.ts](../../tests/integration/invoice-pos.test.ts), [booking-demand.test.ts](../../tests/integration/booking-demand.test.ts) |
| FE-04 | TC-SGO-X10: quan hệ và thứ tự nhóm trong báo cáo có lọc nhóm | Chưa đạt đầy đủ | Báo cáo có lọc nhóm chưa bật, vẫn mở theo plan |

Kiểm trên PostgreSQL thử và Chromium với API mô phỏng; không chạy từng ca thủ công trên production. Không có thay đổi code do hồi quy đã đạt. Không sửa Schedule và không tuyên bố nghiệm thu chủ shop.

## Kiểm tra liên phân hệ · chặng 39

- [x] **TC-SGO-X01** · Given Staff không có quyền Admin; when truy cập URL và API thiết lập trực tiếp; then bị từ chối, không ghi dữ liệu.
- [x] **TC-SGO-X02** · Given tên đã tồn tại; when gửi đồng thời 2 request tạo tên trùng sau chuẩn hóa; then không có bản ghi trùng; lỗi được hiển thị.
- [x] **TC-SGO-X03** · Given A có con B; when chuyển A xuống B; then từ chối, cây giữ nguyên.
- [x] **TC-SGO-X04** · Given danh mục đang được SKU hoặc chứng từ tham chiếu; when yêu cầu xóa trái quy tắc; then không xóa, không phát sinh ledger.
- [x] **TC-SGO-X05** · Given SKU có nhiều đơn vị bán/vị trí; when đổi tên danh mục; then SKU ID, giá, hệ số và tồn giữ nguyên.
- [x] **TC-SGO-X06** · Given hai phiên mua cùng SKU và tồn không đủ cho cả hai; when đồng thời xác nhận bán; then không tạo tồn âm mới theo SFB-01; phiếu đặt vẫn không giữ/trừ tồn.
- [x] **TC-SGO-X07** · Given form có thay đổi; when Bỏ qua hoặc đóng sau xác nhận; then không lưu; khi Lưu thành công audit có actor, thời gian, trước/sau.
- [x] **TC-SGO-X08** · Given lô/HSD Pending; when mở Thiết lập; then không có công tắc hoạt động hoặc endpoint có thể bật trái phạm vi.
- [x] **TC-SGO-X09** · Given giá vốn/tồn âm lịch sử; when mở Thiết lập; then không chỉnh sửa tự động hoặc chuyển WAC sang giá cố định.
- [ ] **TC-SGO-X10** · Một phần · Đã kiểm thứ tự mới trong bộ lọc Hàng hóa và quan hệ cha–con không đổi. Kiểm kho đã dùng bộ lọc nhóm thật và đã kiểm cha–con trên trình duyệt (Chặng 54–58). Báo cáo vẫn là preview nên chưa đóng X10.
