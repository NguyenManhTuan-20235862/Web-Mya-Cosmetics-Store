# SCR-REPORT-006 — Báo cáo nhà cung cấp

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**v1.0 — Functional Baseline giới hạn — CONFIRMED — 05/12/2026.** Người dùng xác nhận toàn bộ 72 đề xuất và giữ tất cả ảnh còn thiếu Pending. 3 ảnh tham chiếu; 11 REM Pending; chốt UI Nhập hàng theo ảnh, chỉ chốt nguyên tắc Công nợ và Hàng nhập theo NCC. Không sửa ứng dụng, chưa chạy test ứng dụng, chưa deploy.

## 1. Quan sát từ ảnh (OBSERVED)

| Ảnh | Nội dung |
|---|---|
| 1 — 071629 | Màn Báo cáo nhà cung cấp, tab Biểu đồ, Mối quan tâm Nhập hàng, Tuần này, Tùy chỉnh, tìm NCC theo mã/tên/điện thoại. Biểu đồ thanh ngang Top 10 nhà cung cấp nhập hàng nhiều nhất (đã trừ trả hàng), 3 thanh. |
| 2 — 071635 | Dropdown Mối quan tâm: Nhập hàng, Công nợ, Hàng nhập theo NCC. Không thấy giao diện hai mục sau. |
| 3 — 071702 | Tab Báo cáo; Xuất tất cả; Hiển thị dọc; viewer; ngày lập 05/12/2026 14:16; kỳ 30/11–05/12/2026; Chi nhánh trung tâm. Cột mã NCC, tên NCC, giá trị nhập, giá trị trả, giá trị (thuần); dấu + cạnh mã; chưa quan sát khi mở. |

### Đối soát mẫu (không phải dữ liệu hệ thống mới)

| Mã | Nhà cung cấp | Giá trị nhập | Giá trị trả | Giá trị thuần |
|---|---|---:|---:|---:|
| NCC0005 | Cửa hàng Đại Việt | 5.558.000 | 0 | 5.558.000 |
| NCC0002 | Công ty Hoàng Gia | 4.353.000 | 0 | 4.353.000 |
| NCC0004 | Đại lý Hồng Phúc | 3.298.000 | 0 | 3.298.000 |
| SL NCC: 3 | Tổng | 13.209.000 | 0 | 13.209.000 |

Ảnh không cho biết quy tắc dấu của giá trị trả khi khác 0; trình bày dương là đề xuất. Giá trị biểu đồ lấy từ bảng, không đọc số xấp xỉ theo chiều dài thanh.

## 2. 72 quyết định CONFIRMED (RSUP-D001–072)

### Phạm vi và bố cục

01. Màn hình Báo cáo > Nhà cung cấp (SCR-REPORT-006), chỉ đọc.
02. Hai kiểu hiển thị Biểu đồ/Báo cáo; mặc định Biểu đồ.
03. Mối quan tâm mặc định Nhập hàng; ba lựa chọn Nhập hàng, Công nợ, Hàng nhập theo NCC.
04. Giữ bộ lọc chung khi đổi kiểu hiển thị.
05. Dùng FT-COMMON-005 và FT-COMMON-006; không tạo engine riêng.
06. Không có bộ lọc chi nhánh; tiêu đề báo cáo ghi tên shop.
07. Không thêm lọc nhóm NCC vào báo cáo hiện tại; không xóa nhóm NCC của module Mua hàng.
08. Không bổ sung quảng cáo, gói dịch vụ hay menu ngoài phạm vi.
09. Chỉ chốt UI Nhập hàng theo ảnh; hai mối quan tâm còn lại có nghiệp vụ đề xuất, giao diện Pending.

### Bộ lọc và kỳ báo cáo

10. Mặc định Tuần này, theo thứ Hai–Chủ nhật, đến thời điểm hiện tại nếu kỳ chưa kết thúc.
11. Dùng preset ngày chung gồm Hôm nay, Hôm qua, 7 ngày qua, Tuần này, Tuần trước, Tháng này, Tháng trước, Toàn thời gian và Tùy chỉnh; các preset chưa thấy trong ảnh là đề xuất.
12. Khoảng tùy chỉnh gồm từ ngày/đến ngày; bắt buộc thứ tự hợp lệ.
13. Theo múi giờ shop Việt Nam, bao gồm ngày đầu và ngày cuối; thực thi khoảng nửa mở theo timestamp.
14. Tìm NCC theo mã, tên, điện thoại, không phân biệt hoa thường và dấu tiếng Việt ở tên.
15. Cho chọn nhiều NCC theo ID; không chọn nghĩa là tất cả trong quyền.
16. Cho tìm cả NCC ngừng hoạt động để xem giao dịch lịch sử.
17. Kết hợp điều kiện khác nhau bằng AND; nhiều NCC là OR.
18. Đổi lọc tải lại, reset trang báo cáo; giữ dữ liệu cũ chỉ khi gắn nhãn rõ nếu lỗi.

### Biểu đồ và bảng Nhập hàng

19. Biểu đồ thanh ngang Top 10 theo giá trị nhập thuần, không theo số lượng hoặc tiền đã chi.
20. Sắp giảm dần, hòa theo mã NCC/ID ổn định.
21. Có dưới 10 NCC chỉ hiển thị số thực có, không thêm dòng giả.
22. Cho hiển thị NCC chỉ phát sinh trả hàng và giá trị thuần âm; trục zero rõ ràng.
23. Hover/focus hiển thị mã, tên, giá trị nhập, trả, thuần chính xác bằng VND.
24. Biểu đồ và bảng dùng một tập dữ liệu nhất quán.
25. Bảng có 5 cột: mã NCC, tên NCC, giá trị nhập, giá trị trả, giá trị thuần.
26. Hàng tổng ghi số NCC distinct có phát sinh hợp lệ và tổng tiền toàn tập lọc, không chỉ Top 10 hoặc trang.
27. Mã NCC liên kết hồ sơ theo quyền; dấu + mở chi tiết nhập/trả theo NCC, trường chi tiết chính xác Pending.

### Công thức và nguồn Nhập hàng

28. Giá trị nhập dùng phiếu nhập đã hoàn thành, sau giảm dòng và giảm toàn phiếu theo BR-IMP2-19/20 và SUP-R30.
29. Giá trị trả dùng phiếu trả hàng nhập đã hoàn thành theo BR-RET-46; không dùng tiền NCC thực hoàn.
30. Hiển thị giá trị trả dương, có chú thích; giá trị thuần = nhập − trả.
31. Ghi nhận nhập theo ngày nghiệp vụ phiếu nhập hợp lệ và trả theo ngày nghiệp vụ phiếu trả hợp lệ; không kéo trả về kỳ nhập gốc; mapping cutoff kỹ thuật Pending.
32. Loại phiếu tạm, bị hủy/vô hiệu; nếu có reversal hợp lệ chỉ đọc nguồn canonical; hủy hoàn thành đang Pending.
33. Không lọc giá trị nhập theo ngày thanh toán; trả NCC một phần hoặc toàn bộ không làm đổi giá trị nhập.
34. Cấn công nợ, điều chỉnh và chiết khấu thanh toán NCC không làm đổi tổng mua, tổng trả hay giá vốn lịch sử.
35. Không dùng tồn × giá vốn hiện tại hoặc giá bán để tính giá trị nhập; không coi thiếu snapshot bằng 0.
36. Mỗi chứng từ hợp lệ tính một lần theo ID, không nhân bản qua join dòng hàng, thanh toán hay nhóm.

### Công nợ nhà cung cấp

37. Dùng Supplier Debt Ledger duy nhất, không cộng trực tiếp từ phiếu chi và nghĩa vụ một lần nữa.
38. Nợ đầu kỳ = số dư hợp lệ ngay trước thời điểm bắt đầu kỳ.
39. Tăng nợ gồm nhập hoàn thành và điều chỉnh tăng hợp lệ; giảm nợ gồm thanh toán, trả hàng và điều chỉnh/chiết khấu giảm theo ledger.
40. Giảm nợ biểu diễn độ lớn dương; nợ cuối = đầu + tăng − giảm, giữ dấu của số dư.
41. Khi trả hàng có hoàn tiền, đọc các bút toán −R và +F của BR-RET; cấn nợ ròng −O, không trừ R và O thêm lần nữa.
42. Không tính phân bổ thanh toán như một lần giảm nợ thứ hai; voucher chỉ dùng đối soát.
43. Giữ NCC không hoạt động hoặc có số dư đầu/cuối khác 0 kể cả không phát sinh trong kỳ.
44. Đề xuất bảng mã/tên NCC, nợ đầu, tăng, giảm, nợ cuối; chứng từ chi tiết theo quyền; UI/biểu đồ chưa có ảnh giữ Pending.
45. Nợ âm, ứng trước, hoàn chưa đủ, mở số dư, hủy/reversal, khóa kỳ theo gate nguồn; không tự kích hoạt.

### Hàng nhập theo NCC

46. Đề xuất báo cáo chi tiết theo NCC × SKU × đơn vị giao dịch, chỉ đọc.
47. Nguồn là dòng phiếu nhập/trả hợp lệ; không dùng danh sách NCC gắn sản phẩm hiện tại thay cho giao dịch.
48. Cột đề xuất mã/tên NCC, mã/tên hàng, ĐVT, SL nhập, giá trị nhập, SL trả, giá trị trả, SL và giá trị ròng.
49. Giá trị dòng nhập sau phân bổ giảm toàn phiếu lấy snapshot nguồn; giá trả ròng theo dòng nhập gốc.
50. SL trả dương, SL ròng = SL nhập − SL trả; âm hợp lệ do lệch kỳ.
51. Dùng factor snapshot để quy về đơn vị cơ bản khi cần; không cộng đơn vị không tương thích hoặc trùng tồn vật lý.
52. Hàng tặng có giá 0 vẫn tính số lượng hợp lệ; SKU inactive giữ lịch sử.
53. Tổng tiền chi tiết đối soát tổng Nhập hàng cùng bộ lọc và basis; không ép tổng số lượng khác đơn vị.
54. Bố cục nhóm, drilldown, bộ lọc bổ sung, biểu đồ và mặc định kiểu hiển thị của mục này để Pending.

### Viewer, xuất file và dữ liệu

55. Báo cáo dùng hướng dọc mặc định, cho ngang theo viewer chung; đổi hướng không đổi dữ liệu.
56. Header gồm tên báo cáo, tên shop, kỳ lọc, thời điểm lập; không hardcode ảnh mẫu.
57. Giữ chức năng phân trang, zoom, làm mới, tìm nội dung, fullscreen, in theo viewer chung.
58. Xuất tất cả chỉ ở kiểu Báo cáo; export Excel toàn tập đã lọc theo quyền, không chỉ trang hiện tại.
59. PDF/in theo snapshot preview; không phát sinh hoặc sửa phiếu; hủy in không thay dữ liệu.
60. Excel giữ dữ liệu tiền dạng số; mã NCC dạng text; bảo vệ dữ liệu nhập người dùng khỏi formula injection.
61. Thông tin filter, kỳ, thời điểm lập và basis rõ trong file; mẫu xuất chi tiết chính xác Pending.
62. Khi snapshot hết hạn hoặc quyền đổi, yêu cầu tải lại hoặc từ chối; không âm thầm đổi số.
63. Phân biệt không dữ liệu, dữ liệu bằng 0, thiếu nguồn N/A, lỗi tải, đang tải và không có quyền.

### Phân quyền, tích hợp và nghiệm thu

64. Tách quyền xem báo cáo nhập, công nợ, hàng nhập theo NCC; Staff chỉ có quyền được cấp, Admin theo chính sách hiện có.
65. Tách quyền xuất/in và mở chứng từ gốc; backend kiểm quyền trên mọi đường truy cập.
66. Không rò số tiền, thông tin liên hệ hoặc tổng dữ liệu không được phép qua tooltip, export hay drilldown.
67. Đề xuất audit truy cập/export nhạy cảm; mã quyền và thời hạn log Pending.
68. Không sửa kho, giá vốn, giá nhập cuối, công nợ, quỹ hoặc hồ sơ NCC từ báo cáo.
69. Đối chiếu với SUP-R30/31/32, BR-IMP2, BR-RET và BR-CASH; không thay baseline nguồn.
70. Kiểm mẫu ảnh: 5.558.000 + 4.353.000 + 3.298.000 = 13.209.000; trả 0; thuần 13.209.000; 3 NCC.
71. Kiểm trường hợp trả khác kỳ, phiếu tạm, trả nợ, cấn nợ, hàng tặng, quyền và tập lọc lớn; không coi test thiết kế là test thực thi.
72. Giữ API, schema, hiệu năng, export mẫu, UI thiếu và mọi gate nguồn Pending; chỉ chốt Functional Baseline sau khi duyệt.

## 3. Hợp đồng dữ liệu và luồng

- Đầu vào: mode, concern, kỳ, danh sách supplier ID, scope quyền. Chỉ lấy chứng từ đủ điều kiện theo nguồn.
- Nhập hàng: `I = Σ giá trị phải trả của phiếu nhập hoàn thành`; `R = Σ giá trị trả của phiếu trả hoàn thành`; `N = I − R`. Không trừ thực chi/chiết khấu thanh toán; không trừ giảm giá lần hai.
- Công nợ: ledger signed; `closing = opening + Σ delta`. Nếu tách cột, tăng = tổng delta dương và giảm = độ lớn tổng delta âm. Với trả hàng R, hoàn thực F, cấn O = R − F trong phạm vi nguồn cho phép, tổng delta = −R + F = −O. Ví dụ R=100.000, F=40.000, O=60.000: giảm ròng 60.000, không giảm 160.000.
- Hàng nhập theo NCC: theo dòng snapshot, gộp cùng NCC × SKU × unit; đảm bảo tổng giá trị đối soát. Không ép quy đổi không tương thích.
- Luồng: vào màn → lọc → đọc snapshot → biểu đồ/bảng → drilldown nếu quyền và đã chốt → xuất/in nếu quyền. Không có thao tác ghi nguồn.

## 4. Kiểm thử thiết kế (chưa chạy ứng dụng)

| ID | Given / When | Then |
|---|---|---|
| TC-RSUP-01 | 3 NCC như ảnh 3 | Tổng 13.209.000 và count 3 |
| TC-RSUP-02 | Nhập 100k, trả kỳ sau 30k | Kỳ đầu 100k, kỳ sau −30k |
| TC-RSUP-03 | Phiếu nhập tạm 100k | Không tính |
| TC-RSUP-04 | Phiếu hoàn thành 100k, đã trả 20k | Giá trị nhập 100k, nợ phát sinh ròng 80k |
| TC-RSUP-05 | Trả 100k, NCC thực hoàn 40k | Giá trị trả 100k, nợ ròng giảm 60k |
| TC-RSUP-06 | Điều chỉnh hoặc chiết khấu thanh toán giảm nợ | Không đổi giá trị nhập |
| TC-RSUP-07 | Một SKU tặng có giá nhập 0 | SL nhập tăng, giá trị 0 |
| TC-RSUP-08 | Phiếu nhập có nhiều payment | Tổng phiếu chỉ tính một lần |
| TC-RSUP-09 | Có 12 NCC | Chart tối đa 10, bảng/tổng đủ 12 |
| TC-RSUP-10 | NCC inactive có giao dịch | Vẫn có trong báo cáo lịch sử |
| TC-RSUP-11 | Thiếu snapshot hoặc quyền | N/A/lỗi hoặc từ chối; không giả 0 |
| TC-RSUP-12 | Xuất/In snapshot | Tổng và bộ lọc giống preview; không mutation |

## 5. Pending cần bổ sung

| ID | Hạng mục |
|---|---|
| REM-REPORT-065 | Dropdown các preset thời gian, tùy chỉnh |
| REM-REPORT-066 | Kết quả tìm/chọn NCC, chọn nhiều hay một |
| REM-REPORT-067 | Tooltip biểu đồ Nhập hàng, giá trị trả khác 0/âm |
| REM-REPORT-068 | Dấu + mở chi tiết NCC và link mã |
| REM-REPORT-069 | Biểu đồ Công nợ, nếu có |
| REM-REPORT-070 | Bảng Công nợ và filter |
| REM-REPORT-071 | Chi tiết công nợ theo NCC |
| REM-REPORT-072 | Biểu đồ Hàng nhập theo NCC, nếu có |
| REM-REPORT-073 | Bảng Hàng nhập theo NCC và filter/drilldown |
| REM-REPORT-074 | Dropdown hướng giấy, định dạng xuất/mẫu in |
| REM-REPORT-075 | Không có dữ liệu, loading/error và quyền thực tế |

## 6. Dependencies và phạm vi không thay đổi

- `supplier-rules.md`: SUP-R30/31/32; BR-RET addendum; giữ nhóm NCC nguồn, giữ chiết khấu thanh toán NCC (không phải chiết khấu thanh toán khách hàng đã loại).
- `purchase-receipt-create-rules.md`: BR-IMP2-19/20/21/27/28/30/31/33; snapshot giảm giá, thời điểm nghiệp vụ, cutoff và hủy.
- `purchase-return-rules.md`: BR-RET-36/39/46–52/55/59; cấn nợ, thực hoàn, nợ âm/reversal gate.
- `cashbook-rules.md`: BR-CASH-008/009/014; payment vs obligation, allocations và reversal.
- `FT-COMMON-005-report-viewer.md` và `FT-COMMON-006-report-chart.md`: snapshot/quyền, định dạng, export.
- `report-goods-rules.md`, `report-customer-rules.md`: chỉ tái sử dụng quy ước trình bày và aggregate, không áp basis doanh thu cho mua hàng.
- Technical Design (API/schema/partition/read consistency/permission matrix) chưa chốt. Không đổi trạng thái module nguồn hoặc khởi tạo dữ liệu.

**Tiến độ:** Báo cáo đã chốt 6/7 Functional Baseline giới hạn; còn Báo cáo nhân viên. Không có Báo cáo kênh bán hàng và Tài chính.

## 7. Điều kiện phát hành và truy vết

- Giữ nguyên nội dung 72 quyết định từ draft đã duyệt, kể cả các nội dung quy định Pending. D22 là giá trị thuần âm; D23 là hover/focus (đính chính số câu trong phần tóm tắt chat trước). D72 chỉ là gate, không tự đóng dependency.
- BR-IMP2-19/20, SUP-R30/31/32 và BR-RET-46/51 xác nhận cùng basis mua hàng; Addendum SUP xác nhận −R + F = −O; BR-CASH-008/009/014 tách dòng tiền, phân bổ và reversal. Giá trị phải trả phiếu nhập trước thanh toán không phải số nợ còn lại.
- Cột tăng/giảm công nợ theo dấu ledger: với trả R và hoàn thực F, giảm = R và tăng = F nếu tách gross movements; nợ ròng giảm O. Không bật nhánh âm/hoàn thiếu chưa được nguồn cho phép.
- Không kích hoạt UI Công nợ/Hàng nhập theo NCC trước khi đóng gate; không xóa nhóm NCC hoặc chiết khấu NCC đã chốt ở nguồn.

[Quyết định](../../../07-management/decisions/report-supplier-decisions-v1.0.md) · [Feature](../../../03-feature-specs/bao-cao/report-supplier-features.md) · [Business rules](../../../04-business-rules/report-supplier-rules.md) · [Flow](../../../05-user-flows/bao-cao/report-supplier-flow.md) · [AC/TC](../../../06-testing/bao-cao/report-supplier-ac-tc.md) · [Reference](../../../01-reference-analysis/bao-cao/nha-cung-cap/reference-notes.md) · [Integration](../../../07-management/integrations/report-supplier-integration-register.md) · [Final review](../../../07-management/reviews/reports/report-supplier-final-review-v1.0.md)

## Quyết định mở phạm vi 28/12/2026 — chặng 173

DEC-173-001/002 (ADR 0017 bổ sung) thắng các mô tả phạm vi và UI Pending cũ: chỉ Admin, Bảng/Hôm nay, Top 10 và xuất/in qua viewer chung. Nhập hàng, Công nợ, Hàng nhập theo NCC; phiếu nhập/trả độc lập với thanh toán. Không tự mở nghiệp vụ Pending khác.
