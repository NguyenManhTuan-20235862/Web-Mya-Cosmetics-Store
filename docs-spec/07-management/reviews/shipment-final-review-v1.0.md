# Review Vận đơn — Functional Baseline v1.0 giới hạn

Ngày 04/12/2026 · SCR-ORD-SHIP-001 · 10 ảnh · 83 quyết định xác nhận, gồm quyết định hoãn.

## Kết luận
Phạm vi danh sách/chi tiết, sinh mã và liên kết nguồn, bộ lọc, tìm kiếm, cột, lịch sử, yêu cầu chung COD/tồn kho đã được đặc tả. Không chốt toàn module Đơn hàng; Vận đơn chưa production-ready. Quản lý giao hàng cần quyết định state machine, posting xuất/hoàn kho và hủy. Sổ quỹ cần chốt thu COD/đối soát và phân bổ phí. Các tính năng Pending không bật.

## Kiểm tra nội dung
| Hạng mục | Kết quả |
|---|---|
| Ảnh tham chiếu | 10, phân tích, không lưu ảnh chứa dữ liệu khách trong ZIP |
| Quyết định | 83/83, trace SHIP-D01–83 |
| Feature | 12 |
| Business Rules | 15 |
| Cặp AC/TC | 38, chưa chạy |
| Phạm vi cột | 15, mặc định 8; loại 2 và hoãn 4 trong 21 cột tham chiếu |
| Phạm vi hãng vận chuyển | Không tích hợp; COD nội bộ còn giữ |
| Mã vận đơn | Auto nội bộ được duyệt; tham chiếu có mã trống |
| Bằng chứng tiền | 399.000/429.000, chưa xác định nguồn chênh 30.000 |
| Đính chính Trả hàng | Giữ nguyên v0.2, ảnh 5 và 6 khác giao dịch |
| Đặt hàng | Không giữ/trừ kho |
| Xuất kho | Mốc giao hàng Pending, không ghi hai lần |
| Chuyển hoàn | Chỉ hàng đã xuất, thực nhận đủ điều kiện; không double RET |
| COD | Giao thành công không đồng nghĩa thực thu; phiếu thu theo sự kiện hợp lệ |

## Dependency cần xử lý trước production
| ID | Phạm vi còn mở | Phụ thuộc |
|---|---|---|
| DEP-SHIP-01 | Vòng đời trạng thái, Khác, điều kiện chuyển/hủy, mapping hóa đơn và đơn đặt; mốc hoàn thành | Quản lý giao hàng — Pending |
| DEP-SHIP-02 | Thời điểm xuất kho, hoàn tồn khi chuyển hoàn, cost/negative inventory, chống trùng RET | Quản lý giao hàng/Inventory/RET — Pending |
| DEP-SHIP-03 | COD dự kiến, xác nhận thực thu, bàn giao tiền, đối soát nội bộ, phân bổ hàng/ship và cọc | Sổ quỹ/Quản lý giao hàng/Dashboard — Pending |
| DEP-SHIP-04 | Mã đối soát, tiền bồi hoàn, GTB Thu tiền; chỉ giữ Pending, không hiện cột hoạt động | Sổ quỹ — Pending |
| DEP-SHIP-05 | Cài đặt tab; dropdown Khác và trạng thái; thời gian giao và hoàn thành | Quản lý giao hàng/UI — Pending |
| DEP-SHIP-06 | Mẫu in, xác nhận đã in, menu export và mẫu file | Thiết lập/UI — Pending |
| DEP-SHIP-07 | Ma trận field/state/role, phân công nhân viên, API, audit, retry/concurrency | RBAC/Technical Design — Pending |
| DEP-SHIP-08 | Nguồn số kiện, đơn vị và tính chỉnh sửa thông tin kiện; dữ liệu phí người gửi/nhận, địa chỉ | Hóa đơn/Khách hàng — Pending |

## Quyết định kỹ thuật chưa phê duyệt riêng
Thứ tự phụ phân trang, quy tắc chọn toàn trang, kiểm tra phiên bản và phương thức bảo đảm uniqueness/retry; nguồn chính xác của các chỉ số tài chính, điều kiện quyền/trạng thái sửa thông tin. Không coi đề xuất kỹ thuật là hành vi KiotViet hoặc quyết định nghiệp vụ mới. Không sửa các screen baseline cũ; addendum liên module nằm trong BR và dependency. Không thực thi test ứng dụng, không chỉnh mã hoặc ổ D.

Tiếp theo: Quản lý giao hàng, sau đó Final Review Đơn hàng.

## Kiểm tra gói tài liệu

ZIP nguồn: 139 file; cập nhật 13 file cũ; thêm 9 file; tổng 148 file; không xóa. 622 liên kết Markdown nội bộ được kiểm tra đích, 0 lỗi. Tất cả các file screen cũ giữ nguyên byte.
