# Danh mục màn hình

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/recovery/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](../07-management/traceability/settings-decision-trace-v1.8.md) · [Pending hiện hành](../07-management/pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-DASHBOARD-001 | [Dashboard quản trị](../02-screen-specs/dashboard/SCR-DASHBOARD-001.md) | Baseline v1.0 |
| SCR-IC-001 | [Danh sách phiếu kiểm kho](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md) | Baseline v1.0 |
| SCR-IC-002 | [Lập phiếu kiểm kho](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md) | Functional Baseline v1.0; chưa production-ready |


## Hàng hóa

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-PRODUCT-001 | [Danh sách hàng hóa](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) | Functional Baseline v1.0 giới hạn; chưa production-ready |
| SCR-PRICE-001 | [Thiết lập giá](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) | Functional Baseline v1.0.1 giới hạn; chưa production-ready |

## Mua hàng

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-PUR-SUP-001 | [Danh sách, chi tiết Nhà cung cấp](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md) | Functional Baseline v1.0 giới hạn |
| SCR-PUR-SUP-002 | [Modal tạo/sửa Nhà cung cấp](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md) | Functional Baseline v1.0 giới hạn, không route riêng |
| SCR-PUR-IMP-001 | [Danh sách và chi tiết phiếu nhập hàng](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md) | Functional Baseline v1.0 giới hạn |
| SCR-PUR-IMP-002 | [Lập phiếu nhập hàng](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md) | Functional Baseline v1.0 giới hạn |
| SCR-PUR-RET-001 | [Danh sách và chi tiết phiếu trả](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md) | Functional Baseline v1.0 giới hạn |
| SCR-PUR-RET-002 | [Lập phiếu trả hàng nhập](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md) | Functional Baseline v1.0 giới hạn |


## Đơn hàng

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-ORD-INV-001 | [Hóa đơn danh sách và chi tiết](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md) | Functional Baseline v1.0.2 giới hạn (2 tab) |
| SCR-ORD-INV-002 | [Tạo hóa đơn mới](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) | Functional Baseline v1.0.3 giới hạn; 131 quyết định cả ba mode, cập nhật BOOK-D43–45 và D101–114 |
| SCR-ORD-BOOK-001 | [Danh sách và chi tiết Đặt hàng](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md) | Functional Baseline v1.0.1 giới hạn |
| SCR-ORD-BOOK-002 | [Tạo phiếu đặt hàng](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md) | Functional Baseline v1.0 giới hạn |
| SCR-ORD-BOOK-003 | [Xử lý đơn hàng](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md) | Functional Baseline v1.0 giới hạn |
| SCR-ORD-RET-001 | [Danh sách và chi tiết Trả hàng](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) | Functional Baseline v1.0 giới hạn |
| SCR-ORD-RET-002 | [Tạo phiếu trả hàng](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md) | Draft v0.2; đã có ảnh, đính chính ảnh 5–6 đã đóng; hợp đồng ghi nhận/hàng đổi Pending |
| SCR-ORD-SHIP-001 | [Vận đơn](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md) | Functional Baseline v1.0.1 giới hạn |
| SCR-ORD-DEL-001 | [Tổng quan](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-001.md) | Functional Baseline v1.0 giới hạn |
| SCR-ORD-DEL-002 | [Chi tiết đơn giao và thu chi](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-002.md) | Functional Baseline v1.0 giới hạn |


## Khách hàng

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-CUS-001 | [Danh sách, 4 tab và popup](../02-screen-specs/khach-hang/SCR-CUS-001.md) | Functional Baseline v1.0 giới hạn |

## Nhân viên

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-EMP-001 | [Quản lý nhân viên](../02-screen-specs/nhan-vien/SCR-EMP-001.md) | Functional Baseline v1.0 giới hạn; gồm popup; self-account phụ |

## Sổ quỹ

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-CASH-001 | [Sổ quỹ](../02-screen-specs/so-quy/SCR-CASH-001.md) | Functional Baseline v1.0 giới hạn; các popup dùng chung |

## Báo cáo

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-REPORT-001 | [Báo cáo cuối ngày](../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md) | Functional Baseline v1.0 giới hạn |
| SCR-REPORT-002 | [Báo cáo bán hàng](../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md) | Functional Baseline v1.0 giới hạn |
| SCR-REPORT-003 | [Báo cáo đặt hàng](../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) | Functional Baseline v1.0 giới hạn |
| SCR-REPORT-004 | [Báo cáo hàng hóa](../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md) | Functional Baseline v1.0 giới hạn; 4 UI Pending |
| SCR-REPORT-005 | [Báo cáo khách hàng](../02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.md) | Functional Baseline v1.0 giới hạn; 3 UI Pending |
| SCR-REPORT-006 | [Báo cáo nhà cung cấp](../02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.md) | Functional Baseline v1.0 giới hạn; 2 UI Pending |
| SCR-REPORT-007 | [Báo cáo nhân viên](../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md) | Functional Baseline v1.0 giới hạn; 2 UI Pending |
| — | Kênh bán hàng / Tài chính | EXCLUDED |

## Thiết lập

| Mã | Màn hình | Trạng thái |
|---|---|---|
| SCR-SETTINGS-GOODS-001 | [Thiết lập Hàng hóa](../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) | Functional Baseline v1.0 giới hạn; 10 ảnh Pending, lô/HSD Pending |
| SCR-SETTINGS-PRINT-001 | [Quản lý mẫu in](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) | Functional Baseline v1.0 giới hạn; 85 quyết định, 12 Pending |

**Snapshot lịch sử v1.1 (05/12/2026):** 33 file Screen Spec Markdown, 32 baseline giới hạn + RET-002 Draft v0.2. 11 trang Thiết lập đã xác nhận nhưng chưa tìm thấy văn bản nguồn: [register thu hồi](../07-management/traceability/settings-source-recovery-v1.1.md). Không tính chúng là screen spec đã hợp nhất.


## Tham chiếu bổ sung (không tính baseline)

05/12/2026: [11 trang Thiết lập phục hồi](../01-reference-analysis/thiet-lap/recovered-v1.2/README.md); 765 đề xuất có xác nhận theo nhóm, chưa có văn bản từng đề xuất. Trạng thái SOURCE MISSING giữ nguyên; không thêm vào số màn baseline, không cấp mã mới, không đóng Pending.


> Cập nhật phạm vi phục hồi v1.3: xem [báo cáo và danh mục tài liệu mới](../08-system-review/recovery/Settings_Exact_Recovery_v1.3.md). 245 câu nguyên văn, 90 câu tóm lược, 430 câu chưa có văn bản từng câu. Số liệu v1.1/v1.2 ở trên là lịch sử.

## Chỉ mục v1.5 (snapshot lịch sử)

36 Screen Spec Markdown thực tế: 35 baseline giới hạn và RET-002 Draft. 13 trang Thiết lập đã duyệt; 5 có file đặc tả, 8 còn nguồn thiếu/tóm lược. Không tính 8 bản tham chiếu là screen spec chính thức.

| Trang | Mã / nguồn | Trạng thái nguồn |
| --- | --- | --- |
| Mua hàng | [mua-hang](../01-reference-analysis/thiet-lap/recovered-v1.2/mua-hang.md) | MISSING; 35 quyết định đã duyệt |
| Đơn hàng | [don-hang](../01-reference-analysis/thiet-lap/recovered-v1.2/don-hang.md) | MISSING; 85 quyết định đã duyệt |
| Khách hàng | [khach-hang](../01-reference-analysis/thiet-lap/recovered-v1.2/khach-hang.md) | MISSING; 66 quyết định đã duyệt |
| Sổ quỹ | [so-quy](../01-reference-analysis/thiet-lap/recovered-v1.2/so-quy.md) | MISSING; 68 quyết định đã duyệt |
| Giao hàng | [giao-hang](../01-reference-analysis/thiet-lap/recovered-v1.2/giao-hang.md) | MISSING; 52 quyết định đã duyệt |
| Thông tin cửa hàng | [thong-tin-cua-hang](../01-reference-analysis/thiet-lap/recovered-v1.2/thong-tin-cua-hang.md) | MISSING; 64 quyết định đã duyệt |
| Quản lý tiền tệ | [quan-ly-tien-te](../01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-tien-te.md) | MISSING; 60 quyết định đã duyệt |
| Quản lý người dùng | [quan-ly-nguoi-dung-numbered-summary-v1.3](../01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-nguoi-dung-numbered-summary-v1.3.md) | SUMMARY; 90 quyết định đã duyệt |
| Bảo mật | [SCR-SETTINGS-SECURITY-001](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) | EXACT; 70 quyết định đã duyệt |
| Khóa sổ | [SCR-SETTINGS-LOCK-001](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) | EXACT; 70 quyết định đã duyệt |
| Lịch sử thao tác | [SCR-SETTINGS-AUDIT-001](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) | EXACT; 105 quyết định đã duyệt |
| Hàng hóa | [SCR-SETTINGS-GOODS-001](../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) | EXACT; 105 quyết định đã duyệt |
| Mẫu in | [SCR-SETTINGS-PRINT-001](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) | EXACT; 85 quyết định đã duyệt |

## Snapshot lịch sử v1.6 — 06/12/2026

39 Screen Spec Markdown (38 baseline giới hạn, 1 Draft RET-002); Thiết lập 8/13 có đặc tả chi tiết; 955/955 đã duyệt, 621 chi tiết, 90 tóm lược, 244 thiếu từng câu. 334 thiếu nguyên văn. [Báo cáo](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.6.md) · [Truy vết v1.6](../09-archive/previous-versions/settings-decision-trace-v1.6.md) · [Pending v1.6](../09-archive/previous-versions/pending-settings-register-v1.6.md) · [Danh mục tài liệu v1.6](../09-archive/previous-versions/System_Traceability_Catalog_v1.6.md). Các số liệu v1.5 trở về trước là snapshot lịch sử.

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Mua hàng | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) | 35 | 7 |
| Đơn hàng | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) | 85 | 9 |
| Khách hàng | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) | 66 | 5 |

## Snapshot lịch sử v1.7 — 06/12/2026

42 Screen Spec Markdown (41 baseline giới hạn, RET-002 Draft); Thiết lập 11/13 có đặc tả chi tiết; 955/955 đã duyệt, 805 chi tiết, 90 tóm lược, 60 thiếu từng câu. 150 thiếu nguyên văn. Các số liệu trước v1.7 là snapshot lịch sử. [Báo cáo v1.7](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.7.md) · [Truy vết hiện hành](../09-archive/previous-versions/settings-decision-trace-v1.7.md) · [Pending hiện hành](../09-archive/previous-versions/pending-settings-register-v1.7.md) · [Danh mục tài liệu](../09-archive/previous-versions/System_Traceability_Catalog_v1.7.md).

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Sổ quỹ | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | 68 | 8 |
| Giao hàng | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) | 52 | 6 |
| Thông tin cửa hàng | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) | 64 | 4 |

## Bổ sung v1.8 — 06/12/2026

| Trang | Spec hiện hành | Quyết định | Pending gốc |
|---|---|---:|---:|
| Quản lý tiền tệ | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | 60 | 5 |
| Quản lý người dùng | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | 90 | 10 |

- [Quản lý tiền tệ](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md): Câu 02–10: chỉ VND. Câu 11–22: định dạng hiển thị 0–4 chữ số, mặc định 0. Câu 23–36: Decimal/Numeric, giá bán và thực thu/chi/công nợ/thanh toán VND nguyên; giá vốn nội bộ tối thiểu 6 chữ số thập phân, HALF_UP, bảo toàn tổng phân bổ. Precision/Scale chính xác, điểm làm tròn theo nghiệp vụ, cách định dạng mẫu in và tồn âm lịch sử vẫn cần giải quyết theo nguồn; không suy ra hợp đồng kỹ thuật hoàn chỉnh. Câu 48: không áp dụng cho số lượng, tỷ lệ, hệ số UOM.
- [Quản lý người dùng](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md): Câu 01–09, 26–48: một nguồn hồ sơ nhân viên/tài khoản, vòng đời tài khoản và thu hồi phiên; câu 49–60: chỉ Admin/Staff, không tạo vai trò tùy chỉnh, Admin bổ sung Pending (54/P09). Không mở rộng quyền chủ shop cho Admin bổ sung khi chưa giải quyết gate. Câu 63 giữ giới hạn Admin-only về giá. Câu 61–90: quyền nghiệp vụ, dữ liệu nhạy cảm, export độc lập, quyền own/others, backend enforcement và log; không vượt khóa sổ. Ma trận quyền kỹ thuật/mapping API P10 vẫn Pending.
