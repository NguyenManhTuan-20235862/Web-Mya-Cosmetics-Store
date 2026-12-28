# SCR-REPORT-003 — Báo cáo đặt hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn · 05/12/2026 · MOD-REPORT**

100/100 quyết định được chủ dự án xác nhận. 5 ảnh tham chiếu, 11 ảnh thiếu Pending. Chỉ đặc tả Hàng hóa trong Mối quan tâm; không coi các lựa chọn chưa quan sát là đã làm. Không sửa mã nguồn, chưa chạy test ứng dụng, chưa deploy.

## 1. Mục tiêu và phạm vi
Thống kê nhu cầu đặt hàng theo hàng hóa trên các phiếu đã lưu, kể cả phiếu tạm và hoàn thành. Không phải báo cáo bán hàng, hàng tồn, số đang giữ hay tiền thực thu. Hai chế độ Biểu đồ/Báo cáo; không kênh bán, đối tác, chi nhánh, nhóm khách, không báo cáo tài chính. Các lựa chọn mối quan tâm khác và Loại hàng Pending.

## 2. Bố cục, trạng thái và điều hướng
Sidebar bên trái thu gọn/mở lại; nội dung bên phải dùng Chart hoặc Report Viewer. Mặc định Biểu đồ và Hàng hóa, gộp tắt. Report thêm hướng dọc/ngang và Xuất tất cả, gộp theo nhóm; chart không có export riêng. Chuyển view giữ filter chung. Không có dữ liệu hiển thị Empty; Loading, Error, Forbidden riêng; zero hợp lệ khác thiếu dữ liệu N/A. Các mã điều hướng đến chứng từ gốc nếu có quyền, báo cáo không chỉnh sửa nguồn.

## 3. Bộ lọc
| Trường | Mặc định | Hợp đồng |
|---|---|---|
| Mối quan tâm | Hàng hóa | Các lựa chọn khác Pending |
| Thời gian đặt | Tuần này | Ngày đặt; thứ Hai–Chủ nhật; dùng các preset Báo cáo bán hàng (Hôm nay, Hôm qua, 7 ngày qua, Tuần này/trước, Tháng này/trước, Năm nay/trước, tùy chỉnh). |
| Thời gian giao | Toàn thời gian | Ngày dự kiến giao; null được gồm khi toàn thời gian; khi chọn khoảng loại null; cho ngày dự kiến tương lai. |
| Trạng thái | Không chọn cụ thể | Canonical BOOK; nhiều lựa chọn; mặc định không hủy; chọn hủy xem riêng không cộng nhu cầu. |
| Khách | Không chọn | Mã/tên/điện thoại, Khách lẻ. |
| Hàng | Không chọn | Mã SKU hoặc tên; chỉ dòng phù hợp. |
| Loại hàng | Pending | Không bật dropdown chưa có hợp đồng. |
| Nhóm hàng | Không chọn | Nhóm cha/con; không nhân bản dòng. |
| Nhân viên | Không chọn | Người nhận đặt, gồm inactive lịch sử; khác người tạo. |

Hai khoảng ngày AND, múi giờ Việt Nam. OR trong nhóm nhiều lựa chọn / AND giữa nhóm theo hợp đồng dùng chung. Khi đổi bộ lọc, tạo kết quả mới; không sửa nguồn. Validation biên thời gian và lịch sử as-of là chi tiết kỹ thuật Pending.

## 4. Biểu đồ
Top 10 hàng hóa được đặt nhiều nhất: thanh ngang, số lượng giảm dần, tie mã, tối đa 10, không bù dòng giả. Hover mã, tên, đơn vị, số lượng, giá trị (theo quyền). Gộp cùng loại làm đổi nhóm xếp hạng. Không cộng/trộn đơn vị không tương thích; phạm vi so sánh khác đơn vị cần đóng DEP-RBOOK-004 trước khi bật nhánh đó. Không xuất chart riêng.

## 5. Báo cáo
Header ngày lập, kỳ thống kê; title Báo cáo đặt hàng theo hàng hóa. Bốn cột mã, tên, SL đặt, giá trị; bổ sung đơn vị khi cần. Tổng số mặt hàng phân biệt theo cách gộp, SL theo đơn vị tương thích, giá trị toàn tập; không chỉ top10 hay trang hiện tại. Dấu + mở nhiều hàng, chi tiết phiếu/mã, khách, ngày, SL, giá, trạng thái, liên kết nguồn nếu có quyền. Chi tiết UI thật chưa xác minh.

| Mã hàng | Tên hàng (rút gọn) | SL đặt | Giá trị (VND) |
|---|---|---:|---:|
| MP00076 | Son Bóng Peripera | 3 | 201.000 |
| MP00064 | Chì Kẻ Mày Tfs | 2 | 136.000 |
| Tổng | 2 mặt hàng | 5 | 337.000 |

Ảnh 4 ghi ngày lập 05/12/2026 02:30, kỳ 30/11–05/12/2026. Không chứng minh công thức khi có giảm giá dòng; công thức dưới đây do chủ dự án duyệt. Không khẳng định cùng chứng từ với ví dụ trước.

## 6. Gộp hàng hóa
Không gộp: khóa nhóm SKU ID + đơn vị bán. Gộp cùng loại: Product ID, không tên, có thể gộp biến thể nếu đơn vị tương thích hoặc factor hợp lệ. Nếu không quy đổi, tách theo đơn vị, không tạo tổng SL sai; tổng tiền bất biến. Gộp nhóm: chỉ Report, nhóm Chưa phân nhóm cho hàng không nhóm, mỗi dòng đóng góp duy nhất. Hai checkbox đồng thời: Nhóm → Product → SKU → chi tiết. Nếu đa nhóm, mapping đại diện Pending; chưa có mapping không gán bừa hoặc nhân tiền. Không khôi phục nhóm khách.

## 7. Nguồn, công thức, ví dụ
Tập nguồn: phiếu đã lưu hợp lệ; dòng phiếu là grain, không join invoice/payment làm nhân bản. Tab chưa lưu không tính. Phiếu đã hoàn thành vẫn giữ số lượng đặt; không lấy số còn phải xử lý. Nếu xử lý từng phần có hợp đồng thì phân biệt hai chỉ số, chưa tự bật. Giá trị hàng đặt = Σ(SL đặt × giá bán sau giảm giá dòng), không trừ giảm toàn phiếu, snapshot giá/đơn vị lịch sử; không dùng giá hiện tại. Số liệu không phụ thuộc số tiền cọc/đã trả/còn phải thu. Phiếu đã hủy có thể kiểm tra lịch sử riêng, loại khỏi nhu cầu hợp lệ. Giá thiếu không coi 0; rounding theo hợp đồng nguồn, chưa chốt chi tiết.

Ví dụ minh họa: 3 × 67.000 + 2 × 68.000 = 337.000. Nếu giảm toàn phiếu 10% thì khách phải trả 303.300, nhưng giá trị đặt vẫn 337.000. Nếu hóa đơn chuyển đủ 5 hàng, báo cáo vẫn 5, không thành 0 hoặc 10. Đây là chỉ số nhu cầu theo kỳ, không phải chỉ số KH đặt chưa xử lý/khả dụng. Không tạo tồn, giữ kho, thẻ kho, giá vốn, doanh thu, công nợ, Sổ quỹ khi báo cáo.

## 8. Xuất, in, bảo mật
Chỉ ở Báo cáo: Xuất tất cả toàn tập có chi tiết, PDF, Excel, In; Excel số/tiền là numeric, đơn vị rõ. Viewer/chart/print/export cùng engine, file/in cùng snapshot đang xem. Không lưu báo cáo như chứng từ; chống double-click export, audit xuất dữ liệu nhạy cảm. Quyền xem/in/xuất riêng, giới hạn employee, kiểm server trước tổng hợp và drill-down; không mặc định Staff xem toàn shop. API, ma trận quyền, format, hiệu năng và cách xuất thật Pending.

## 9. Truy vết và nghiệm thu
- [reference-notes](../../../01-reference-analysis/bao-cao/dat-hang/reference-notes.md)
- [report-booking-decisions-v1.0](../../../07-management/decisions/report-booking-decisions-v1.0.md)
- [report-booking-features](../../../03-feature-specs/bao-cao/report-booking-features.md)
- [report-booking-rules](../../../04-business-rules/report-booking-rules.md)
- [report-booking-flow](../../../05-user-flows/bao-cao/report-booking-flow.md)
- [report-booking-ac-tc](../../../06-testing/bao-cao/report-booking-ac-tc.md)
- [report-booking-integration-register](../../../07-management/integrations/report-booking-integration-register.md)

Đặc tả chức năng được duyệt; chưa phải baseline kỹ thuật hay production-ready.

## Quyết định mở phạm vi 28/12/2026 — chặng 173

DEC-173-001/002 (ADR 0017 bổ sung) thắng các mô tả phạm vi và UI Pending cũ: chỉ Admin, Bảng/Hôm nay, Top 10 và xuất/in qua viewer chung. Hàng hóa: giá trị đặt trước giảm toàn phiếu; loại phiếu hủy; không nhân bản khi có hóa đơn. Không tự mở nghiệp vụ Pending khác.
