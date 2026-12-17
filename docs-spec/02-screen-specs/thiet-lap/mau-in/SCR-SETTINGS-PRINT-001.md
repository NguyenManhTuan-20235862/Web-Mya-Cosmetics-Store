# SCR-SETTINGS-PRINT-001 — Quản lý mẫu in

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**MOD-SETTINGS · Functional Baseline v1.0 giới hạn · 05/12/2026**

**Xác nhận:** “Đồng ý cả 85 đề xuất, bao gồm bổ sung mẫu Phiếu kiểm kho. Các ảnh và chức năng còn thiếu để Pending.” 85/85 quyết định; 12 hạng mục Pending; chưa triển khai, chưa UAT, chưa production-ready. Tài liệu bổ sung độc lập; không ghi đè baseline chung. Các yêu cầu đã duyệt là yêu cầu Mya, không mặc nhiên là hành vi KiotViet đã kiểm chứng.

## 1. Phạm vi

| Nhóm | Loại chứng từ |
|---|---|
| Đơn hàng | Hóa đơn, Đặt hàng, Trả hàng, Đổi trả hàng, Giao hàng |
| Hàng hóa | Phiếu kiểm kho (bổ sung đã duyệt) |
| Mua hàng | Nhập hàng, Trả hàng nhập |
| Sổ quỹ | Phiếu thu, Phiếu chi |

Loại bỏ: Đặt hàng nhập, Chuyển hàng, Xuất dùng nội bộ, Xuất hủy, Hóa đơn sửa chữa, Yêu cầu sửa chữa, Phiếu bảo hành mỗi hàng, Phiếu bảo hành DS hàng. Không phân nhánh; một cửa hàng, một kho; không có đối tác giao hàng, QR thanh toán hoặc mẫu sau thuế. Không triển khai chức năng thuế/hóa đơn điện tử. Kiểm kho là mẫu mới, không quan sát trên ảnh. Không tự thêm mẫu in tem.

## 2. Nguồn ảnh và phân biệt trạng thái

| Ảnh | Quan sát hoặc mô tả do người dùng xác nhận |
|---|---|
| 01 | Tổng quan: sidebar, mẫu hóa đơn, xem trước, Sửa, nút + Tạo mẫu in toàn trang. Người dùng xác nhận mở tab mới từ Thiết lập. |
| 02–03 | Menu loại chứng từ, bao gồm nhóm đơn hàng, hàng hóa, bảo hành, sổ quỹ. |
| 04 | Editor hóa đơn: tên, mẫu gợi ý, thanh công cụ, Source, tag, xem trước A4, hướng giấy, zoom, Đặt lại, In thử, Lưu mẫu. |
| 05 | Dropdown + Tạo mẫu in. |
| 06 | Editor ví dụ hóa đơn K80. Người dùng mô tả các mẫu còn lại cùng cấu trúc. |
| 07–08 | Danh sách mẫu gợi ý hóa đơn K58/K80/A5/A4, bao gồm mẫu sau thuế được loại khỏi scope. |

Dữ liệu giao dịch trong ảnh chỉ là tham chiếu bố cục, không phải hợp đồng tính tiền; không sử dụng số liệu hoặc thông tin khách hàng trong ảnh làm fixture sản xuất. Các khung mẫu, hành vi thiếu ảnh ghi Pending ở mục 6.

## 3. Quyết định đã duyệt (85/85)

### A — Phạm vi và điều hướng

01. Mở tab trình duyệt mới khi nhấn Mẫu in trong Thiết lập.
02. Giữ thanh điều hướng chung tại trang Quản lý mẫu in.
03. Chỉ chủ shop truy cập trang quản lý mẫu in.
04. Nhân viên có quyền in chứng từ tương ứng được dùng mẫu, không được chỉnh sửa mẫu.
05. Giữ 9 mẫu in đã đề xuất: hóa đơn, trả hàng, đổi trả, giao hàng, đặt hàng, nhập hàng, trả hàng nhập, phiếu thu, phiếu chi.
06. Bổ sung Phiếu kiểm kho.
07. Loại bỏ 8 mẫu ngoài scope liệt kê ở mục 1.
08. Sidebar gồm Đơn hàng, Hàng hóa, Mua hàng, Sổ quỹ.
09. Mặc định mở Hóa đơn từ Thiết lập.
10. Không triển khai phạm vi áp dụng theo chi nhánh.

### B — Danh sách mẫu

11. Sidebar xuyên suốt các trang quản lý mẫu.
12. Highlight mục đang chọn.
13. + Tạo mẫu in luôn có ở góc trên bên phải.
14. Dropdown chỉ chứa loại chứng từ thuộc scope.
15. Mỗi loại có thể có nhiều mẫu.
16. Hiển thị mẫu bằng tab hoặc danh sách khi có nhiều mẫu.
17. Xem trước mẫu đang chọn.
18. Một mẫu mặc định cho mỗi loại.
19. Cung cấp sẵn mẫu mặc định ban đầu cho từng loại.
20. Không xóa mẫu cuối cùng còn lại của loại chứng từ.

### C — Tạo và chỉnh sửa

21. Tạo mới và chỉnh sửa chung editor.
22. Editor toàn màn hình trong tab quản lý.
23. Cho đặt tên mẫu.
24. Tên bắt buộc.
25. Tên không trùng trong cùng loại chứng từ.
26. Tạo mới mặc định dùng mẫu gợi ý có sẵn.
27. Chỉnh sửa tải đúng nội dung đã lưu.
28. Có thể tạo nhiều mẫu từ cùng một gợi ý.
29. Có thể sao chép mẫu hiện có thành mẫu mới.
30. Cảnh báo đóng/rời trang khi có thay đổi chưa lưu.

### D — Soạn thảo

31. Editor WYSIWYG.
32. Chỉnh sửa văn bản tự do.
33. Chọn font hỗ trợ tiếng Việt.
34. Tăng giảm cỡ chữ.
35. In đậm, nghiêng, gạch chân.
36. Chỉ số trên/dưới.
37. Căn trái, giữa, phải.
38. Danh sách và thụt lề.
39. Màu chữ và màu nền.
40. Chèn hình ảnh.
41. Chèn/chỉnh bảng, hàng, cột.
42. Đường kẻ phân cách.
43. Undo, Redo, Copy, Cut, Paste trong giới hạn trình duyệt.
44. Source cho chỉnh HTML.
45. Source chỉ chấp nhận HTML/CSS an toàn; không chạy JS hay tải nội dung tùy ý bên ngoài.

### E — Dữ liệu động

46. Gõ `/` mở danh sách trường chèn.
47. Tìm kiếm trường theo tên.
48. Trường hiển thị dạng tag.
49. Xóa từng tag.
50. Danh sách trường riêng theo loại chứng từ.
51. Logo/tên/địa chỉ/điện thoại lấy từ Thiết lập Thông tin cửa hàng.
52. Không dùng trường chi nhánh.
53. Thông tin khách hàng lấy từ giao dịch và thông tin đã lưu trên chứng từ.
54. Thông tin NCC lấy từ chứng từ nhập/trả hàng nhập.
55. Tên nhân viên từ nhân viên phụ trách giao dịch tương ứng.
56. Bảng hàng tự lặp theo số dòng thực tế.
57. Giá trị thiếu để trống hoặc theo quy tắc từng trường, không in null/undefined.
58. Editor không tự thay đổi hay tính lại số tiền chứng từ.

### F — Khổ giấy

59. K58.
60. K80.
61. A5.
62. A4.
63. A4/A5 hỗ trợ dọc và ngang.
64. K58/K80 chỉ dọc, chiều dài linh hoạt.
65. 9 mẫu gợi ý hóa đơn thông thường: K58 mẫu 1/2, K80 mẫu 1/2, A5 mẫu 1/2/3, A4 mẫu 1/2.
66. Bỏ mẫu Sau thuế.
67. Xác nhận trước khi thay thế mẫu gợi ý nếu nội dung chưa lưu.

### G — Xem trước và in thử

68. Hai vùng: soạn thảo trái, xem trước phải.
69. Preview tự cập nhật khi nội dung thay đổi.
70. Preview sử dụng dữ liệu giả lập, không chọn ngẫu nhiên khách thật.
71. Phóng to/thu nhỏ preview.
72. Zoom không ảnh hưởng kích thước in thực tế.
73. In thử nội dung hiện tại kể cả chưa lưu.
74. In thử không tạo giao dịch mới.
75. Hộp thoại in của trình duyệt, chưa cần tích hợp máy in riêng.

### H — Lưu, quản lý, tích hợp

76. Đặt lại khôi phục mẫu gợi ý gốc tương ứng sau xác nhận.
77. Lưu tên, nội dung, khổ và hướng giấy.
78. Chỉ nội dung đã lưu được dùng để in thực tế.
79. Chọn mẫu khi có nhiều mẫu cùng loại.
80. Chủ shop đổi mẫu mặc định.
81. Không tự chèn QR thanh toán vào mẫu mặc định; QR ngoài scope.
82. Sửa mẫu không ảnh hưởng giao dịch, tồn kho, công nợ, doanh thu, sổ quỹ.
83. In lại dùng dữ liệu lịch sử chứng từ và bố cục mẫu đang chọn.
84. Audit tạo, sửa, xóa, đổi mặc định.
85. Kiểm quyền backend, lưu an toàn, chống lưu trùng khi nhấn lặp.

## 4. Tích hợp dữ liệu và khổ giấy

Bộ trường nghiệp vụ dự kiến (không phải danh sách tag đầy đủ; P01–P02 vẫn Pending):

| Loại | Dữ liệu nguồn chính |
|---|---|
| Hóa đơn | Hàng, SL, đơn giá, giảm giá, thanh toán, còn phải thu |
| Đặt hàng | Mã đặt, hàng đặt, đặt cọc, ngày giao dự kiến nếu có |
| Trả hàng | Hóa đơn gốc, hàng trả, giá trị trả, tiền hoàn |
| Đổi trả hàng | Hàng trả, hàng đổi, tiền chênh lệch |
| Giao hàng | Người nhận, điện thoại, địa chỉ, mã vận đơn nội bộ, COD |
| Kiểm kho | Tồn hệ thống, tồn thực tế, chênh lệch, ghi chú |
| Nhập hàng | NCC, hàng nhập, giá nhập, thanh toán, công nợ |
| Trả hàng nhập | NCC, hàng trả, giá trị trả, số tiền nhận lại |
| Phiếu thu | Người nộp, lý do, số tiền, phương thức, người thu |
| Phiếu chi | Người nhận, lý do, số tiền, phương thức, người chi |

K58 rộng 58 mm; K80 rộng 80 mm; A5 148 × 210 mm; A4 210 × 297 mm. Vùng in hữu dụng và kết quả máy in thực tế cần kiểm thử; không cam kết in không lề. Quyền in và quyền xem dữ liệu nguồn phải theo module chứng từ, không được cấp thêm quyền qua template. Thông tin số tiền dùng từ nguồn nghiệp vụ đã chốt, không dùng phép tính trong HTML. Không cập nhật dữ liệu khi in; không chuyển trạng thái chứng từ. Quyết định về lưu phiên bản mẫu, xử lý xóa mẫu mặc định khi có mẫu khác, tag định danh chi tiết, định dạng ảnh và chính sách trường nhạy cảm cần đối chiếu trước triển khai; không tự coi là đã duyệt. Mẫu in phiếu kiểm kho không thay thế thao tác cân bằng kho.

## 5. Luồng và acceptance criteria sơ bộ

| ID | Given / When / Then |
|---|---|
| AC-01 | Chủ shop vào Thiết lập / nhấn Mẫu in / mở tab mới, mặc định Hóa đơn, menu 10 loại. |
| AC-02 | Nhân viên không phải chủ / truy cập trang hoặc gọi API sửa mẫu / bị từ chối; chỉ in khi có quyền nguồn. |
| AC-03 | Chủ shop / tạo mẫu tên hợp lệ, chưa trùng / lưu một mẫu đúng loại, nội dung và khổ giấy; nhấn lặp không sinh bản trùng. |
| AC-04 | Tên rỗng hoặc trùng cùng loại / lưu / báo lỗi, không ghi. |
| AC-05 | Mẫu đã lưu / mở sửa / hiển thị đúng cấu hình đã lưu. |
| AC-06 | Mẫu đang sửa có thay đổi / đóng hoặc chọn gợi ý mới / cảnh báo, bỏ qua giữ nội dung đang sửa khi hủy thao tác. |
| AC-07 | Mẫu có tag bảng hàng / preview / dùng dữ liệu giả lập; không truy vấn thông tin khách thật để làm fixture. |
| AC-08 | Mẫu có tag hợp lệ / in chứng từ được phép / lấy đúng dữ liệu nguồn, lặp đúng số dòng, không hiện null/undefined. |
| AC-09 | HTML/CSS chứa JS hoặc tham chiếu bên ngoài tùy ý / lưu hoặc render / không thực thi hoặc tải nội dung cấm. |
| AC-10 | K58/K80 / chọn khổ / chỉ dọc; A4/A5 có dọc và ngang. |
| AC-11 | Preview / đổi zoom / kích thước giấy in thực tế không đổi. |
| AC-12 | Mẫu chưa lưu / In thử / dùng nội dung hiện tại, mở hộp thoại in, không tạo chứng từ. |
| AC-13 | Chỉnh sửa chưa lưu / in thực tế / dùng mẫu đã lưu, không dùng bản nháp. |
| AC-14 | Loại có nhiều mẫu / đổi mặc định / chỉ một mặc định, ghi audit. |
| AC-15 | Loại chỉ còn một mẫu / yêu cầu xóa / từ chối, giữ mẫu. |
| AC-16 | Chứng từ cũ / in lại / dữ liệu lịch sử với bố cục mẫu được chọn, không tính lại tiền. |
| AC-17 | Mẫu được tạo/sửa/xóa/đổi mặc định / lưu thành công / ghi audit người thao tác, sự kiện tương ứng. |
| AC-18 | In thử, sửa mẫu hoặc in lại / hoàn thành / không thay đổi tồn kho, doanh thu, công nợ, số dư sổ quỹ. |

Luồng tạo: chọn loại → tải gợi ý → nhập tên và chỉnh sửa → preview/in thử tùy chọn → lưu → danh sách loại. Luồng in: chứng từ nguồn đã tồn tại → kiểm quyền → chọn mẫu đã lưu/mặc định → render dữ liệu nguồn → hộp thoại in. Luồng chỉnh sửa: chọn mẫu → sửa → kiểm dữ liệu → lưu hoặc bỏ qua. Luồng xóa/đặt mặc định chi tiết UX giữ Pending. AC chỉ là tiêu chí kiểm thử đề xuất từ quyết định đã duyệt, chưa phải kết quả test.

## 6. Pending (12)

| ID | Nội dung chưa xác minh |
|---|---|
| P01 | Danh sách đầy đủ trường dữ liệu khi gõ `/` |
| P02 | Danh sách trường dữ liệu từng loại chứng từ |
| P03 | Giao diện Source |
| P04 | Popup chèn/chỉnh bảng |
| P05 | Popup chèn ảnh |
| P06 | Giao diện nhiều mẫu |
| P07 | Giao diện và luồng xóa, sao chép, chọn mặc định |
| P08 | Hộp thoại xác nhận Đặt lại |
| P09 | Giao diện In thử thực tế |
| P10 | Giao diện chọn mẫu từ các module |
| P11 | Mẫu tem mã vạch (không thuộc 10 loại đã duyệt) |
| P12 | Mẫu gợi ý chi tiết ngoài hóa đơn |

Không thử các thao tác gây biến đổi dữ liệu thật để bổ sung ảnh. Pending UX không phủ định nghiệp vụ đã duyệt nhưng không được suy diễn thiết kế chi tiết. Phụ thuộc: Thông tin cửa hàng, quản lý người dùng và RBAC, Đơn hàng, Giao hàng, Mua hàng, Kiểm kho, Sổ quỹ, Lịch sử thao tác, định dạng tiền tệ, nguồn dữ liệu chứng từ. Chưa đối chiếu đầy đủ baseline mới nhất của các module Thiết lập; cần merge với phiên bản hiện hành của dự án, giữ các quyết định cũ và xử lý mâu thuẫn trước triển khai.
