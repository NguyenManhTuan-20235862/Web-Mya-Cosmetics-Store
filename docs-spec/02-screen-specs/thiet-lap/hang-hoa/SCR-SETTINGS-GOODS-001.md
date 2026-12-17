# SCR-SETTINGS-GOODS-001 — Thiết lập Hàng hóa

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn · 05/12/2026**  
**Trạng thái:** 105/105 quyết định được người dùng xác nhận; 10 hạng mục ảnh Pending, nghiệp vụ lô/HSD Pending (P10). Chưa production-ready. Không có bằng chứng triển khai hay UAT.

Nguồn: 14 ảnh KiotViet người dùng cung cấp, phân tích v0.1 và xác nhận nguyên văn: “Đồng ý cả 105 đề xuất. Các ảnh còn thiếu và chức năng quản lý lô, hạn sử dụng để Pending.” Các nội dung không quan sát được nhưng đã xác nhận là yêu cầu Mya, không phải mô tả đã xác minh của KiotViet. Áp dụng SFB-01–10 theo System Functional Baseline v1.0; phạm vi một cửa hàng, một kho, không xây dựng đa chi nhánh.

## 1. Bố cục và hành vi

- Admin/chủ shop: từ bánh răng Hàng hóa đi tới đúng mục Thiết lập; sidebar điều hướng giữa các trang thiết lập; nội dung giữa, mục lục bên phải bám vị trí cuộn; ô tìm kiếm điều hướng đến mục tương ứng. Quyền được kiểm tra cả phía máy chủ theo SFB và RBAC hiện hành.
- Thông tin hàng hóa: mã vạch luôn bật, không bắt buộc SKU có barcode; năm danh mục dùng chung (đơn vị, thuộc tính, nhóm, thương hiệu, vị trí). Hiện số lượng thực, có trạng thái trống và thao tác tạo. Quay lại giữ ngữ cảnh điều hướng; chi tiết pagination/UX chưa xác minh.
- Danh mục phẳng: tên bắt buộc, tối đa 100 ký tự, bỏ khoảng trắng thừa, chống trùng theo các quy tắc đã chốt; giữ ID khi đổi tên. Đơn vị và thuộc tính luôn hỗ trợ. Nguồn danh mục thống nhất với form hàng hóa, các bộ lọc, báo cáo; không nhân bản kho dữ liệu. Form tạo nhanh ở màn nghiệp vụ dùng quyền hiện hành, không cấp quyền mới.
- Nhóm hàng: cây cha con, mở/đóng, tên + nhóm cha, số hàng hóa gán trực tiếp, đổi thứ tự trong các nhóm anh em. Chống chu trình; không xóa nhóm còn con hoặc hàng hóa. Không tự động tái phân loại hoặc xóa SKU. Kiểm tra liên kết ngay lúc commit. Quy ước đếm chính xác Product/SKU, xử lý lịch sử phân loại khi đổi nhóm và kỹ thuật đồng bộ là dependency nếu chưa có hợp đồng chung; không tự quyết thêm ở đây.
- Đơn vị: danh mục tên, hệ số quy đổi đặt ở từng SKU/đơn vị bán theo module Hàng hóa. Không làm lại hệ số hoặc tồn. Thuộc tính: chỉ tên tại thiết lập, giá trị/tổ hợp tại Hàng hóa, không tự sinh hoặc gộp biến thể. Thương hiệu: tối đa một/hàng hóa. Vị trí: nhiều vị trí/SKU trong một kho, không có tồn theo kệ.
- Giá vốn: bình quân gia quyền di động, chỉ đọc; không cho xuất vượt tồn, kiểm backend lúc xác nhận. Phiếu đặt được phép đặt vượt tồn nhưng không giữ hoặc trừ tồn. Dữ liệu âm lịch sử không tự sửa; gate về giá vốn, phục hồi tồn âm, đồng thời vẫn mở. Không cung cấp công tắc lô/HSD. 
- Khác: liên kết đến Thiết lập Đơn hàng cho chính sách thay đổi thời gian (màn đích chưa đặc tả); không tạo cấu hình thứ hai. Bỏ gợi ý KiotViet, bảo hành/bảo trì/sửa chữa, sản xuất/nguyên liệu, phân quyền theo nhóm, quảng cáo và hotline; không thêm AI. 
- Trạng thái: tải, trống, lỗi, thành công; Lưu khi hợp lệ, chống nhấn lặp; Bỏ qua không ghi; cảnh báo đóng form bẩn; xác nhận xóa; kiểm quan hệ; audit người, thời gian, trước/sau. Không trực tiếp sinh biến động kho, công nợ, sổ quỹ.

## 2. Quan sát ảnh (OBSERVED)

| Ảnh | Quan sát trực tiếp |
|---|---|
| 01 | Tổng quan: thông tin hàng hóa, mã vạch, gợi ý, các danh mục, giá vốn, sidebar và mục lục. |
| 02 | Đơn vị tính: trạng thái trống, công tắc tham chiếu; không thấy form tạo. |
| 03 | Thuộc tính: trạng thái trống, nút tạo và công tắc. |
| 04 | Tạo thuộc tính: tên, Bỏ qua, Lưu. |
| 05 | Nhóm hàng: cây cha con, SL hàng hóa, sửa/xóa, phân trang. |
| 06 | Tạo nhóm hàng: tên, chọn nhóm cha có tìm kiếm. |
| 07 | Đổi thứ tự nhóm: tay nắm kéo, cây và Bỏ qua/Lưu. |
| 08 | Sửa nhóm: tên, nhóm cha, Bỏ qua/Lưu. |
| 09 | Thương hiệu: trạng thái trống, nút tạo. |
| 10 | Tạo thương hiệu: tên, Bỏ qua/Lưu. |
| 11 | Vị trí: trạng thái trống, nút tạo. |
| 12 | Tạo vị trí: tên, Bỏ qua/Lưu. |
| 13 | Giá vốn, lô/HSD, bảo hành, sản xuất và phân quyền nhóm. |
| 14 | Phân quyền nhóm, các liên kết chính sách thời gian và hết tồn. |

## 3. Decision register — 105/105 CONFIRMED

### A. Giao diện và điều hướng chung

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D001 | Chỉ chủ shop (Admin) được truy cập Thiết lập Hàng hóa. | CONFIRMED |
| SGO-D002 | Nút bánh răng tại các trang nghiệp vụ Hàng hóa điều hướng đến thiết lập tương ứng. | CONFIRMED |
| SGO-D003 | Giữ bố cục sidebar bên trái, nội dung ở giữa và mục lục điều hướng bên phải. | CONFIRMED |
| SGO-D004 | Mục lục bên phải tự cập nhật theo vị trí cuộn trang. | CONFIRMED |
| SGO-D005 | Thanh tìm kiếm hỗ trợ tiếng Việt có dấu và không dấu. | CONFIRMED |
| SGO-D006 | Kết quả tìm kiếm cho phép điều hướng trực tiếp đến chức năng thiết lập tương ứng. | CONFIRMED |
| SGO-D007 | Hiển thị số lượng đơn vị tính, thuộc tính, nhóm hàng, thương hiệu và vị trí hiện có. | CONFIRMED |
| SGO-D008 | Khi chưa có dữ liệu, hiển thị trạng thái trống và nút tạo mới tương ứng. | CONFIRMED |
| SGO-D009 | Giữ nút quay lại từ các trang danh mục con về Thiết lập Hàng hóa. | CONFIRMED |
| SGO-D010 | Bỏ quảng cáo, hotline KiotViet, thông báo dùng thử và liên kết hướng dẫn của KiotViet. | CONFIRMED |

### B. Mã vạch và thông tin hàng hóa

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D011 | Mã vạch hàng hóa luôn được hỗ trợ, không có công tắc tắt toàn hệ thống. | CONFIRMED |
| SGO-D012 | Không bắt buộc mọi SKU phải có mã vạch. | CONFIRMED |
| SGO-D013 | Giữ quy tắc kiểm tra trùng mã vạch đã chốt trong module Hàng hóa. | CONFIRMED |
| SGO-D014 | Bỏ chức năng tự động gợi ý tên, mã, mô tả và hình ảnh từ cơ sở dữ liệu KiotViet. | CONFIRMED |
| SGO-D015 | Không xây dựng thêm hệ thống AI gợi ý thông tin hàng hóa trong phạm vi hiện tại. | CONFIRMED |

### C. Đơn vị tính

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D016 | Giữ trang quản lý danh mục đơn vị tính. | CONFIRMED |
| SGO-D017 | Đơn vị tính luôn được hỗ trợ, không cho tắt toàn hệ thống. | CONFIRMED |
| SGO-D018 | Bổ sung nút + Tạo đơn vị tính ngay tại trang này. | CONFIRMED |
| SGO-D019 | Form tạo gồm tên đơn vị tính, Bỏ qua và Lưu. | CONFIRMED |
| SGO-D020 | Tên đơn vị tính bắt buộc, không trùng sau khi chuẩn hóa khoảng trắng và chữ hoa/thường. | CONFIRMED |
| SGO-D021 | Danh sách hiển thị tên đơn vị tính, số hàng hóa đang sử dụng và thao tác. | CONFIRMED |
| SGO-D022 | Cho phép chỉnh sửa tên đơn vị tính, giữ nguyên ID liên kết. | CONFIRMED |
| SGO-D023 | Chỉ cho xóa đơn vị tính chưa được tham chiếu bởi hàng hóa hoặc giao dịch. | CONFIRMED |
| SGO-D024 | Hệ số quy đổi được thiết lập tại từng hàng hóa, không đặt chung cho toàn bộ đơn vị tính. | CONFIRMED |
| SGO-D025 | Không thay đổi hệ số quy đổi, số lượng tồn kho hoặc dữ liệu chứng từ khi đổi tên đơn vị tính. | CONFIRMED |

### D. Thuộc tính

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D026 | Giữ trang quản lý thuộc tính. | CONFIRMED |
| SGO-D027 | Thuộc tính luôn được hỗ trợ nhưng không bắt buộc sử dụng cho mọi sản phẩm. | CONFIRMED |
| SGO-D028 | Giữ nút Tạo thuộc tính. | CONFIRMED |
| SGO-D029 | Form tạo thuộc tính chỉ yêu cầu tên thuộc tính như ảnh 4. | CONFIRMED |
| SGO-D030 | Không cho tạo thuộc tính trùng tên. | CONFIRMED |
| SGO-D031 | Cho phép tìm kiếm và chỉnh sửa tên thuộc tính. | CONFIRMED |
| SGO-D032 | Giá trị thuộc tính được khai báo khi tạo hoặc chỉnh sửa hàng hóa. | CONFIRMED |
| SGO-D033 | Đổi tên thuộc tính không làm thay đổi SKU, mã vạch, giá bán hoặc tồn kho. | CONFIRMED |
| SGO-D034 | Chỉ cho xóa thuộc tính chưa được sử dụng hoặc tham chiếu trong giao dịch. | CONFIRMED |
| SGO-D035 | Không tự động tạo, gộp hoặc xóa biến thể SKU khi chỉnh sửa danh mục thuộc tính. | CONFIRMED |

### E. Nhóm hàng

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D036 | Giữ mô hình nhóm hàng dạng cây cha – con. | CONFIRMED |
| SGO-D037 | Cho phép mở rộng và thu gọn nhóm cha. | CONFIRMED |
| SGO-D038 | Danh sách gồm Tên nhóm hàng, SL hàng hóa và Thao tác. | CONFIRMED |
| SGO-D039 | SL hàng hóa tính theo hàng hóa được gán trực tiếp vào nhóm, không cộng nhóm con. Dùng thống nhất quy ước đếm của module Hàng hóa. | CONFIRMED |
| SGO-D040 | Form tạo nhóm hàng gồm Tên nhóm hàng và Nhóm cha. | CONFIRMED |
| SGO-D041 | Không chọn nhóm cha thì tạo nhóm cấp cao nhất. | CONFIRMED |
| SGO-D042 | Tên nhóm hàng bắt buộc và không trùng trong cùng một cấp, cùng nhóm cha. | CONFIRMED |
| SGO-D043 | Cho phép chỉnh sửa tên và thay đổi nhóm cha. | CONFIRMED |
| SGO-D044 | Không cho chọn chính nó hoặc nhóm con của nó làm nhóm cha, tránh vòng lặp. | CONFIRMED |
| SGO-D045 | Giữ popup Đổi thứ tự hiển thị nhóm hàng. | CONFIRMED |
| SGO-D046 | Cho phép kéo thả để thay đổi thứ tự các nhóm cùng cấp. | CONFIRMED |
| SGO-D047 | Kéo thả chỉ thay đổi thứ tự, không tự động thay đổi nhóm cha. | CONFIRMED |
| SGO-D048 | Thứ tự hiển thị được áp dụng thống nhất tại các bộ lọc nhóm hàng trên toàn hệ thống. | CONFIRMED |
| SGO-D049 | Không cho xóa nhóm đang chứa hàng hóa hoặc có nhóm con. | CONFIRMED |
| SGO-D050 | Xóa nhóm không được dẫn đến xóa hàng hóa, SKU, tồn kho hoặc chứng từ liên quan. | CONFIRMED |

### F. Thương hiệu

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D051 | Giữ trang quản lý thương hiệu. | CONFIRMED |
| SGO-D052 | Form tạo thương hiệu gồm tên thương hiệu, Bỏ qua và Lưu. | CONFIRMED |
| SGO-D053 | Tên thương hiệu bắt buộc và không được trùng. | CONFIRMED |
| SGO-D054 | Danh sách gồm tên thương hiệu, số hàng hóa sử dụng và thao tác. | CONFIRMED |
| SGO-D055 | Cho phép tìm kiếm, tạo mới và chỉnh sửa thương hiệu. | CONFIRMED |
| SGO-D056 | Mỗi hàng hóa được gán tối đa một thương hiệu theo baseline đã chốt. | CONFIRMED |
| SGO-D057 | Không cho xóa thương hiệu đang được sử dụng. | CONFIRMED |
| SGO-D058 | Đổi tên thương hiệu cập nhật thông tin danh mục hiện tại, không thay đổi giá trị giao dịch lịch sử. | CONFIRMED |

### G. Vị trí

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D059 | Giữ chức năng quản lý vị trí lưu trữ. | CONFIRMED |
| SGO-D060 | Form tạo vị trí gồm tên vị trí, Bỏ qua và Lưu. | CONFIRMED |
| SGO-D061 | Tên vị trí bắt buộc và không được trùng. | CONFIRMED |
| SGO-D062 | Danh sách gồm tên vị trí, số hàng hóa sử dụng và thao tác. | CONFIRMED |
| SGO-D063 | Cho phép tìm kiếm và chỉnh sửa vị trí. | CONFIRMED |
| SGO-D064 | Một SKU có thể được gán nhiều vị trí trong cùng một kho. | CONFIRMED |
| SGO-D065 | Vị trí chỉ hỗ trợ tìm kiếm, sắp xếp và kiểm kê, không tạo tồn kho độc lập theo từng kệ. | CONFIRMED |
| SGO-D066 | Không cho xóa vị trí đang được hàng hóa sử dụng. | CONFIRMED |

### H. Giá vốn và tồn kho

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D067 | Chỉ sử dụng phương pháp giá vốn bình quân gia quyền di động đã chốt. | CONFIRMED |
| SGO-D068 | Bỏ lựa chọn Giá vốn cố định. | CONFIRMED |
| SGO-D069 | Hiển thị phương pháp tính giá vốn dưới dạng thông tin chỉ đọc, kể cả đối với Admin. | CONFIRMED |
| SGO-D070 | Việc tính lại giá vốn tuân theo nghiệp vụ kho đã đặc tả, không xử lý riêng tại trang Thiết lập. | CONFIRMED |
| SGO-D071 | Không cho sửa trực tiếp giá vốn lịch sử từ trang Thiết lập. | CONFIRMED |
| SGO-D072 | Không cho bán hàng hoặc xuất hàng vượt số lượng tồn kho khả dụng. | CONFIRMED |
| SGO-D073 | Backend phải kiểm tra lại tồn kho trước khi xác nhận giao dịch, không chỉ kiểm tra trên giao diện. | CONFIRMED |
| SGO-D074 | Phiếu đặt hàng không làm thay đổi tồn kho và không giữ hàng. | CONFIRMED |
| SGO-D075 | Quản lý theo lô và hạn sử dụng để Pending, chưa cho bật khi nghiệp vụ liên quan chưa được đặc tả đầy đủ. | CONFIRMED |

### I. Loại bỏ chức năng không cần thiết

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D076 | Bỏ bảo hành hàng hóa. | CONFIRMED |
| SGO-D077 | Bỏ bảo trì hàng hóa. | CONFIRMED |
| SGO-D078 | Bỏ yêu cầu sửa chữa. | CONFIRMED |
| SGO-D079 | Bỏ sản xuất hàng hóa. | CONFIRMED |
| SGO-D080 | Bỏ quản lý nguyên liệu và định mức sản xuất. | CONFIRMED |
| SGO-D081 | Bỏ phân quyền nhân viên theo từng nhóm hàng. | CONFIRMED |
| SGO-D082 | Giữ phân quyền theo module và hành động nghiệp vụ tại Quản lý người dùng. | CONFIRMED |

### J. Thiết lập khác

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D083 | Giữ mục Cho phép thay đổi thời gian giao dịch dưới dạng liên kết đến Thiết lập Đơn hàng. | CONFIRMED |
| SGO-D084 | Chỉ có một nơi định nghĩa chính sách thay đổi thời gian giao dịch, tránh cấu hình mâu thuẫn. | CONFIRMED |
| SGO-D085 | Hiển thị chính sách không cho xuất vượt tồn kho dưới dạng chỉ đọc. | CONFIRMED |
| SGO-D086 | Không tạo thêm cấu hình quản lý đa chi nhánh hoặc đa kho. | CONFIRMED |
| SGO-D087 | Không hiển thị các thiết lập chưa được hỗ trợ dưới dạng công tắc có thể bật. | CONFIRMED |

### K. Đồng bộ dữ liệu, bảo mật và xử lý lỗi

| ID | Quyết định | Trạng thái |
|---|---|---|
| SGO-D088 | Các danh mục thiết lập là nguồn dữ liệu dùng chung duy nhất. | CONFIRMED |
| SGO-D089 | Không tạo bảng danh mục riêng cho từng module nghiệp vụ. | CONFIRMED |
| SGO-D090 | Sau khi tạo danh mục thành công, các dropdown liên quan phải nhận được dữ liệu mới. | CONFIRMED |
| SGO-D091 | Tái sử dụng chức năng tạo nhanh danh mục tại form Hàng hóa theo quyền đã chốt, không cấp thêm quyền cho nhân viên. | CONFIRMED |
| SGO-D092 | Khi chỉnh sửa danh mục, giữ nguyên ID nội bộ. | CONFIRMED |
| SGO-D093 | Kiểm tra dữ liệu trùng lặp tại cả frontend và backend. | CONFIRMED |
| SGO-D094 | Tự động loại bỏ khoảng trắng thừa khi nhập tên danh mục. | CONFIRMED |
| SGO-D095 | Đề xuất giới hạn tên danh mục tối đa 100 ký tự. | CONFIRMED |
| SGO-D096 | Nút Lưu chỉ hoạt động khi dữ liệu hợp lệ. | CONFIRMED |
| SGO-D097 | Nút Bỏ qua không làm thay đổi dữ liệu. | CONFIRMED |
| SGO-D098 | Cảnh báo khi đóng form có nội dung đã thay đổi nhưng chưa lưu. | CONFIRMED |
| SGO-D099 | Chống tạo trùng bản ghi khi nhấn nút Lưu nhiều lần. | CONFIRMED |
| SGO-D100 | Hiển thị popup xác nhận trước khi xóa danh mục. | CONFIRMED |
| SGO-D101 | Kiểm tra liên kết dữ liệu tại backend trước khi thực hiện xóa. | CONFIRMED |
| SGO-D102 | Ghi lịch sử tạo, sửa, xóa và thay đổi thứ tự danh mục. | CONFIRMED |
| SGO-D103 | Lịch sử thao tác lưu người thực hiện, thời gian, dữ liệu trước và sau thay đổi. | CONFIRMED |
| SGO-D104 | Xử lý đầy đủ trạng thái Loading, Empty, Error và Success. | CONFIRMED |
| SGO-D105 | Mọi thay đổi danh mục không được trực tiếp phát sinh giao dịch kho, công nợ hoặc sổ quỹ. | CONFIRMED |

## 4. Pending — 10 hạng mục

| Mã | Nội dung | Trạng thái |
|---|---|---|
| SGO-P01 | Danh sách đơn vị tính khi đã có dữ liệu | Pending |
| SGO-P02 | Danh sách thuộc tính khi đã có dữ liệu | Pending |
| SGO-P03 | Popup sửa thuộc tính | Pending |
| SGO-P04 | Popup xác nhận xóa nhóm hàng | Pending |
| SGO-P05 | Đổi thứ tự hiển thị nhóm hàng cấp con | Pending |
| SGO-P06 | Danh sách thương hiệu khi đã có dữ liệu | Pending |
| SGO-P07 | Popup sửa, xóa thương hiệu | Pending |
| SGO-P08 | Danh sách vị trí khi đã có dữ liệu | Pending |
| SGO-P09 | Popup sửa, xóa vị trí | Pending |
| SGO-P10 | Thiết lập chi tiết quản lý lô, hạn sử dụng | Pending |

## 5. Phụ thuộc và giới hạn

- SGO-DEP-01: Product / danh mục, ID, quy ước đếm và quan hệ lịch sử, API dùng chung; hợp đồng kỹ thuật Pending.
- SGO-DEP-02: Inventory / Purchase / Returns / Invoice / Stocktake; SFB-01 và phương pháp WAC đã chốt, G01 và các gate giá vốn/tồn âm/đồng thời vẫn Pending.
- SGO-DEP-03: RBAC / Audit; mã quyền, endpoint, định danh actor, đồng bộ cache, giao dịch và test phân quyền còn Pending; không cho staff tự cấp quyền.
- SGO-DEP-04: Thiết lập Đơn hàng, chính sách sửa thời gian và đường dẫn đích; chờ màn tương ứng, không bật cấu hình tạm.
- SGO-DEP-05: Lô/HSD xuyên Nhập, Trả nhập, Hóa đơn, Trả bán, Kiểm kho, Báo cáo, Thẻ kho; Pending, không kích hoạt.
- SGO-DEP-06: Bảng giá, bộ lọc, báo cáo và tìm kiếm; thứ tự nhóm dùng chung; chi tiết gắn danh mục lịch sử và cập nhật cache chưa chốt.
- SGO-DEP-07: 10 hạng mục ảnh P01–P10, không yêu cầu thử thao tác xóa trên dữ liệu thật. Hình thức populated list/confirm chưa quan sát; yêu cầu chức năng đã được chốt, không đồng nghĩa mẫu UI thật đã xác minh.

Không thay đổi mã nguồn hay dữ liệu thật. Không thay trạng thái các module trước, RET-002 hay gate hệ thống. Các tài liệu hệ thống cũ là snapshot thời điểm chốt; bổ sung màn mới không viết lại số liệu lịch sử.
