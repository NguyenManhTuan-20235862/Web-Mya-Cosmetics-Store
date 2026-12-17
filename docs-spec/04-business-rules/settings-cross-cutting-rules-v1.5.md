# Quy tắc Thiết lập xuyên module — chỉ mục v1.5

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/recovery/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](../07-management/traceability/settings-decision-trace-v1.8.md) · [Pending hiện hành](../07-management/pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

Áp dụng đúng phạm vi đã duyệt; các mã IDX-BR chỉ là chỉ mục. Không thay đổi trạng thái nghiệp vụ hoặc mở nhánh Pending. Thứ tự ưu tiên: [08-system-review/reviews/System_Decision_Reconciliation_v1.4.md](../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md); [08-system-review/System_Functional_Baseline_v1.0.md](../08-system-review/System_Functional_Baseline_v1.0.md).

| Chủ đề | Nguồn và điều khoản | Điều kiện áp dụng / giới hạn |
| --- | --- | --- |
| Xác thực xuất file | [09–30](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) | Khi bật; quyền xuất độc lập; xuất Audit luôn xác thực theo AUDIT 81. |
| 2FA và phiên | [31–70](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) | TOTP, thu hồi, log; quy trình khôi phục chi tiết Pending. |
| Khóa sổ | [11–34, 53–70](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) | Trước ngày khóa UTC+7; backend kiểm lúc lưu; không bypass. Chủ shop/Admin bổ sung còn gate. |
| Chứng từ liên kết | [35–52](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) | Không hồi tố; phiếu kiểm kho nháp câu 46 đối chiếu câu 16, không tự chốt. |
| Audit | [01–10, 59–105](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) | Append-only nghiệp vụ; không tạo quyền vai trò tùy chỉnh; retention và mapping Pending. |
| Mẫu in | [46–58, 76–85](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) | Dữ liệu chứng từ nguồn; không ghi giao dịch; danh mục tag chưa đầy đủ. |
| Hàng hóa | [105 quyết định](../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) | WAC, một kho, SFB-01 cấm xuất vượt tồn; lô/HSD Pending. |

## Nguồn BR hiện có

- [04-business-rules/activity-rules.md](activity-rules.md)
- [04-business-rules/booking-rules.md](booking-rules.md)
- [04-business-rules/cashbook-rules.md](cashbook-rules.md)
- [04-business-rules/customer-rules.md](customer-rules.md)
- [04-business-rules/delivery-rules.md](delivery-rules.md)
- [04-business-rules/employee-rules.md](employee-rules.md)
- [04-business-rules/inventory-rules.md](inventory-rules.md)
- [04-business-rules/invoice-create-rules.md](invoice-create-rules.md)
- [04-business-rules/invoice-list-rules.md](invoice-list-rules.md)
- [04-business-rules/pricing-rules.md](pricing-rules.md)
- [04-business-rules/product-rules.md](product-rules.md)
- [04-business-rules/purchase-receipt-create-rules.md](purchase-receipt-create-rules.md)
- [04-business-rules/purchase-receipt-list-rules.md](purchase-receipt-list-rules.md)
- [04-business-rules/purchase-return-rules.md](purchase-return-rules.md)
- [04-business-rules/report-booking-rules.md](report-booking-rules.md)
- [04-business-rules/report-customer-rules.md](report-customer-rules.md)
- [04-business-rules/report-daily-rules.md](report-daily-rules.md)
- [04-business-rules/report-employee-rules.md](report-employee-rules.md)
- [04-business-rules/report-goods-rules.md](report-goods-rules.md)
- [04-business-rules/report-sales-rules.md](report-sales-rules.md)
- [04-business-rules/report-supplier-rules.md](report-supplier-rules.md)
- [04-business-rules/revenue-rules.md](revenue-rules.md)
- [04-business-rules/sales-return-rules.md](sales-return-rules.md)
- [04-business-rules/shipment-rules.md](shipment-rules.md)
- [04-business-rules/stocktake-rules.md](stocktake-rules.md)
- [04-business-rules/supplier-rules.md](supplier-rules.md)

## Bổ sung nguồn v1.6

- [Mua hàng](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md): 35 quyết định; 7 Pending. Áp dụng câu nguồn, không kích hoạt Pending.
- [Đơn hàng](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md): 85 quyết định; 9 Pending. Áp dụng câu nguồn, không kích hoạt Pending.
- [Khách hàng](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md): 66 quyết định; 5 Pending. Áp dụng câu nguồn, không kích hoạt Pending.
- Không tạo nguồn giá vốn/công nợ riêng; thời gian giao dịch không vượt khóa sổ; bỏ nhóm khách hàng trong bảng giá web quản lý; các gate kỹ thuật giữ nguyên.

## Snapshot lịch sử v1.7 — 06/12/2026

42 Screen Spec Markdown (41 baseline giới hạn, RET-002 Draft); Thiết lập 11/13 có đặc tả chi tiết; 955/955 đã duyệt, 805 chi tiết, 90 tóm lược, 60 thiếu từng câu. 150 thiếu nguyên văn. Các số liệu trước v1.7 là snapshot lịch sử. [Báo cáo v1.7](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.7.md) · [Truy vết hiện hành](../09-archive/previous-versions/settings-decision-trace-v1.7.md) · [Pending hiện hành](../09-archive/previous-versions/pending-settings-register-v1.7.md) · [Danh mục tài liệu](../09-archive/previous-versions/System_Traceability_Catalog_v1.7.md).

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Sổ quỹ | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | 68 | 8 |
| Giao hàng | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) | 52 | 6 |
| Thông tin cửa hàng | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) | 64 | 4 |

### Phạm vi áp dụng

- [Sổ quỹ](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md): Câu 06 và 57: không có ví điện tử mới; tổng quỹ = tiền mặt + số dư theo sổ của các tài khoản ngân hàng, gồm tài khoản ngừng hoạt động nếu còn dữ liệu. Quy tắc mapping thẻ và dữ liệu lịch sử P08 vẫn Pending; không tự xóa hoặc chuyển lịch sử. Câu 49: bắt buộc chọn tài khoản khi xác nhận thu/chi chuyển khoản mới. Câu 01/51 không mở rộng quyền cho Admin bổ sung khi gate owner/Admin chưa giải quyết.
- [Giao hàng](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md): Câu 05: luôn bật giao hàng; câu 10–19: mặc định Bán giao hàng tắt, chỉ tác động giao dịch mới. Câu 28–39: xác nhận thực nhận, hoàn tồn theo SKU đã xuất đủ điều kiện, không tự thu COD/hoàn tiền. Mốc xuất kho SFB và state machine Vận đơn vẫn áp dụng; PENDING-01–06 và G01/G04/G05 không đóng.
- [Thông tin cửa hàng](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md): Câu 47–56: một nguồn thông tin cửa hàng; không hồi tố người gửi vận đơn, không tự đồng bộ storefront. PENDING-03/04 về cách hiện logo và thông tin cửa hàng khi in lại giữ nguyên; quy tắc Mẫu in về dữ liệu chứng từ lịch sử không tự giải quyết snapshot nhận diện cửa hàng. Câu 05 địa chỉ truy cập chỉ đọc, không đổi tên miền.

## Bổ sung v1.8 — 06/12/2026

| Trang | Spec hiện hành | Quyết định | Pending gốc |
|---|---|---:|---:|
| Quản lý tiền tệ | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | 60 | 5 |
| Quản lý người dùng | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | 90 | 10 |

- [Quản lý tiền tệ](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md): Câu 02–10: chỉ VND. Câu 11–22: định dạng hiển thị 0–4 chữ số, mặc định 0. Câu 23–36: Decimal/Numeric, giá bán và thực thu/chi/công nợ/thanh toán VND nguyên; giá vốn nội bộ tối thiểu 6 chữ số thập phân, HALF_UP, bảo toàn tổng phân bổ. Precision/Scale chính xác, điểm làm tròn theo nghiệp vụ, cách định dạng mẫu in và tồn âm lịch sử vẫn cần giải quyết theo nguồn; không suy ra hợp đồng kỹ thuật hoàn chỉnh. Câu 48: không áp dụng cho số lượng, tỷ lệ, hệ số UOM.
- [Quản lý người dùng](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md): Câu 01–09, 26–48: một nguồn hồ sơ nhân viên/tài khoản, vòng đời tài khoản và thu hồi phiên; câu 49–60: chỉ Admin/Staff, không tạo vai trò tùy chỉnh, Admin bổ sung Pending (54/P09). Không mở rộng quyền chủ shop cho Admin bổ sung khi chưa giải quyết gate. Câu 63 giữ giới hạn Admin-only về giá. Câu 61–90: quyền nghiệp vụ, dữ liệu nhạy cảm, export độc lập, quyền own/others, backend enforcement và log; không vượt khóa sổ. Ma trận quyền kỹ thuật/mapping API P10 vẫn Pending.
