# AC/TC Thiết lập giá — v1.0

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Nguồn chuẩn [SCR-PRICE-001](../../../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) mục 7, 13; chưa chạy ứng dụng.

| AC | Điều kiện chấp nhận | TC cần chạy khi triển khai |
|---|---|---|
| AC-PRICE-01 | Danh sách theo SKU × đơn vị, giá chung và phân trang D01–04 | TC-01: cùng Product nhiều đơn vị; trang 10/20/50/100; empty/error |
| AC-PRICE-02 | Nhóm, tồn, so sánh theo D05–08 | TC-02: nhóm cha/con, biên tồn, 5 toán tử, thiếu giá nguồn |
| AC-PRICE-03 | Mỗi bảng chọn có cột và membership/giá riêng | TC-03: hai bảng, SKU thuộc cả/một/không bảng; 0 bảng trở về bảng chung |
| AC-PRICE-04 | Cấu hình cột theo tài khoản; Tồn kho mặc định tắt | TC-04: bật/tắt, reload, tài khoản khác, keyboard/screen reader |
| AC-PRICE-05 | Enter/blur lưu giá hợp lệ; 0 hợp lệ, âm bị chặn | TC-05: Enter/blur, âm/0, lỗi mạng, stale update, audit; Esc chờ quyết định |
| AC-PRICE-06 | Công thức bốn nguồn popup, ± VND/% và làm tròn đồng | TC-06: từng nguồn, thiếu nguồn, giới hạn biên, preview/cancel |
| AC-PRICE-07 | Bulk xác nhận số đích, giá snapshot, audit | TC-07: có/không lọc, đổi trang, lỗi một SKU, retry; mọi trang trong tập lọc thuộc bảng đích; lỗi một dòng không ghi giá nào |
| AC-PRICE-08 | Tạo bảng theo D23–33, tên/lịch/trạng thái/phạm vi | TC-08: trùng tên, lịch sai, hết hạn, tất cả/cụ thể, không công thức |
| AC-PRICE-09 | Dấu + mở lựa chọn thêm một/tất cả còn lại | TC-09: membership có/không, lọc, số đích, lỗi; giá khởi tạo theo D42, không ghi đè membership hiện hữu |
| AC-PRICE-10 | D34–40 áp dụng khi bán và giữ hóa đơn lịch sử | TC-10: bảng hợp lệ/không hợp lệ, hàng ngoài bảng, cảnh báo, quyền, hóa đơn đã hoàn thành |

Các TC là thiết kế kiểm thử, **chưa chạy ứng dụng**. Kết quả chờ quyết định được đánh dấu ngay trong bảng, không coi là tiêu chí nghiệm thu đã khóa.


| AC | Given / When / Then | TC |
|---|---|---|
| AC-PRICE-11 | Chọn thêm tất cả khi có bộ lọc → chỉ thêm các dòng chưa thuộc bảng đích trong toàn bộ kết quả lọc. | TC-11: 3 dòng lọc ở 2 trang, 1 đã thuộc bảng, 2 dòng mới; không thêm ngoài lọc. |
| AC-PRICE-12 | Thêm một dòng → giá khởi tạo theo công thức nếu có, nếu không giá chung. | TC-12: hai bảng có/không công thức; nguồn thiếu báo lỗi, nguồn 0 hợp lệ. |
| AC-PRICE-13 | Tạo bảng với/không công thức → 0 membership ngay sau khi lưu. | TC-13: bảng có công thức chưa phát sinh giá; bảng trống không công thức. |
| AC-PRICE-14 | Áp dụng bulk trong tập lọc → mọi trang nhưng chỉ thành viên bảng đang chỉnh. | TC-14: nhiều trang, bảng khác, dòng ngoài lọc và không thuộc bảng. |
| AC-PRICE-15 | Một dòng không hợp lệ trong bulk → không có giá nào được thay đổi. | TC-15: nguồn thiếu, giá âm, lỗi giữa chừng (transaction cần kiểm chứng). |
| AC-PRICE-16 | Bỏ chọn mọi bảng → hiển thị bảng chung. | TC-16: bỏ từng tag đến hết, kiểm tra fallback. |
| AC-PRICE-17 | Chọn hai bảng và điều kiện so sánh → dùng giá chung. | TC-17: giá phụ khác chung, kiểm tra đủ 5 toán tử với hai nguồn. |
| AC-PRICE-18 | Áp dụng công thức và sau đó đổi nguồn → giá đã lưu không đổi. | TC-18: đổi giá nguồn chung/vốn/nhập cuối, đối chiếu snapshot. |
| AC-PRICE-19 | Sửa chung → giá phụ và SKU khác không đổi. | TC-19: hai biến thể, hai đơn vị, một bảng phụ; đổi đúng dòng. |
| AC-PRICE-20 | Giỏ có hàng, chọn bảng khác → hiện thay đổi, chưa ghi khi chưa xác nhận. | TC-20: bỏ qua và xác nhận; dòng không đủ điều kiện chuyển Bán hàng. |
| AC-PRICE-21 | Đơn vị lốc quy đổi 4 → giá nguồn ×4; tồn vật lý không nhân bản. | TC-21: chai/lốc/thùng, giá nguồn null và tồn âm theo Inventory. |
| AC-PRICE-22 | Sửa giá từ form Product → màn giá đọc cùng giá, và ngược lại. | TC-22: sửa đúng SKU/đơn vị, không ghi đè giá SKU anh em. |
| AC-PRICE-23 | Bảng đã tạo → không bật thao tác quản lý Deferred. | TC-23: kiểm tra UI/API không có đường ghi ngoài phạm vi. |
| AC-PRICE-24 | SKU ngừng kinh doanh → không bán mới, vẫn giữ lịch sử giá. | TC-24: fixture inactive, chứng từ cũ và giá không mất; không gọi chức năng đổi trạng thái. |
| AC-PRICE-25 | Thay giá thành công → audit và không biến động tồn/giá vốn/doanh thu lịch sử. | TC-25: đối chiếu inventory, stocktake snapshot, invoice, Dashboard trước/sau. |

TC-01–25 trong phạm vi Pricing; không đổi mã v0.2. Đây là kiểm thử đặc tả, chưa chạy ứng dụng. Các nhánh phụ thuộc module nguồn hoặc kỹ thuật phải chờ hợp đồng để nghiệm thu.


## Hiệu chỉnh CUS-D02–04 (chưa chạy)
PRICE-AC-CUS01 / TC-CUS01: bảng giá đang hiệu lực, nhân viên hợp lệ; khách bất kỳ không cần nhóm; không hiện trường nhóm. Nhân viên không hợp lệ vẫn không được dùng bảng giá. Giá lịch sử giữ nguyên.
