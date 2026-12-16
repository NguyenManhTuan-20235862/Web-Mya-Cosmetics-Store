# SCR-REPORT-004 — Báo cáo hàng hóa

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn | 05/12/2026 | MOD-REPORT**

125 đề xuất và 6 phương án CONFIRMED; 7 ảnh OBSERVED; 16 ảnh thiếu PENDING. Bán hàng chốt UI; 4 mối quan tâm khác chốt nguyên tắc, không kích hoạt dựa vào đặc tả này nếu chưa đủ hợp đồng. Chưa triển khai, chưa nghiệm thu production.

## 1. Cấu trúc và điều hướng

Menu Báo cáo → Hàng hóa. Sidebar lọc cuộn/thu gọn dùng chung, vùng kết quả bên phải. Biểu đồ mặc định, Bán hàng mặc định, Tuần này. Report mode thêm Xuất tất cả, hướng dọc/ngang và Gộp theo nhóm hàng. Không banner, kênh bán, đối tác giao hàng, bộ lọc chi nhánh. Header chi nhánh tham chiếu chỉ thông tin; không thêm bộ lọc bảng giá chỉ vì ảnh có dòng Bảng giá: Tất cả.

| Mối quan tâm | Trạng thái |
|---|---|
| Bán hàng | UI đã quan sát, hai mode |
| Lợi nhuận | Nguyên tắc confirmed; UI Pending |
| Giá trị kho | Nguyên tắc confirmed; UI Pending |
| Xuất nhập tồn | Nguyên tắc confirmed; UI Pending |
| Xuất nhập tồn chi tiết | Nguyên tắc confirmed; UI Pending |

## 2. Bộ lọc, gộp và trạng thái

| Control | Mặc định / Hành vi |
|---|---|
| Kiểu hiển thị | Biểu đồ; chuyển Báo cáo giữ điều kiện tương thích |
| Mối quan tâm | Bán hàng, các mục khác có gate |
| Thời gian | Tuần này (thứ Hai–Chủ nhật), tùy chỉnh; Date Filter chung, VN UTC+7 |
| Hàng hóa | Mã/tên/SKU, không phân biệt hoa thường/dấu |
| Loại hàng | Chưa có ảnh dropdown, Pending |
| Nhóm hàng | Tất cả; cây nhóm, tìm, multi-select, mở nhóm con, chọn tất cả, Áp dụng |
| Gộp cùng loại | Off; Product ID, không gộp theo tên |
| Gộp theo nhóm | Off; chỉ Report mode Bán hàng đã quan sát; bật đồng thời được |
| Hướng hiển thị | Dọc mặc định, Ngang trong report |

Chọn cha gồm con. OR trong nhóm, AND giữa các nhóm. Chưa phân nhóm là bucket riêng. Lọc và group không được nhân dòng. Group representative và factor lịch sử thiếu còn Pending. Không cộng số lượng không tương thích; tổng tiền không đổi. Khi điều kiện không hợp lệ, báo lỗi validation; Loading/Empty/Error/Forbidden không hiển thị dữ liệu cũ như kết quả mới.

## 3. Bán hàng — Biểu đồ

Hai thanh ngang xếp theo chiều dọc: Top10 doanh thu thuần trên, Top10 SL bán ròng dưới. Mỗi chart xếp riêng giảm dần, tie mã/ID ổn định, tối đa 10, không pad 0; trục zero và có thể âm; tooltip tên, giá trị thật, mã/đơn vị khi cần, không làm lộ trường không quyền. Thay filter/gộp cập nhật cả hai. Không export riêng chart. Khi thiếu quy đổi so sánh, không đưa kết quả xếp hạng giả. Sử dụng cùng engine với Dashboard nhưng basis khác (giao dịch vs thực thu).

## 4. Bán hàng — Báo cáo

Tiêu đề Báo cáo bán hàng theo hàng hóa, ngày lập, kỳ lọc, ghi chú đã phân bổ giảm giá hóa đơn/phiếu trả. 7 cột: Mã hàng, Tên hàng, SL Bán, Doanh thu, SL Trả, Giá trị trả, Doanh thu thuần. Bổ sung đơn vị nếu cần. Dòng tổng: số mặt hàng phân biệt, SL bán/trả, doanh thu, giá trị trả âm, DT thuần; toàn tập lọc không giới hạn Top10. Mã hàng liên kết theo quyền; hành vi thật Pending. Viewer phân trang, zoom, dọc/ngang; xuất toàn tập theo snapshot.

| Mã | SL bán | Doanh thu | SL trả | Giá trị trả | DT thuần |
|---|---:|---:|---:|---:|---:|
| MP00076 | 43 | 2.860.900 | 1 | -67.000 | 2.793.900 |
| MP00086 | 35 | 1.785.000 | 1 | -51.000 | 1.734.000 |
| MP00064 | 30 | 2.026.400 | 11 | -748.000 | 1.278.400 |
| MP00069 | 36 | 1.656.000 | 11 | -506.000 | 1.150.000 |
| MP00077 | 25 | 975.000 | 1 | -39.000 | 936.000 |
| MP00085 | 25 | 950.000 | 1 | -38.000 | 912.000 |
| MP00073 | 21 | 1.071.000 | 4 | -204.000 | 867.000 |
| Tổng 10 mặt hàng | 267 | 13.189.300 | 47 | -2.235.000 | 10.954.300 |

OBSERVED ảnh 7: chỉ 7 dòng đọc chính xác, 3 dòng không thấy. Tổng SL ròng 220. Top doanh thu MP00064: 1.278.400 (tooltip ảnh 3), SL ròng 19; MP00076: 42.

## 5. Nghiệp vụ và công thức

### Cơ sở ngày

Bán hàng theo ngày giao dịch bán/trả hợp lệ; thực thu Dashboard/BR-REV và REPORT-002 khác basis. Ngày Việt Nam, tuần thứ Hai–Chủ nhật. Không dùng ngày thanh toán thay cho ngày bán; mapping sự kiện và cutoff còn Pending.

### Tập dữ liệu

Phiếu đặt hàng, phiếu chưa đủ điều kiện, đã vô hiệu không tính; đọc sự kiện bán/trả từ nguồn canonical, không nhân theo payment, vận đơn hoặc nhóm hàng. Không tự mở RET-002 hay các posting chưa chốt.

### Doanh thu dòng

Dòng bán = giá trị lịch sử sau giảm dòng trừ phần giảm toàn hóa đơn phân bổ theo tỷ trọng giá trị sau giảm dòng. Tổng phân bổ bằng tổng giảm toàn phiếu. Rounding/zero denominator và snapshot thiếu giữ Pending; không trừ lần hai.

### Giá trị trả

Giá trị hàng trả lấy snapshot nghiệp vụ hợp lệ sau giảm giá phiếu trả; SL trả là lượng dương; hiển thị tiền trả âm. Không đồng nhất tiền thực hoàn, phí hoặc cấn nợ; không tính ship thu hộ. Hàng đổi tách bán thay thế và trả, không ghi trùng.

### Doanh thu và số lượng ròng

DT thuần = doanh thu bán + giá trị trả hiển thị âm; SL ròng = SL bán − SL trả. Chấp nhận âm do trả khác kỳ. Không mặc định giá trị thiếu bằng 0.

### Gộp SKU/Product

Không gộp theo tên; SKU/đơn vị bán riêng. Gộp Product ID, factor lịch sử, chỉ cộng lượng tương thích; giá trị tiền không đổi. Không xếp chung đơn vị không có cơ sở so sánh; cách xếp hạng tổng hợp còn Pending.

### Gộp nhóm

Lọc nhiều nhóm OR, nhóm cha gồm con, kết hợp các điều kiện AND. Một dòng chỉ tính một lần, nhóm trống vào Chưa phân nhóm; chọn nhóm đại diện đa nhóm và lịch sử phân loại Pending.

### Top10 và bảng

Hai chart riêng sắp xếp giảm dần, tie mã/ID ổn định, tối đa 10; bảng toàn tập sắp xếp DT thuần giảm dần. Tổng tính trên toàn bộ tập lọc, không phụ thuộc page hay Top10. Tổng số lượng không gộp sai đơn vị.

### Lợi nhuận

Giá vốn ròng = giá vốn xuất bán lịch sử − giá vốn hoàn nhập đủ điều kiện; LN gộp = DT thuần giao dịch − giá vốn ròng; tỷ suất chỉ khi DT thuần dương và đủ dữ liệu. Match cùng tập dòng; mốc bán khác mốc xuất và cost thiếu/âm là gate. Không lấy giá vốn hiện tại hoặc tiền chi.

### Giá trị kho

As-of tồn thực tế vật lý × giá vốn hợp lệ as-of, theo phương pháp kho hiện hành; còn tồn của hàng inactive tính vào. Không nhân tồn theo các đơn vị quy đổi. Tồn âm/thiếu cost/giá trị tổng thiếu giữ cảnh báo, chưa chốt chính sách định giá.

### Xuất nhập tồn

Tồn đầu ngay trước kỳ, nhập = tổng tăng hợp lệ, xuất = độ lớn tổng giảm hợp lệ, cuối = đầu + nhập − xuất. Nguồn Inventory Ledger; không tính lại từ trạng thái chứng từ hiện tại. Không có biến động từ đặt hàng, phiếu tạm hay thanh toán; kiểm kho chỉ delta.

### Chi tiết kho

Thứ tự sự kiện thời gian ổn định theo ledger; mã nguồn, tăng/giảm, tồn sau; đảo/hủy chỉ đọc bút toán hợp lệ, không xóa lịch sử; đối soát tổng hợp, thẻ kho cùng kỳ. Quy tắc DEL hiện hành: xuất khi Đã lấy hàng, hoàn khi thực nhận đủ điều kiện; không trừ thêm ở giao thành công.

Ví dụ phân bổ: hai dòng sau giảm dòng 200.000 và 300.000; giảm toàn phiếu 50.000 → phân bổ 20.000 và 30.000 → doanh thu 180.000 và 270.000; tổng 450.000. Trả kỳ sau không dồn về kỳ bán mặc định. Không dùng thực thu làm doanh thu để trừ giá vốn giao dịch khác cơ sở.

Ví dụ ledger: đầu 100, nhập 50, xuất bán 20, khách trả nhập 5, trả NCC 10, kiểm kho giảm 10 → tổng nhập 55, tổng xuất 40, cuối 115. Đây là ví dụ thiết kế, không phải dữ liệu từ ảnh.

## 6. Bốn mối quan tâm nguyên tắc

Lợi nhuận: đề xuất chỉ số SL bán/trả, DT thuần, giá vốn xuất/hoàn, ròng, LN gộp, tỷ suất; không xác nhận cột UI thực tế. Giá trị kho: đề xuất mã/tên/ĐVT cơ sở/tồn/cost/giá trị as-of. Xuất nhập tồn: đề xuất đầu/nhập/xuất/cuối theo SKU vật lý. Chi tiết: đề xuất thời gian, mã chứng từ, loại, nhập, xuất, tồn sau; điều hướng có quyền. Tất cả layout, mode tương thích, bộ lọc thời gian/as-of và behavior chưa quan sát giữ Pending.

## 7. Xuất, phân quyền và dependency

Snapshot chung cho viewer/in/export; PDF/Excel, Excel ô số; export chỉ Report mode, audit dữ liệu nhạy cảm, quyền xem/xuất/in và field-level backend. Không rò thông tin qua tooltip, export, tổng hoặc drilldown; request export lặp được chống trùng; mẫu file/ma trận quyền Pending.

Không phát sinh chứng từ, thay tồn, giá vốn, công nợ, cash hoặc sửa nguồn. Giữ các gate kỹ thuật hiện có; lỗi, không quyền, rỗng, đang tải và N/A phân biệt rõ.

Không thêm quyền sửa nguồn, không deploy. Ma trận quyền, API, hiệu năng, timezone cutoff chi tiết, xuất mẫu, rounding, cost snapshot thiếu/âm, mapping RET/DEL, phân loại đa nhóm, so sánh lượng khác đơn vị chưa đóng. Các mã đề xuất tài liệu không phải API contract đã duyệt.

## 8. Traceability

- [Quyết định 125+6](../../../07-management/decisions/report-goods-decisions-v1.0.md)
- [Reference 7 ảnh / 16 Pending](../../../01-reference-analysis/bao-cao/hang-hoa/reference-notes.md)
- [Feature](../../../03-feature-specs/bao-cao/report-goods-features.md)
- [Business Rules](../../../04-business-rules/report-goods-rules.md)
- [Flow](../../../05-user-flows/bao-cao/report-goods-flow.md)
- [AC/TC](../../../06-testing/bao-cao/report-goods-ac-tc.md)
- [Integration](../../../07-management/integrations/report-goods-integration-register.md)
