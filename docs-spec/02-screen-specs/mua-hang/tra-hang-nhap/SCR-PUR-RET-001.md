# SCR-PUR-RET-001 — Danh sách và chi tiết phiếu trả hàng nhập

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Trạng thái:** Functional Baseline v1.0 giới hạn · 02/12/2026. 68 quyết định đã xác nhận, kể cả các quyết định hoãn; không phải đặc tả hành vi KiotViet đã kiểm chứng hoặc nghiệm thu production. Một shop, một kho. Không triển khai nhánh Pending.

## 1. Bố cục và điều hướng
Menu Mua hàng → Trả hàng nhập. Sidebar bộ lọc; tiêu đề, quick search, icon nâng cao; + Trả hàng nhập; Xuất file dropdown; cấu hình cột, gear và dấu hỏi; bảng; checkbox, sao, phân trang. Ảnh 1 không có giao dịch; trạng thái empty không có phiếu trong kỳ khác với lỗi tải/không có quyền. Link “vào đây” quan sát được, đích cụ thể Pending; đề xuất UI an toàn cho reset bộ lọc, không tự đổi dữ liệu. Nút + bắt đầu chọn phiếu nhập đã hoàn thành; từ chi tiết nhập hàng truyền ID nguồn.

## 2. Bảng và tương tác
| Cột | Mặc định | Ý nghĩa |
|---|---|---|
| Mã trả hàng nhập | Có | Mã bất biến sau lưu |
| Mã nhập hàng | Không | Mã phiếu nguồn, mở chi tiết nếu có quyền |
| Thời gian | Có | Ngày trả |
| Thời gian tạo | Không | Timestamp tạo |
| Nhà cung cấp | Có | NCC nguồn |
| Người trả | Không | Nhân viên nghiệp vụ |
| Người tạo | Không | Actor tạo |
| Ghi chú | Không | Ghi chú phiếu |
| Tổng số lượng | Không | Tổng lượng hiển thị, không coi là tổng lượng cơ bản của nhiều SKU |
| Số lượng mặt hàng | Không | Số dòng nguồn khác nhau (diễn giải thiết kế; xác minh UI sau) |
| Trạng thái | Có | Phiếu tạm / Đã trả hàng / Đã hủy |
| Mã NCC | Không | Bổ sung đã duyệt |
| Giá trị trả hàng | Không | Tổng giá trị trả theo nguồn, không phải số tiền thực nhận |

13 cột dữ liệu, 4 mặc định, không tính checkbox/sao. Không cột chi nhánh. Toggle không làm thay đổi truy vấn hay chứng từ; giữ ít nhất một cột, reset cột mặc định. Chọn tất cả trên trang tác động tập trang hiện tại (diễn giải common); chọn qua trang giữ ID, số chọn luôn rõ; thay lọc/tìm/sao lọc xóa selection, đưa về trang đầu. Chọn checkbox/sao không mở detail. Sắp xếp theo ngày tạo giảm dần, tie-break ID kỹ thuật. Lỗi load giữ trạng thái an toàn; request cũ không đè kết quả mới. Sao là dữ liệu cá nhân, không thay đổi phiếu. Export giới hạn quyền, format tiền/số lượng và mã text giữ leading zero; CSV phòng formula injection. Mẫu export và danh sách lựa chọn dropdown Pending; không tự tạo báo cáo công nợ.

## 3. Tìm kiếm, lọc và detail
Quick theo mã trả; popup thu gọn: mã trả, mã nhập, mã/tên hàng; mở rộng thêm mã/tên NCC, ghi chú phiếu và ghi chú hàng. Các trường không rỗng AND; trong mã/tên OR, không phân biệt hoa thường, hỗ trợ tiếng Việt không dấu. Tìm theo dòng trả trả về phiếu duy nhất; điều kiện liên dòng chi tiết chưa chốt. Thu gọn giữ điều kiện; báo khi có lọc ẩn. Trạng thái đa chọn OR; không chọn = tất cả. Ngày trả, không phải ngày tạo; khoảng preset common + tùy chỉnh; người tạo/người trả độc lập, OR trong mỗi nhóm, AND giữa nhóm. Nhân viên inactive vẫn lọc lịch sử có nhãn. Giờ shop, không hardcode ngày ảnh.

Chi tiết inline: chỉ mở một phiếu. Hợp đồng dữ liệu tối thiểu để mở phiếu gồm mã, nguồn, NCC, người tạo/trả, thời gian, dòng hàng, số lượng, đơn vị và giá trị trả, ghi chú, trạng thái; đây là thiết kế suy ra từ quyết định, **không** là layout được quan sát. UI inline, nút và bố cục thực tế Pending. Chỉ thực hiện nghiệp vụ có quyền, theo ma trận dưới; link phiếu gốc/SKU/NCC nếu được cấp quyền. Thẻ chi tiết loading/empty/error, retry không làm mất danh sách.

| Hành động | DRAFT | RETURNED | CANCELLED |
|---|---|---|---|
| Xem / xuất theo quyền | Có | Có | Có |
| Sửa nghiệp vụ / lưu tạm | Có | Không | Không |
| Hoàn thành | Có nếu hợp lệ | Không | Không |
| Hủy | Xác nhận, không side effect | Pending/khóa | Không |
| Ghi chú | Có | Có quyền + audit | Không tự chốt |
| Sao chép | Bản nháp, kiểm nguồn | Bản nháp, kiểm nguồn | Khả năng từ canceled Pending |

## 4. Quy tắc và traceability
| ID | Nội dung | Quy tắc đã xác nhận |
|---|---|---|
| BR-RET-01 / RET-D01 | Sắp xếp | Phiếu có ngày tạo mới nhất lên đầu; thứ tự ổn định khi trùng thời gian. |
| BR-RET-02 / RET-D02 | Phân trang | Mặc định 20; lựa chọn 10/20/50/100. |
| BR-RET-03 / RET-D03 | Đánh dấu sao | Riêng tài khoản; sao tiêu đề lọc phiếu đã đánh dấu. |
| BR-RET-04 / RET-D04 | Checkbox | Chỉ chọn phục vụ xuất file; không hủy hàng loạt. |
| BR-RET-05 / RET-D05 | Selection | Giữ qua trang; xóa khi đổi tìm kiếm hoặc bộ lọc. |
| BR-RET-06 / RET-D06 | Inline | Chỉ một phiếu mở tại một thời điểm; bố cục chi tiết thực tế Pending. |
| BR-RET-07 / RET-D07 | Cấu hình cột | Riêng tài khoản; tối thiểu một cột; khôi phục mặc định. |
| BR-RET-08 / RET-D08 | Chi nhánh | Bỏ vì một cửa hàng, một kho. |
| BR-RET-09 / RET-D09 | Cột bổ sung | Mã NCC và Giá trị trả hàng mặc định ẩn; đây là đề xuất đã duyệt, không có trong ảnh. |
| BR-RET-10 / RET-D10 | Trạng thái | Mặc định Phiếu tạm + Đã trả hàng; không chọn trạng thái nào là tất cả. |
| BR-RET-11 / RET-D11 | Thời gian | Tháng này mặc định; lọc theo ngày trả; preset chung và tùy chỉnh. |
| BR-RET-12 / RET-D12 | Nhân viên | Người tạo/người trả độc lập, đa chọn, có nhân viên ngừng hoạt động trong lịch sử. |
| BR-RET-13 / RET-D13 | Tìm kiếm | Như Nhập hàng; AND giữa trường, OR mã/tên; không dấu; giữ điều kiện khi thu gọn. |
| BR-RET-14 / RET-D14 | Xuất file | Excel/CSV; có chọn xuất các phiếu chọn, không chọn xuất toàn tập lọc. |
| BR-RET-15 / RET-D15 | Chi tiết tham chiếu | Bố cục thực tế chưa có ảnh, Pending. |
| BR-RET-16 / RET-D16 | Toolbar khác | Bánh răng và dấu hỏi Pending. |

## Tài liệu liên quan
- [Màn hình liên quan](SCR-PUR-RET-002.md)
- [Business rules đầy đủ](../../../04-business-rules/purchase-return-rules.md)
- [Feature index](../../../03-feature-specs/mua-hang/tra-hang-nhap/purchase-return-features.md)
- [User flows](../../../05-user-flows/mua-hang/tra-hang-nhap/purchase-return-flow.md)
- [Acceptance criteria và test cases](../../../06-testing/mua-hang/tra-hang-nhap/purchase-return-ac-tc.md)
- [12 ảnh tham chiếu](../../../01-reference-analysis/mua-hang/tra-hang-nhap/reference-notes.md)
- [Dependency register](../../../07-management/dependency-register.md)
- [Final Review Mua hàng](../../../07-management/reviews/purchase-final-review-v1.0.md)
