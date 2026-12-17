# Danh mục module

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/recovery/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](../07-management/traceability/settings-decision-trace-v1.8.md) · [Pending hiện hành](../07-management/pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| Module | Phạm vi trong bộ tài liệu |
|---|---|
| Dashboard | Baseline v1.0 |
| Đơn hàng, Thanh toán, Trả hàng, Kho, Hàng hóa | Nguồn nghiệp vụ |
| Khách hàng, Nhân viên, RBAC, Activity System, Báo cáo | Nguồn dữ liệu hoặc quyền |
| Global Layout, Technical Design | Phụ thuộc thiết kế |

Xem [danh sách phụ thuộc](../07-management/dependency-register.md).

## Hàng hóa / Kiểm kho
| Module ID | Phạm vi | Trạng thái |
|---|---|---|
| MOD-INVENTORY / SUB-STOCKTAKE | Danh sách phiếu, lập phiếu, chi tiết inline, chứng từ tự động | Hai màn hình Functional Baseline v1.0; chưa production-ready |
| Hàng hóa | Menu cha; danh sách hàng hóa và thiết lập giá | SCR-PRODUCT-001 Functional Baseline v1.0 giới hạn; SCR-PRICE-001 Functional Baseline v1.0.1 giới hạn; 55 quyết định xác nhận |
| Ngoài phạm vi | Xuất dùng nội bộ, Xuất hủy | Loại bỏ |

## Mua hàng

| Module | Phạm vi | Trạng thái |
|---|---|---|
| MOD-PURCHASE (mã logic đề xuất) | Menu cha; nhóm đề mục Nhà cung cấp/Mua hàng không click | Chỉ NCC, Nhập hàng, Trả hàng nhập |
| SUB-SUPPLIER (mã logic đề xuất) | Danh sách, chi tiết inline, modal tạo/sửa và công nợ | Functional Baseline v1.0 giới hạn |
| Nhập hàng | Danh sách, chi tiết inline / lập phiếu | SCR-PUR-IMP-001 Functional Baseline v1.0 giới hạn; IMP-002 Functional Baseline v1.0 giới hạn |
| Trả hàng nhập | Danh sách/chi tiết và lập phiếu có nguồn | SCR-PUR-RET-001/002 Functional Baseline v1.0 giới hạn |
| Ngoài phạm vi | Các mục mua hàng khác | Không làm theo yêu cầu shop |

Final Review: [Mua hàng v1.0 giới hạn](../07-management/reviews/purchase-final-review-v1.0.md).


## Đơn hàng (MOD-ORDER — mã quản lý đề xuất)

| Mục | Trạng thái |
|---|---|
| Đặt hàng | BOOK-001 v1.0.1; BOOK-002/003 v1.0 Functional Baseline giới hạn; 115 quyết định; chưa production-ready |
| Hóa đơn | Danh sách/chi tiết Functional Baseline v1.0.1 giới hạn (2 tab); + Tạo mới Functional Baseline v1.0 giới hạn cả ba mode; checkout/posting chi tiết Pending |
| Trả hàng | RET-001 Functional Baseline v1.0 giới hạn; RET-002 Draft v0.2, đã phân tích ảnh và luồng chính, đính chính ảnh đã đóng; hợp đồng ghi nhận còn mở; đợt phân tích đã đóng |
| Vận đơn | SCR-ORD-SHIP-001 Functional Baseline v1.0.1 giới hạn; 83 quyết định; mốc xuất và vòng đời chính đã chốt theo DEL; COD posting chi tiết Pending |
| Quản lý giao hàng | DEL-001/002 Functional Baseline v1.0 giới hạn; 77 quyết định |
| Đối tác giao hàng (menu riêng) | Ngoài scope |

[Hóa đơn chính](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md).

[Final Review Đơn hàng](../07-management/reviews/orders-final-review-v1.0.md).


## Khách hàng

MOD-CUSTOMER — SCR-CUS-001 Functional Baseline v1.0 giới hạn, 132 quyết định (D112–114 thay thế). [Final Review](../07-management/reviews/customer-final-review-v1.0.md).

## Nhân viên

MOD-EMPLOYEE — một màn quản lý SCR-EMP-001 Functional Baseline v1.0 giới hạn; 60 quyết định. [Review](../07-management/reviews/employee-final-review-v1.0.md). Self-account là điểm vào phụ; không HR/payroll. RBAC nền đã chốt, ma trận chi tiết Pending.

## Sổ quỹ

MOD-CASHBOOK — SCR-CASH-001 Functional Baseline v1.0 giới hạn; 115+8 xác nhận. [Review](../07-management/reviews/cashbook-final-review-v1.0.md).

## Báo cáo (MOD-REPORT)

7 mục scope: Cuối ngày, Bán hàng, Đặt hàng, Hàng hóa, Khách hàng, Nhà cung cấp, Nhân viên. Kênh bán hàng và Tài chính ngoài scope UI; giữ dữ liệu nguồn. SCR-REPORT-001 Functional Baseline v1.0 giới hạn (82 quyết định), SCR-REPORT-002 Functional Baseline v1.0 giới hạn (100 quyết định), SCR-REPORT-003 Functional Baseline v1.0 giới hạn (100 quyết định), SCR-REPORT-004 Functional Baseline v1.0 giới hạn (125+6 quyết định, 4 UI Pending), SCR-REPORT-005 Functional Baseline v1.0 giới hạn (115+6 quyết định, 3 UI Pending), SCR-REPORT-006 Functional Baseline v1.0 giới hạn (72 quyết định, 2 UI Pending), SCR-REPORT-007 Functional Baseline v1.0 giới hạn (76 quyết định, 2 UI Pending). 7/7 màn có baseline giới hạn; [Final Review MOD-REPORT](../07-management/reviews/reports/report-module-final-review-v1.0.md). [Review bán hàng](../07-management/reviews/reports/report-sales-final-review-v1.0.md). [Review](../07-management/reviews/reports/report-daily-final-review-v1.0.md).

[Review Báo cáo đặt hàng](../07-management/reviews/reports/report-booking-final-review-v1.0.md)

[Review Báo cáo hàng hóa](../07-management/reviews/reports/report-goods-final-review-v1.0.md).

[Review Báo cáo khách hàng](../07-management/reviews/reports/report-customer-final-review-v1.0.md).

[Review Báo cáo nhà cung cấp](../07-management/reviews/reports/report-supplier-final-review-v1.0.md).

## MOD-SETTINGS (mở rộng phạm vi)

Thiết lập Hàng hóa có Functional Baseline v1.0 giới hạn; các trang thiết lập tiếp theo chưa chốt trong addendum này.

### Cập nhật hợp nhất v1.1

MOD-SETTINGS: [Hàng hóa](../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md), [Mẫu in](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) có file baseline giới hạn. 11 trang đã duyệt nhưng thiếu nguồn chi tiết: [danh mục](../07-management/traceability/settings-source-recovery-v1.1.md). Mọi thống kê 31 màn trước đó là snapshot lịch sử.

## Cập nhật v1.5 (snapshot lịch sử)

9 module; 36 Screen Spec Markdown (35 baseline giới hạn, 1 Draft). MOD-SETTINGS có 13 trang đã duyệt, 5 đặc tả và 8 nguồn phục hồi chưa đủ nguyên văn. [00-overview/screen-inventory.md](screen-inventory.md) · [07-management/settings-decision-trace-v1.5.md](../09-archive/previous-versions/settings-decision-trace-v1.5.md) · [07-management/pending-settings-register-v1.5.md](../09-archive/previous-versions/pending-settings-register-v1.5.md). Các số cũ là snapshot lịch sử.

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
