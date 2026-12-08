# AC/TC Quản lý giao hàng — thiết kế, chưa chạy

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Mỗi dòng là một cặp tiêu chí nghiệm thu và ca kiểm thử dự kiến. Các trường hợp nguồn chưa hoàn chỉnh là release gate, không phải test pass.

| ID AC/TC | DEL-D | Given | When | Then |
|---|---|---|---|---|
| AC-DEL-01 / TC-DEL-01 | 01–06 | Vào menu | Mở tổng quan | Không Dòng tiền/kết nối/đối tác; filter trên đầu |
| AC-DEL-02 / TC-DEL-02 | 07–08 | Ngày hiện tại 04/12/2026 | Chọn 7 ngày | 28/11–04/12 theo giờ shop; đủ 6 tùy chọn |
| AC-DEL-03 / TC-DEL-03 | 07–08 | Tùy chọn sai | Ngày bắt đầu sau kết thúc | Không chạy query sai; thông báo |
| AC-DEL-04 / TC-DEL-04 | 09–10 | Lần tải thành công T1 | Refresh lỗi | Báo lỗi; timestamp không đổi |
| AC-DEL-05 / TC-DEL-05 | 11–17 | Đơn lỗi từ tháng trước | Chọn hôm nay | Card vẫn đếm đơn tồn đọng; click mở đúng tập |
| AC-DEL-06 / TC-DEL-06 | 17 | Một đơn lỗi chờ chuyển hoàn | Đếm cards | Có thể xuất hiện hai card, mỗi card distinct |
| AC-DEL-07 / TC-DEL-07 | 18–19 | Đơn có/không deadline | So thời gian | Chỉ đơn chưa kết thúc vượt deadline hợp lệ quá hạn |
| AC-DEL-08 / TC-DEL-08 | 20–22 | 265 vận đơn pending, COD 322340000 | Tải KPI | 265 và 322340000 dự kiến; không ghi nhận thực thu |
| AC-DEL-09 / TC-DEL-09 | 21–22 | Vận đơn hủy có COD | Tải tổng | Không cộng COD hủy; phí chỉ từ nguồn hợp lệ |
| AC-DEL-10 / TC-DEL-10 | 23–29 | Chọn metric count/COD/fee | Hover/click | Cùng tập dữ liệu; hover value/%; mở chi tiết đúng trạng thái |
| AC-DEL-11 / TC-DEL-11 | 29 | Tổng metric 0 | Render | Không NaN/chia 0 |
| AC-DEL-12 / TC-DEL-12 | 30–33 | Thiếu nguồn thu thực tế | Tải bảng | Không giả 0; giữ cột chính; GTB không bật |
| AC-DEL-13 / TC-DEL-13 | 33–38 | 45 dòng, page20 | Đổi trang và export | Hàng tổng và export toàn 45 trong scope |
| AC-DEL-14 / TC-DEL-14 | 34–35 | Chọn khoảng ngày và trạng thái | Xem chi tiết, quay lại | Giữ bộ lọc đúng |
| AC-DEL-15 / TC-DEL-15 | 36–37 | Danh sách nhiều trang | Đổi page size | 20 mặc định; 10/20/50/100; newest trước |
| AC-DEL-16 / TC-DEL-16 | 39–40 | Chọn action | Xem vận đơn | Điều hướng đúng ID; không mutation |
| AC-DEL-17 / TC-DEL-17 | 41–44 | Ghi hóa đơn giao hàng | Tạo vận đơn và đóng gói | Chờ xử lý → Đang lấy hàng; chưa xuất |
| AC-DEL-18 / TC-DEL-18 | 45 | Chờ lấy lại | Thử lấy lần nữa | Đang lấy hàng; chưa xuất |
| AC-DEL-19 / TC-DEL-19 | 46–47 | Đang giao | Ghi thất bại thiếu lý do rồi retry | Thiếu lý do không hợp lệ; có lý do và Chờ giao lại → Đang giao hàng |
| AC-DEL-20 / TC-DEL-20 | 48–50 | Hàng đang giao thất bại | Chờ chuyển hoàn, đang chuyển hoàn, nhận | Đã chuyển hoàn; invoice Không giao được; không tự hoàn tiền |
| AC-DEL-21 / TC-DEL-21 | 49 | Đang giao chưa thu COD | Giao thành công | Hóa đơn Hoàn thành; COD chưa thu giữ nguyên |
| AC-DEL-22 / TC-DEL-22 | 51–52 | Vận đơn đã xuất/kết thúc | Hủy trực tiếp hoặc chuyển ngược | Không cho; ngoại lệ tài chính Pending |
| AC-DEL-23 / TC-DEL-23 | 53 | Chuyển trạng thái hợp lệ | Đọc lịch sử | Có actor/time/from/to/reason; chỉ đọc |
| AC-DEL-24 / TC-DEL-24 | 54–55 | Tồn100, giao10 | Tạo hóa đơn, bàn giao | 100 trước bàn giao; 90 sau Đã lấy hàng |
| AC-DEL-25 / TC-DEL-25 | 56–57 | Tồn5, lượng10 | Kiểm tra bàn giao | Cảnh báo vượt tồn; không tự tạo cost thiếu; rule tồn âm Pending |
| AC-DEL-26 / TC-DEL-26 | 58–59 | Đã xuất10 | Retry giao rồi thành công | Không thêm movement |
| AC-DEL-27 / TC-DEL-27 | 60–62 | Đã xuất10, thực nhận8 đủ điều kiện | Hoàn hàng | Chỉ nhập8 theo cost nguồn; 2 còn lại không tự bán được |
| AC-DEL-28 / TC-DEL-28 | 63–64 | Một dòng đã nhập lại qua chuyển hoàn | Thử RET hoặc retry | Không nhập lại cùng lượng lần hai |
| AC-DEL-29 / TC-DEL-29 | 64 | Hai nhân viên đồng thời xác nhận bàn giao | Cùng event nguồn | Chỉ một movement; trạng thái/lịch sử nhất quán |
| AC-DEL-30 / TC-DEL-30 | 65–68 | COD429000, thu thực tế 100000 | Ghi nhận một lần | Còn329000, không tính tiền nhập form chưa xác nhận |
| AC-DEL-31 / TC-DEL-31 | 65–68 | Cọc đã phân bổ | Tính COD | Không thu lại cọc, không trùng nợ |
| AC-DEL-32 / TC-DEL-32 | 69–70 | Tiền nhân viên giữ | Xem báo cáo | Không tự đồng nhất tiền đã bàn giao; không có trang Dòng tiền |
| AC-DEL-33 / TC-DEL-33 | 71–74 | COD gồm phí thu hộ | Ghi nhận thực thu hợp lệ | Doanh thu loại phí thu hộ; bàn giao không cộng lần hai |
| AC-DEL-34 / TC-DEL-34 | 73 | Chuyển hoàn có tiền đã thu | Đã chuyển hoàn | Không tự tạo hoàn tiền/cấn nợ; Pending |
| AC-DEL-35 / TC-DEL-35 | 75–76 | Chỉ quyền xem số lượng | Xem, export | Không lộ tiền qua bảng/tooltip/file |
| AC-DEL-36 / TC-DEL-36 | 77 | Đổi trạng thái tại Vận đơn | Refresh cả hai báo cáo và hóa đơn | Cùng trạng thái nguồn; không lưu bản sao độc lập |
