# Báo cáo nhân viên — Decision register v1.0

05/12/2026 — Người dùng xác nhận toàn bộ 76/76, ảnh thiếu Pending.

### A. Phạm vi và giao diện

01. **REMP-D001** — Dùng mã SCR-REPORT-007 trong MOD-REPORT; màn hình chỉ đọc.
02. **REMP-D002** — Giữ 3 mối quan tâm: Bán hàng, Lợi nhuận, Hàng bán theo nhân viên.
03. **REMP-D003** — Mặc định Biểu đồ, mối quan tâm Bán hàng.
04. **REMP-D004** — Cả ba mối quan tâm có Biểu đồ và Báo cáo về nguyên tắc; UI chưa quan sát giữ Pending.
05. **REMP-D005** — Dùng chung Report Viewer, Report Chart và cơ chế phân trang/in/xuất của báo cáo trước.
06. **REMP-D006** — Giữ bộ lọc khi đổi kiểu hiển thị hoặc mối quan tâm nếu vẫn tương thích; báo rõ điều kiện không còn áp dụng.
07. **REMP-D007** — Cho thu gọn/mở sidebar; không làm kênh bán, nhóm khách, chọn chi nhánh, quảng cáo.
08. **REMP-D008** — Không làm lương, hoa hồng, thưởng, chấm công, xếp loại hay chỉ tiêu nhân sự.

### B. Bộ lọc

09. **REMP-D009** — Mặc định Tuần này, thứ Hai đến Chủ nhật, kết quả thực tế chỉ đến hiện tại.
10. **REMP-D010** — Hỗ trợ Hôm nay, Hôm qua, 7 ngày qua, Tuần này, Tuần trước, Tháng này, Tháng trước, Năm nay, Năm trước, Tùy chỉnh theo component chung.
11. **REMP-D011** — Ngày giờ dùng Asia/Ho_Chi_Minh; khoảng ngày bao gồm ngày đầu/cuối, truy vấn [đầu ngày, đầu ngày kế tiếp).
12. **REMP-D012** — Không cho khoảng thời gian đảo ngược hoặc lọc tương lai như dữ liệu thực tế.
13. **REMP-D013** — Người bán chọn nhiều, tìm theo mã/tên; không chọn nghĩa là toàn bộ phạm vi được phép.
14. **REMP-D014** — Dropdown lịch sử có cả inactive, nhãn rõ; tài khoản shop và người bán không có tài khoản được tính nếu có giao dịch hợp lệ.
15. **REMP-D015** — AND giữa nhóm lọc, OR trong nhóm người bán; mỗi giao dịch chỉ tính một lần.
16. **REMP-D016** — Tải lại khi đổi lọc; khi request cũ về muộn không ghi đè kết quả mới.
17. **REMP-D017** — Báo cáo nhân viên mặc định theo ngày giao dịch bán/trả hợp lệ (không phải ngày thanh toán); ghi rõ basis trên màn hình, file và tooltip.
18. **REMP-D018** — Không thêm bộ lọc ngày thanh toán vào màn hình này trong phạm vi hiện tại; nếu cần thực thu dùng Báo cáo bán hàng theo basis tương ứng.

### C. Quy gán nhân viên và nguồn dữ liệu

19. **REMP-D019** — Nhóm theo Employee ID bất biến của người bán trên giao dịch; không nhóm theo tên.
20. **REMP-D020** — Người tạo, người bán, người thu tiền và người nhận trả là các vai trò khác nhau.
21. **REMP-D021** — Giá trị trả quy về người bán gốc trên hóa đơn liên kết hợp lệ; không quy về người nhận trả.
22. **REMP-D022** — Trả khác kỳ tính vào kỳ trả nhưng vẫn theo seller gốc.
23. **REMP-D023** — Không gán tùy tiện khi thiếu seller/không liên kết; nhóm Chưa xác định chỉ cho dữ liệu đã đủ điều kiện ghi nhận, đánh dấu chất lượng; mapping cuối Pending.
24. **REMP-D024** — Không bật loại trả nhanh/hoàn tiền/hàng đổi còn gate nguồn; dùng nguyên tắc baseline hiện có.
25. **REMP-D025** — Tên trùng giữ hai dòng theo ID; hiển thị mã để phân biệt khi cần.
26. **REMP-D026** — Hiển thị tên hiện hành nếu hồ sơ tồn tại, tên lịch sử trong chi tiết; không ghi lại snapshot.
27. **REMP-D027** — Khi sửa người bán hợp lệ theo nghiệp vụ nguồn, báo cáo đọc attribution canonical; chính sách hồi tố/as-of Pending.
28. **REMP-D028** — Chỉ lấy sự kiện bán/trả đủ điều kiện; loại phiếu đặt, phiếu tạm/chưa đủ điều kiện, chứng từ hủy khỏi báo cáo hiện hành theo canonical.
29. **REMP-D029** — Không nhân doanh thu theo payment, dòng vận đơn, lượt trả hay người thao tác; unique theo event/line ID.
30. **REMP-D030** — Nhân viên chỉ có giao dịch trả trong kỳ vẫn xuất hiện; nhân viên không có sự kiện không tạo dòng giả.

### D. Bán hàng

31. **REMP-D031** — Biểu đồ cột ngang Top 10 người bán theo doanh thu thuần giảm dần.
32. **REMP-D032** — Top 10 tối đa 10, không chèn nhân viên giả; đồng hạng sắp theo mã/ID ổn định.
33. **REMP-D033** — Giữ dữ liệu 0/âm có giao dịch, trục hỗ trợ âm; nếu không có dữ liệu hiển thị Empty.
34. **REMP-D034** — Hover hoặc focus hiện tên, mã khi cần, doanh thu thuần VND chính xác; nhãn ngắn không cắt giá trị.
35. **REMP-D035** — Bảng gồm Người bán, Doanh thu, Giá trị trả, Doanh thu thuần; mặc định sort thuần giảm dần.
36. **REMP-D036** — Dòng tổng SL người bán đếm ID phân biệt có sự kiện; nhóm chưa xác định nếu có hiển thị riêng, không tính thành nhân viên thật.
37. **REMP-D037** — Tổng tiền tính toàn tập được phép theo bộ lọc, không giới hạn Top 10 hay trang.
38. **REMP-D038** — Doanh thu bán lấy giá trị hàng bán lịch sử sau giảm dòng và giảm toàn hóa đơn, không gồm ship thu hộ.
39. **REMP-D039** — Giá trị trả lấy giá trị hàng trả lịch sử hợp lệ sau phân bổ, hiển thị âm; không đồng nhất với tiền hoàn hay phí trả.
40. **REMP-D040** — Doanh thu thuần = doanh thu + giá trị trả có dấu; không trừ hai lần.
41. **REMP-D041** — Không cộng tiền cọc, thu nợ, COD nhận hoặc phiếu thu vào doanh thu giao dịch đã ghi nhận.
42. **REMP-D042** — Đổi hàng tách sự kiện trả và bán thay thế đủ điều kiện; không lấy chênh lệch tiền làm doanh thu thay thế.
43. **REMP-D043** — Đối soát tổng với Báo cáo hàng hóa/khách hàng/bán hàng khi cùng kỳ, cùng cơ sở ngày và cùng tập sự kiện/quyền.
44. **REMP-D044** — Dấu + mở chi tiết từng người; cho mở nhiều dòng, chi tiết đối soát được dòng cha.
45. **REMP-D045** — Chi tiết đề xuất gồm mã giao dịch, ngày, loại, khách, giá trị bán/trả và thuần; mẫu UI thật Pending.
46. **REMP-D046** — Link chứng từ gốc theo quyền; không có quyền thì không mở/không lộ trường bị hạn chế.

### E. Lợi nhuận

47. **REMP-D047** — Chỉ tính lợi nhuận gộp hàng hóa, không phân bổ lương, chi phí vận hành hay toàn bộ phiếu chi.
48. **REMP-D048** — Giá vốn xuất bán lịch sử và hoàn nhập hợp lệ gắn cùng giao dịch và seller; không lấy giá vốn hiện tại.
49. **REMP-D049** — Giá vốn ròng = giá vốn xuất bán − giá vốn hoàn nhập đủ điều kiện.
50. **REMP-D050** — Lợi nhuận gộp = doanh thu thuần − giá vốn ròng trên cùng tập sự kiện.
51. **REMP-D051** — Tỷ suất = lợi nhuận gộp/doanh thu thuần × 100 khi doanh thu thuần dương và đủ cost; còn lại N/A.
52. **REMP-D052** — Chi phí/cost thiếu, âm chưa có chính sách hoặc không match sự kiện: đánh dấu chưa đủ dữ liệu; không gán 0, tổng LN không giả hoàn chỉnh.
53. **REMP-D053** — Không lấy tiền hoàn thực tế làm giá vốn hoàn nhập; không hoàn giá vốn hàng không thực nhập kho nếu chưa có nghiệp vụ nguồn.
54. **REMP-D054** — Biểu đồ đề xuất Top 10 theo lợi nhuận gộp có dấu; bảng đề xuất người bán, doanh thu thuần, giá vốn ròng, lợi nhuận gộp, tỷ suất.
55. **REMP-D055** — Tỷ suất tổng tính từ tổng LN/tổng DT thuần, không lấy trung bình tỷ suất từng người; UI thật và chi tiết Pending.

### F. Hàng bán theo nhân viên

56. **REMP-D056** — Nhóm theo Employee ID × SKU/đơn vị bán lịch sử, không gộp theo tên.
57. **REMP-D057** — Hiển thị SL bán, SL trả dương, SL thuần = bán − trả; giá trị bán, trả âm và thuần.
58. **REMP-D058** — Gắn khoản trả theo seller gốc và SKU/đơn vị của chứng từ liên kết.
59. **REMP-D059** — Phân bổ giảm toàn hóa đơn/phiếu trả theo hợp đồng hàng hóa; bảo toàn tổng và không trừ lại.
60. **REMP-D060** — Không cộng số lượng các đơn vị không tương thích; quy đổi lịch sử chỉ khi có factor hợp lệ.
61. **REMP-D061** — Bảng đề xuất nhóm người bán, mở danh sách SKU; cột mã, tên, ĐVT, SL bán/trả/thuần, DT bán/trả/thuần.
62. **REMP-D062** — Biểu đồ đề xuất Top 10 SKU theo doanh thu thuần trong phạm vi người bán đã lọc; không trộn hai đơn vị số và tiền.
63. **REMP-D063** — Đối soát giá trị dòng với bảng bán hàng theo nhân viên; UI/mẫu thật của chế độ này Pending.

### G. Viewer, xuất, quyền và an toàn

64. **REMP-D064** — Chỉ có Xuất tất cả trong chế độ Báo cáo, không xuất chart riêng.
65. **REMP-D065** — Xuất toàn bộ dữ liệu mối quan tâm và bộ lọc đã áp dụng, bao gồm chi tiết, không chỉ trang hiện tại.
66. **REMP-D066** — PDF, Excel, In dùng snapshot chung; ô số Excel kiểu numeric, không chứa công thức do dữ liệu người dùng tạo.
67. **REMP-D067** — Dùng viewer chung: hướng giấy dọc/ngang, phân trang, zoom, tìm, toàn màn hình theo baseline; layout và menu thực tế chưa quan sát giữ Pending.
68. **REMP-D068** — Header report ghi tên, kỳ, basis, thời điểm lập và bộ lọc; không cần chi nhánh cố định.
69. **REMP-D069** — Tách quyền xem báo cáo, doanh thu, giá vốn, lợi nhuận, in và xuất; không mặc định Staff có quyền xem người khác.
70. **REMP-D070** — Backend áp dụng scope trước aggregation, Top10, dropdown, detail, print và export; không rò tổng/tooltip.
71. **REMP-D071** — Nhân viên chỉ xem bản thân nếu được cấp scope đó; Admin theo quyền đã chốt; mã quyền và ma trận cuối Pending.
72. **REMP-D072** — Ghi audit export nhạy cảm (actor, thời điểm, scope, bộ lọc, kết quả), không log dữ liệu cá nhân thừa.
73. **REMP-D073** — Chống export trùng, kiểm quyền lúc tải, báo lỗi xuất độc lập với báo cáo đang xem.
74. **REMP-D074** — Loading, Empty, Error, Forbidden, thiếu dữ liệu/N/A tách biệt; 0 hợp lệ khác thiếu.
75. **REMP-D075** — Không ghi dữ liệu nguồn, không tạo hồ sơ báo cáo nghiệp vụ, không phát sinh tồn kho, giá vốn, công nợ, hóa đơn hay Sổ quỹ.
76. **REMP-D076** — Không đóng dependency cũ khi chốt màn hình; chưa code, test thực tế hay deploy.

Các mục D045, D054, D061–062 là phương án chức năng đã duyệt; mẫu UI thực tế chưa xác minh. Không chuyển các dependency kỹ thuật/nguồn sang Confirmed.
