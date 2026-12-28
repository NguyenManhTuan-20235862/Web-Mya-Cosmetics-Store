# Acceptance Criteria / Test Cases — RET-001

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


45 cặp kịch bản ở mức đặc tả; chưa thực thi. Gate Phụ thuộc chỉ kiểm khi các module tương ứng chốt; Gate Đề xuất kỹ thuật không phải quyết định user mới.

| AC / TC | Kịch bản | Given / When | Then | Gate |
|---|---|---|---|---|
| AC-SRET-01 / TC-SRET-01 | Danh sách mặc định | Có phiếu ngày tạo/ngày trả khác nhau, mở trang | Tháng này theo ngày trả; mới tạo trước; 20 dòng | Đặc tả |
| AC-SRET-02 / TC-SRET-02 | Phân trang | Chọn 10/50/100 | Kích thước đúng, không nhân bản | Đặc tả |
| AC-SRET-03 / TC-SRET-03 | Sao | A đánh dấu, B xem, A lọc sao | Chỉ A thấy dấu của mình, lọc đúng | Đặc tả |
| AC-SRET-04 / TC-SRET-04 | Selection | Chọn qua 2 trang, đổi lọc | Giữ qua trang, reset khi đổi lọc/tìm | Đặc tả |
| AC-SRET-05 / TC-SRET-05 | Inline | Mở A rồi B | Chỉ B mở, không đổi lựa chọn | Đặc tả |
| AC-SRET-06 / TC-SRET-06 | Cột | Ẩn đến còn 1, reset | Giữ ≥1; không có chi nhánh/kênh; mặc định theo nguồn/quyền | Đặc tả |
| AC-SRET-07 / TC-SRET-07 | Tổng | Có phiếu hủy và phiếu trên nhiều trang | Tổng toàn tập lọc; loại hủy tài chính; không nhầm thực chi | Đặc tả |
| AC-SRET-08 / TC-SRET-08 | Loại trả | Mở lọc và xem các loại chưa hỗ trợ | Không kích hoạt thao tác 3 loại Pending | Đặc tả |
| AC-SRET-09 / TC-SRET-09 | Trạng thái | Chọn/bỏ hết | Mặc định hai trạng thái; bỏ hết không giới hạn | Đặc tả |
| AC-SRET-10 / TC-SRET-10 | Giao hàng | Chọn cha/con khi nguồn chưa có | Không lọc giả; mapping chờ nghiệm thu | Phụ thuộc |
| AC-SRET-11 / TC-SRET-11 | Nhân viên | Nhân viên nghỉ có lịch sử, lọc hai vai trò | Giữ nhân viên nghỉ có nhãn; hai bộ độc lập | Đặc tả |
| AC-SRET-12 / TC-SRET-12 | Tìm nhanh | Nhập mã phiếu trả | Chỉ trả kết quả phù hợp | Đặc tả |
| AC-SRET-13 / TC-SRET-13 | Tìm nâng cao | Nhập hàng và khách không dấu | AND giữa trường, OR nội trường, không nhân dòng | Đặc tả |
| AC-SRET-14 / TC-SRET-14 | Thu gọn | Điền ghi chú rồi thu gọn | Giữ điều kiện | Đặc tả |
| AC-SRET-15 / TC-SRET-15 | Empty/error | Không kết quả và lỗi tải lần lượt | Phân biệt hai trạng thái, không giả số liệu | Đề xuất kỹ thuật |
| AC-SRET-16 / TC-SRET-16 | Tab | Mở chi tiết | Đúng 2 tab; không tái mở lịch sử tài chính Hóa đơn | Đặc tả |
| AC-SRET-17 / TC-SRET-17 | Quyền link | Người dùng không có quyền đối tượng | Không truy cập/rò dữ liệu đích | Phụ thuộc |
| AC-SRET-18 / TC-SRET-18 | Ghi chú | Có quyền sửa ghi chú | Audit; không thay tiền/kho | Phụ thuộc |
| AC-SRET-19 / TC-SRET-19 | Lịch sử | Có nhiều chứng từ | Chỉ đọc; số thực chi hợp lệ, không sửa lịch sử | Phụ thuộc |
| AC-SRET-20 / TC-SRET-20 | Nguồn | Tạo luồng theo hóa đơn không có nguồn | Chặn | Phụ thuộc |
| AC-SRET-21 / TC-SRET-21 | Trả nhiều | Bán 10, đã trả 7, yêu cầu 4 | Chặn; tối đa 3 | Phụ thuộc |
| AC-SRET-22 / TC-SRET-22 | Dòng cùng SKU | Hai dòng nguồn cùng SKU giá khác | Kiểm cap và giá theo từng dòng nguồn | Phụ thuộc |
| AC-SRET-23 / TC-SRET-23 | Quy đổi | Bán theo hộp có hệ số lịch sử khác hiện tại | Dùng hệ số nguồn | Phụ thuộc |
| AC-SRET-24 / TC-SRET-24 | Giá trả | Giá gốc ròng 250k, giá hiện tại 300k | Trả theo 250k, không reprice | Phụ thuộc |
| AC-SRET-25 / TC-SRET-25 | Làm tròn | Dòng 3 đơn vị tổng 100đ, trả 3 lần | Tổng không vượt 100đ, lần cuối khớp dư | Phụ thuộc |
| AC-SRET-26 / TC-SRET-26 | Hàng giá 0 | Trả hàng tặng hợp lệ | Giá trị trả 0, lượng kiểm riêng | Phụ thuộc |
| AC-SRET-27 / TC-SRET-27 | Nháp/chưa nhận | Lập phiếu, chưa nhận | Không tăng kho | Phụ thuộc |
| AC-SRET-28 / TC-SRET-28 | Nhận đủ điều kiện | Đã xuất 5, nhận hợp lệ 2 | Chỉ tăng 2 đúng một lần | Phụ thuộc |
| AC-SRET-29 / TC-SRET-29 | Chưa xuất | Hàng giao chưa xuất kho, yêu cầu trả | Không cộng kho | Phụ thuộc |
| AC-SRET-30 / TC-SRET-30 | Hàng hỏng | Khách trả hàng đã mở | Không tự đưa vào tồn bán được | Phụ thuộc |
| AC-SRET-31 / TC-SRET-31 | Cost | Giá bán 250k, cost lịch sử 150k | Nhập lại cost 150k; giữ lịch sử, cập nhật bình quân nếu hợp lệ | Phụ thuộc |
| AC-SRET-32 / TC-SRET-32 | Cost thiếu | Không có snapshot xuất hoặc tồn âm | Không dùng giá bán/0 thay; chờ rule | Phụ thuộc |
| AC-SRET-33 / TC-SRET-33 | Giá bán/nhập cuối | Hoàn thành restock | Không đổi giá bán/giá nhập cuối | Phụ thuộc |
| AC-SRET-34 / TC-SRET-34 | Cấn nợ | Hóa đơn 1m, thu700k, trả400k | Cấn nợ300k, nghĩa vụ hoàn100k; không cấn hóa đơn khác | Phụ thuộc |
| AC-SRET-35 / TC-SRET-35 | Hoàn tiền | Nghĩa vụ100k, chi50k | Chỉ ghi phiếu chi50k, còn nghĩa vụ50k | Phụ thuộc |
| AC-SRET-36 / TC-SRET-36 | Cap tiền | Yêu cầu hoàn vượt thực thu còn khả dụng | Chặn, không tạo phiếu chi | Phụ thuộc |
| AC-SRET-37 / TC-SRET-37 | Doanh thu | Cấn300k và chi100k tiền hàng đủ điều kiện | Giảm doanh thu 100k đúng một lần | Phụ thuộc |
| AC-SRET-38 / TC-SRET-38 | COD/phí | Có phí thu hộ hoặc COD chưa thu | Không hoàn tự động, không tính doanh thu sai | Phụ thuộc |
| AC-SRET-39 / TC-SRET-39 | Cạnh tranh | Hai request cùng trả phần còn lại | Không vượt cap, không restock/chi trùng | Phụ thuộc |
| AC-SRET-40 / TC-SRET-40 | Sao chép | Sao chép phiếu đã hoàn | Không sao chép tài chính, kiểm cap mới | Phụ thuộc |
| AC-SRET-41 / TC-SRET-41 | Hủy hoàn thành | Bấm hủy phiếu đã trả | Không bật khi chưa chốt reversal | Phụ thuộc |
| AC-SRET-42 / TC-SRET-42 | Xuất | Chọn trên 2 trang; lần khác không chọn | Xuất đúng selection hoặc toàn tập lọc, đúng quyền | Đặc tả |
| AC-SRET-43 / TC-SRET-43 | In | In chứng từ | Không ghi nhận tài chính mới, mẫu chưa chốt | Phụ thuộc |
| AC-SRET-44 / TC-SRET-44 | Giá nhập lại | Giá trên ảnh bằng giá trả | Không tự dùng làm cost; công thức UI Pending | Phụ thuộc |
| AC-SRET-45 / TC-SRET-45 | Phân quyền | Người xem không có quyền hoàn tiền/xem cost | Không thao tác hoặc lộ cost qua API/export | Phụ thuộc |

[Đặc tả](../../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [BR](../../../04-business-rules/sales-return-rules.md)

## RET-002 — 12 cặp AC/TC bổ sung (thiết kế, chưa chạy)

| AC / TC | Given | When | Then | Căn cứ/trạng thái |
|---|---|---|---|---|
| AC-SRET-46 / TC-SRET-46 | Danh sách | + Trả hàng | Mở modal chọn hóa đơn | Xác nhận |
| AC-SRET-47 / TC-SRET-47 | Modal | Chọn nguồn hợp lệ | Tab Trả hàng chứa hàng và khách nguồn, không post | Xác nhận luồng; D54/64 |
| AC-SRET-48 / TC-SRET-48 | Dòng mua 8, chưa trả | Nhập 9 hoặc số âm | Chặn vượt cap/âm; không post | D47–49; validation đề xuất |
| AC-SRET-49 / TC-SRET-49 | Mua 8, đã trả 3 | Nhập 6 | Không vượt 5 còn lại; kiểm lại khi commit | D48/70; gate kỹ thuật |
| AC-SRET-50 / TC-SRET-50 | Lượng đang chọn 16, tổng 759k, không phí | Xem tổng | Hiển thị 759k theo mẫu, không suy ra thực chi | Ảnh 4; quan sát |
| AC-SRET-51 / TC-SRET-51 | Tổng trả 759k | F7 thêm hàng 39k | Hàng mua riêng; chênh UI 720k; không ghi nhận hàng đổi khi gate còn mở | Ảnh 5 (giao dịch đổi hàng riêng); Pending ledger |
| AC-SRET-52 / TC-SRET-52 | Giá mua lớn/bằng/nhỏ hơn giá trả | Thử hoàn tất đổi hàng | Không thực hiện commit khi chưa chốt netting hai chiều | Pending gate |
| AC-SRET-53 / TC-SRET-53 | Modal chọn nguồn | Bấm Trả nhanh | Không tạo giao dịch khi chưa đặc tả | Xác nhận Pending |
| AC-SRET-54 / TC-SRET-54 | Phiếu ghi nhận thành công | Print | In không phát sinh kho hoặc tiền mới | Xác nhận + D70/76; ảnh 6 là ví dụ in độc lập |
| AC-SRET-55 / TC-SRET-55 | Phiếu ghi nhận thành công | Cancel print | Phiếu vẫn hoàn tất; không rollback hoặc post thêm | Xác nhận trực tiếp |
| AC-SRET-56 / TC-SRET-56 | Ghi nhận thất bại | Retry | Không giả thành công; giữ dữ liệu, kiểm trùng | Đề xuất kỹ thuật/Pending |
| AC-SRET-57 / TC-SRET-57 | UI có Thẻ/Ví hoặc tiền đã nhập chưa thực chi | Thử hoàn | Không bật ngoài cash/bank; không tạo phiếu chi khi chưa thực hoàn | D62–64; gate xác nhận tiền |

[RET-002](../../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).

## Phạm vi kiểm chặng 174

Theo DEC-174-001/002/003 (ADR 0024), phần gate cũ ở AC-SRET-51/52/53 được thay bằng hợp đồng đã duyệt. AC-SRET-51: phiếu trả 759.000 và hóa đơn mới 39.000 (nguồn đã thu đủ, không nợ) → bù 39.000, chỉ chi 720.000 khi Admin xác nhận, không tạo thu giả; lỗi một vế rollback. AC-SRET-52: bù theo thứ tự cấn nợ cũ, bù hóa đơn mới; phần còn thiếu/đủ/dư tương ứng đúng một PT/không phiếu tiền/một PC thực chi; Staff phải thu đủ và không được tự hoàn tiền dư. AC-SRET-53: Admin Trả nhanh không hóa đơn, nhập giá hoàn và lý do bắt buộc; nhận tốt theo giá vốn hiện tại, hỏng không nhập tồn bán; không cấn nợ. Staff bị chặn trực tiếp. Kiểm test thực trước khi đề nghị nghiệm thu.
