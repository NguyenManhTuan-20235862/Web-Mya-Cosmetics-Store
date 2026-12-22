# FT-IC-006–009, 012–018 — Chi tiết và thao tác

| ID | Chức năng | Trạng thái |
|---|---|---|
| FT-IC-006 | Xem chi tiết inline | Baseline |
| FT-IC-007 | Cấu hình cột | Baseline, FT-COMMON-002 |
| FT-IC-008 | Xuất tổng quan | Luồng chốt; mẫu pending |
| FT-IC-009 | Xuất chi tiết | Luồng chốt; mẫu pending |
| FT-IC-012 | Mở lập phiếu | Baseline |
| FT-IC-013 | Hủy phiếu | Hủy tạm chốt; cấm hủy BALANCED trong baseline |
| FT-IC-014 | Sao chép | Baseline |
| FT-IC-015 | Lưu ghi chú | Baseline |
| FT-IC-016 | In | Giữ chức năng; mẫu pending |
| FT-IC-017 | Tìm SKU trong chi tiết | Baseline |
| FT-IC-018 | Chứng từ tự động từ Hàng hóa | Hoãn (chủ dự án xác nhận 23/12/2026, chặng 149.1); lập phiếu kiểm kho thay vì sửa tồn trực tiếp |

## Chi tiết
Mở inline ngay tại hàng; chỉ một phiếu mở. Tab Thông tin; xem các trường và cột tại Screen Spec. Tìm mã/tên hàng chỉ lọc bảng con, giữ tổng; click mã SKU mở chi tiết hàng hóa theo quyền. Tồn và giá vốn lịch sử không lấy lại từ hiện tại khi xem phiếu đã cân bằng. Phiếu tạm có giá trị tạm tính nếu hợp lệ.

## Ma trận thao tác


| Thao tác | DRAFT | BALANCED | CANCELLED |
| --- | --- | --- | --- |
| Xem chi tiết/tìm SKU | Có | Có | Có |
| Sửa SKU, SL thực tế | Có | Không | Không |
| Sửa ghi chú | Có | Có | Không |
| Hoàn thành | Có | Không | Không |
| Hủy | Có | Không | Không |
| Sao chép | Có | Có | Có |
| Xuất file, in | Có | Có | Có |

Tất cả thao tác phải được kiểm tra quyền. Chỉnh sửa phiếu tạm mở SCR-IC-002; tham chiếu SCR-IC-002 v1.0.

## Hủy
Hủy phiếu tạm chuyển CANCELLED, giữ lịch sử, không đổi tồn. Phiếu đã cân bằng: cấm hủy ở cả UI và backend trong phạm vi hiện tại (IC-DEC-24); nếu sai lập phiếu kiểm kho mới. DEP-IC-004 giữ cho khả năng hủy trong tương lai. Không ghi đè tồn cũ. Ví dụ tồn 10, kiểm 15 (+5), bán 3 còn 12; nếu đảo điều chỉnh đơn giản còn 7, không phải 10. Chưa phải quy tắc chính thức; nếu có kiểm kho khác, cần xử lý phụ thuộc và giá vốn.

## Sao chép
Từ cả ba trạng thái: sao chép SKU, lấy tồn hiện tại, mở SCR-IC-002, không sao chép số thực tế, giá vốn cũ, ghi chú, mã/người/ngày tạo hoặc cân bằng. Người dùng nhập lại thực tế; để null, không mặc định 0. Cho kiểm SKU ngừng kinh doanh còn tồn, kèm cảnh báo; SKU ngừng kinh doanh không còn tồn cần quy tắc xử lý riêng, không âm thầm bỏ. Nguồn COPIED; mã/người/ngày mới khi lưu hoặc hoàn thành. Không tạo bản ghi chỉ khi bấm Sao chép, thoát chưa lưu không tạo phiếu; phiếu gốc bất biến.

## Lưu ghi chú
Phiếu đã cân bằng chỉ sửa ghi chú. Khóa các trường nghiệp vụ ở backend. Lưu không cân bằng lại, không đổi tồn/ngày cân bằng. Lưu lịch sử người sửa, thời điểm, nội dung trước và sau; không ghi audit mới nếu không đổi (baseline bổ sung). Phát hiện xung đột đồng thời; lỗi lưu giữ nội dung nhập. UI truy xuất audit pending DEP-IC-020.

## Xuất, cấu hình cột, in
Tham chiếu FT-COMMON-002/003. Nút xuất trong chi tiết chỉ xuất chi tiết phiếu đó, XLSX/CSV, không phụ thuộc lựa chọn ở bảng. Mẫu in cần mã, trạng thái, người/ngày tạo và cân bằng, dòng hàng tồn/thực tế/lệch, tổng và ghi chú, tên cửa hàng; chữ ký nếu cần (thiết kế mẫu sau). In cả ba trạng thái theo quyền, không thay đổi dữ liệu. Mẫu xuất và in pending.

## Tạo tự động (hoãn)
**Quyết định 23/12/2026:** Không cho sửa tồn trực tiếp tại màn Hàng hóa; mọi điều chỉnh thực tế phải lập phiếu kiểm kho riêng. FT-IC-018 không triển khai trong phạm vi hiện tại. Đặc tả tham chiếu sau đây được giữ để xem lại nếu phạm vi sau này thay đổi.

Khi chỉnh tồn trực tiếp từ Hàng hóa, đủ quyền và số tồn thay đổi: tạo phiếu BALANCED và biến động kho trong một giao dịch nguyên tử, chống gửi trùng, ghi nguồn PRODUCT_ADJUSTMENT, người/thời điểm. Không tạo phiếu nếu tồn không đổi hoặc chỉ sửa thông tin khác. Dashboard cập nhật sau commit; một ACT-010, không trùng ACT-009. Tạo SKU mới có tồn ban đầu >0 phải có chứng từ; loại chứng từ và giá vốn ban đầu pending DEP-IC-007. Không ghi nhận doanh thu hoặc mua hàng chỉ vì ghi tồn đầu kỳ.

Xem [BR-IC](../../../04-business-rules/stocktake-rules.md).
