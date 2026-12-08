# AC/TC lập phiếu — Functional Baseline v1.0 giới hạn, chưa thực thi

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| AC / TC | Kịch bản | Kết quả mong đợi |
|---|---|---|
| AC-IMP2-01 / TC-IMP2-01 | Mở form mới; kiểm cột/field | Không có chi nhánh, mã đặt, số hóa đơn; không tự cấp mã |
| AC-IMP2-02 / TC-IMP2-02 | Chọn NCC rồi tạo NCC mới tại chỗ | Giữ nguyên các dòng và chọn NCC mới; không chọn inactive |
| AC-IMP2-03 / TC-IMP2-03 | F3, tìm mã có dấu/không dấu, barcode | Đúng sellable unit, không trộn tồn; chưa có nguồn Khách đặt không hiện 0 giả |
| AC-IMP2-04 / TC-IMP2-04 | Thêm lại cùng mã rồi thêm đơn vị khác | Tăng qty cùng dòng không đè giá; khác đơn vị tách dòng |
| AC-IMP2-05 / TC-IMP2-05 | Tạo SKU và quay lại phiếu | Tồn mới 0; dòng được thêm; không mất dữ liệu |
| AC-IMP2-06 / TC-IMP2-06 | Nhập qty 0/âm/không hợp lệ; đổi factor | Chặn hoàn thành; factor snapshot |
| AC-IMP2-07 / TC-IMP2-07 | SKU chưa có lần nhập và SKU giá 0 | Trống khác 0; không lấy giá bán |
| AC-IMP2-08 / TC-IMP2-08 | Giá 211649.24 × 1; tiền dòng | 211649 VND; giữ decimal giá đơn vị |
| AC-IMP2-09 / TC-IMP2-09 | Giảm dòng 10% và giảm quá gross | Tính đúng; quá gross bị chặn |
| AC-IMP2-10 / TC-IMP2-10 | Ví dụ 1 trong spec | T=1.900.000, H=190.000, P=1.710.000, nợ 1.110.000 |
| AC-IMP2-11 / TC-IMP2-11 | 3 dòng giá trị 1,1,1; giảm phiếu 1 | Phân bổ tổng đúng 1; tie theo ID, không âm |
| AC-IMP2-12 / TC-IMP2-12 | Tất cả hàng giá 0 | P=0; H=0; không có phiếu chi |
| AC-IMP2-13 / TC-IMP2-13 | Ví dụ 2 cùng SKU hai đơn vị | Tồn tăng 15; V=156000; nhập cuối 10400 |
| AC-IMP2-14 / TC-IMP2-14 | Tồn cũ 20 giá 75000, nhập 10 giá trị 810000 | Giá vốn 77000 |
| AC-IMP2-15 / TC-IMP2-15 | Tồn 0 / tồn âm / thiếu cost khi tồn dương | Tồn 0 reset; âm hoặc thiếu cost chặn toàn phiếu |
| AC-IMP2-16 / TC-IMP2-16 | Hàng miễn phí hoàn thành | Giá nhập cuối 0 hợp lệ, không thiếu nguồn |
| AC-IMP2-17 / TC-IMP2-17 | Ngày tương lai hoặc lùi trước biến động | Không post; không hồi tố |
| AC-IMP2-18 / TC-IMP2-18 | Trả 0, một phần, đủ, vượt | 0 không phiếu chi; một phần/đủ đúng; vượt bị chặn |
| AC-IMP2-19 / TC-IMP2-19 | Lưu tạm thiếu NCC/giá có dòng, rồi mở lại | DRAFT lưu null; không phát sinh nguồn |
| AC-IMP2-20 / TC-IMP2-20 | Hoàn thành thiếu NCC/giá hoặc quyền | Validation/error, không post |
| AC-IMP2-21 / TC-IMP2-21 | Hai request hoàn thành cùng operationId | Một phiếu và một tập bút toán |
| AC-IMP2-22 / TC-IMP2-22 | Lỗi ghi Sổ quỹ sau khi dự kiến ghi tồn | Không có biến động/bút toán độc lập; retry an toàn |
| AC-IMP2-23 / TC-IMP2-23 | Mở RECEIVED và sửa giá, ngày, note | Khóa nghiệp vụ; note có quyền và audit |
| AC-IMP2-24 / TC-IMP2-24 | Rời dirty; lỗi API/timeout | Cảnh báo; giữ dữ liệu; tra kết quả trước retry |
| AC-IMP2-25 / TC-IMP2-25 | XLSX mã có leading zero, thiếu mã, qty sai | Preview lỗi từng dòng; không áp một phần |
| AC-IMP2-26 / TC-IMP2-26 | Trùng mã trong file và trùng draft | Trùng file báo lỗi; trùng draft chọn ghi đè/bỏ qua |
| AC-IMP2-27 / TC-IMP2-27 | Danh sách lọc có DRAFT/RECEIVED/CANCELLED | Hàng tổng chỉ RECEIVED; không nhầm nợ NCC |
| AC-IMP2-28 / TC-IMP2-28 | Tài khoản thiếu quyền giá/thanh toán/post | UI và server từ chối phù hợp; không log nhạy cảm |
| AC-IMP2-29 / TC-IMP2-29 | Icon chưa xác minh và thuế/chi phí chưa chốt | Không bật chức năng hoặc tính giả |

D01–42 đã xác nhận. TC là thiết kế kiểm thử, chưa chạy ứng dụng; TC liên nguồn/atomicity/RBAC cần môi trường và hợp đồng kỹ thuật trước khi nghiệm thu. [Spec](../../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md).
