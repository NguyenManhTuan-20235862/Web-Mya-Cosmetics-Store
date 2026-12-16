# MOD-REPORT — Final Review Functional Baseline v1.0 giới hạn

05/12/2026 · 7/7 màn hình trong scope đã có baseline chức năng. Kênh bán hàng và Tài chính ngoài scope UI; dữ liệu nguồn vẫn giữ.

| Màn hình | Quyết định/phương án xác nhận | Ảnh tham chiếu | Hạng mục ảnh Pending | Review |
|---|---:|---:|---:|---|
| [SCR-REPORT-001 — Cuối ngày](../../../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md) | 82 | 4 | 9 | [Review](report-daily-final-review-v1.0.md) |
| [SCR-REPORT-002 — Bán hàng](../../../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md) | 100 | 4 | 13 | [Review](report-sales-final-review-v1.0.md) |
| [SCR-REPORT-003 — Đặt hàng](../../../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) | 100 | 5 | 11 | [Review](report-booking-final-review-v1.0.md) |
| [SCR-REPORT-004 — Hàng hóa](../../../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md) | 131 | 7 | 16 | [Review](report-goods-final-review-v1.0.md) |
| [SCR-REPORT-005 — Khách hàng](../../../02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.md) | 121 | 3 | 15 | [Review](report-customer-final-review-v1.0.md) |
| [SCR-REPORT-006 — Nhà cung cấp](../../../02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.md) | 72 | 3 | 11 | [Review](report-supplier-final-review-v1.0.md) |
| [SCR-REPORT-007 — Nhân viên](../../../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md) | 76 | 3 | 10 | [Review](report-employee-final-review-v1.0.md) |
| **Tổng** | **682** | **29** | **85** | |

Số liệu đếm theo các review/module đã duyệt, không phải số ca test đã chạy.

## Hợp đồng xuyên module

- Không dùng chung tên doanh thu để đánh đồng basis: Cuối ngày/thực thu theo BR-REV; Bán hàng có basis riêng theo đặc tả; hàng hóa, khách hàng và nhân viên dùng giá trị giao dịch hợp lệ. Đối soát chỉ khi cùng basis, kỳ và scope.
- Đặt hàng phản ánh nhu cầu, không tạo tồn kho, doanh thu hoặc tiền; chỉ sự kiện nguồn đã đủ điều kiện được đưa vào các báo cáo tương ứng.
- NCC: giá trị nhập thuần khác tiền thực chi; công nợ đọc ledger. Không mở gate kho/trả hàng/COD/giá vốn/cutoff.
- Dùng FT-COMMON-005/006, phân quyền backend theo scope và field; báo cáo chỉ đọc.
- DEP-REPORT-008: phần coverage 7 màn đã xong; REM-REPORT-001–085 vẫn Pending, không đóng UI chưa xác minh hoặc hợp đồng nguồn. Các điều kiện về RBAC, API, snapshot, hiệu năng và kiểm thử thực tế tiếp tục Pending.

## Điều kiện trước triển khai

Chốt dependency nguồn, xác minh các UI/file mẫu còn thiếu, thống nhất RBAC và Technical Design, chạy AC/TC + đối soát dữ liệu xuyên module. Không khẳng định production-ready. Không sửa ứng dụng hoặc deploy.
