# SCR-REPORT-005 — Báo cáo khách hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn | 05/12/2026 | MOD-REPORT**

115 đề xuất + 6 phương án CONFIRMED; 3 ảnh OBSERVED; 15 nội dung PENDING. Chỉ UI Bán hàng chốt; ba mối quan tâm còn lại chốt nguyên tắc, chưa bật nếu chưa đủ hợp đồng/UI. Chưa triển khai hoặc nghiệm thu.

## 1. Phạm vi và bố cục

Menu Báo cáo → Khách hàng. Sidebar bên trái thu gọn/mở rộng; vùng kết quả bên phải. Hai mode Biểu đồ (mặc định) và Báo cáo; Mối quan tâm Bán hàng (mặc định), Lợi nhuận, Công nợ, Hàng bán theo khách. Ba mục cuối có gate UI/nguồn. Không nhóm khách hàng, kênh bán, đối tác giao hàng, bộ lọc chi nhánh, quảng cáo; không CRM, RFM, phân hạng, tích điểm. Thông tin cửa hàng trên báo cáo lấy cấu hình chung, không tạo phạm vi đa chi nhánh.

## 2. Bộ lọc và trạng thái

| Control | Hành vi |
|---|---|
| Kiểu hiển thị | Biểu đồ / Báo cáo; giữ lọc tương thích khi đổi |
| Mối quan tâm | Chọn một trong bốn mục, Bán hàng mặc định |
| Thời gian | Tuần này mặc định, thứ Hai–Chủ nhật, VN UTC+7, Date Filter chung, tùy chỉnh từ–đến hợp lệ |
| Khách hàng | Mã/tên/SĐT, không phân biệt hoa thường/dấu; trống = mọi đối tượng phù hợp; Khách lẻ chọn riêng |
| Hướng | Dọc mặc định; ngang trong Report mode |
| Xuất tất cả | Chỉ Report mode; toàn tập lọc |

Loading / Empty / Error / Forbidden tách biệt; không coi dữ liệu chưa xác định là 0. Dropdown thực tế, gợi ý tìm kiếm, mode/bộ lọc ba mục sau còn Pending.

## 3. Định danh và Top 10

Customer ID canonical; trùng tên khác ID là hai dòng, đổi tên không tách lịch sử; inactive vẫn tính giao dịch cũ. Khách lẻ là một bucket riêng, tính một đối tượng, không tạo hồ sơ giả; không link đến hồ sơ không có. Khách chỉ trả hàng trong kỳ vẫn xuất hiện; không có giao dịch hợp lệ thì không xuất hiện tại Bán hàng.

Biểu đồ thanh ngang: tiêu đề “Top 10 khách hàng mua nhiều nhất (đã trừ trả hàng)”. Sắp xếp doanh thu thuần giảm dần; đồng hạng theo mã/khóa ổn định. Tối đa 10, không pad dòng; giữ số 0/âm hợp lệ. Hover tên, mã (nếu có), số tiền chính xác, có quyền. Đổi lọc cập nhật chart; không có export riêng.

## 4. Báo cáo bán hàng theo khách hàng

Ngày lập, khoảng thời gian, thông tin shop; 5 cột: Mã KH, Khách hàng, Doanh thu, Giá trị trả, Doanh thu thuần. Dòng tổng số đối tượng và ba cột tiền trên toàn tập; không giới hạn Top10; mặc định xếp doanh thu thuần giảm dần. Mã KH là liên kết có quyền; click cụ thể Pending. Khách lẻ không điều hướng hồ sơ giả. Giá trị trả ở báo cáo khách hàng là độ lớn không âm; báo cáo bán hàng/hàng hóa hiển thị âm nhưng cùng phép tính.

### Fixture ảnh 3 — 30/11–05/12/2026

| Mã KH | Khách hàng | Doanh thu | Giá trị trả | Doanh thu thuần |
|---|---|---:|---:|---:|
| KH000001 | Nguyễn Văn Hải | 4.239.000 | 0 | 4.239.000 |
| KH000005 | Anh Giang - Kim Mã | 5.668.000 | 1.476.000 | 4.192.000 |
| KH000004 | Anh Hoàng - Sài Gòn | 2.979.000 | 759.000 | 2.220.000 |
| Khách lẻ | Khách lẻ | 303.300 | 0 | 303.300 |
| 4 đối tượng | Tổng | 13.189.300 | 2.235.000 | 10.954.300 |

Tổng khớp ảnh Báo cáo bán hàng và Báo cáo hàng hóa cùng kỳ. Không suy ra nguồn production đã đúng chỉ từ fixture.

## 5. Hợp đồng nghiệp vụ

Bán/trả theo ngày sự kiện giao dịch hợp lệ; Dashboard thực thu là basis khác. Không đếm đặt hàng, hóa đơn hủy hoặc chưa đủ điều kiện; dùng giá/discount snapshot lịch sử, phân bổ theo engine chung; không nhân dòng qua payment, vận đơn, đơn vị. Doanh thu thuần = doanh thu bán − độ lớn giá trị trả; không trừ số âm; giá trị hàng trả khác tiền hoàn thực tế, ship thu hộ không thuộc doanh thu hàng hóa. Hàng đổi tách sự kiện bán và trả hợp lệ, không ghi trùng; RET-002 Draft và các gate nguồn giữ nguyên. Cùng basis/filter/phạm vi thì đối soát REPORT-002/004; ngày posting, cutoff, rounding, allocation vẫn phụ thuộc hợp đồng nguồn. Không thay BR-REV.

## 6. Ba mối quan tâm nguyên tắc (UI Pending)

**Lợi nhuận:** cột đề xuất Mã KH, tên, doanh thu, giá trị trả, doanh thu thuần, giá vốn ròng, lợi nhuận gộp, tỷ suất. Giá vốn ròng = giá vốn bán lịch sử − giá vốn hoàn nhập hợp lệ. LN gộp = DT thuần − giá vốn ròng. Tỷ suất = LN gộp / DT thuần × 100% chỉ khi DT thuần > 0 và cost đủ. Âm hợp lệ; thiếu cost N/A/cảnh báo, không 0. Không lương, chi phí vận hành, LN ròng doanh nghiệp.

**Công nợ:** nguồn duy nhất Customer Debt Ledger. Cột đề xuất Mã KH, tên, nợ đầu kỳ, tăng, giảm, cuối kỳ. Đầu kỳ là dư ngay trước kỳ; cuối = đầu + tăng − giảm. Dư dương khách nợ, âm nghĩa vụ trả/bù trừ nếu thuộc ledger, 0 không dư. Có nợ đầu kỳ dù không giao dịch vẫn hiện. Chỉ lấy giao dịch hợp lệ: hóa đơn, trả, thanh toán, điều chỉnh; thanh toán linked cashbook/alloc chỉ một biến động; phân bổ không tạo thu mới; cọc/chưa phân bổ theo nguồn, không mặc định doanh thu. Điều chỉnh chứng từ/audit không ghi đè; hủy/đảo theo ledger. Không thao tác thanh toán/điều chỉnh từ report; không chiết khấu thanh toán, QR.

**Hàng bán theo khách:** Customer ID × SKU × đơn vị tương thích. Cột đề xuất Mã KH, tên, mã/tên hàng, ĐVT, SL bán, SL trả, SL ròng, doanh thu, giá trị trả, DT thuần. SL ròng = bán − trả, factor lịch sử khi quy đổi, không cộng đơn vị khác bản chất; SKU inactive vẫn hiện. Tổng tiền phải đối soát theo từng khách với Bán hàng cùng basis. Không bổ sung CRM.

## 7. Viewer, xuất, RBAC và read-only

FT-COMMON-005/006; phân trang, zoom, toàn màn hình; dọc/ngang. Excel/PDF/in dùng cùng snapshot, toàn tập lọc, Excel kiểu số; audit xuất dữ liệu nhạy cảm; backend kiểm tra quyền xem/xuất/in và tách doanh thu/lợi nhuận/công nợ; không lộ qua dữ liệu, tổng, tooltip, link hoặc export. Không sửa kho, hóa đơn, công nợ, phiếu thu/chi; không deploy. Mẫu export, quyền chi tiết, API, posting/cutoff và ba UI còn Pending.

## 8. Traceability

- [Quyết định 115+6](../../../07-management/decisions/report-customer-decisions-v1.0.md)
- [Reference 3 ảnh / 15 Pending](../../../01-reference-analysis/bao-cao/khach-hang/reference-notes.md)
- [Features](../../../03-feature-specs/bao-cao/report-customer-features.md)
- [Business Rules](../../../04-business-rules/report-customer-rules.md)
- [Flow](../../../05-user-flows/bao-cao/report-customer-flow.md)
- [AC/TC](../../../06-testing/bao-cao/report-customer-ac-tc.md)
- [Integration](../../../07-management/integrations/report-customer-integration-register.md)

## Quyết định mở phạm vi 28/12/2026 — chặng 173

DEC-173-001/002 (ADR 0017 bổ sung) thắng các mô tả phạm vi và UI Pending cũ: chỉ Admin, Bảng/Hôm nay, Top 10 và xuất/in qua viewer chung. Bán hàng, Lợi nhuận, Công nợ, Hàng bán theo khách; khách lẻ một bucket, ledger canonical. Không tự mở nghiệp vụ Pending khác.
