# Business Rules — Báo cáo cuối ngày

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Nhóm | Trace REPORT-D | Quy tắc |
|---|---|---|---|
| BR-REPORT-001 | Scope | 001–008,038 | Không có trang Kênh bán hàng/Tài chính; đọc dữ liệu không sửa nguồn; giữ dữ liệu hạch toán. |
| BR-REPORT-002 | Kỳ báo cáo | 026–031,047–048,069 | Ngày local Việt Nam; một ngày có thể lọc giờ; ngày bán và ngày thanh toán không đồng nghĩa. |
| BR-REPORT-003 | Bộ lọc | 032–040 | AND giữa nhóm, OR trong nhóm, chỉ áp dụng điều kiện có nghĩa ở mode; người tạo khác người thực hiện. |
| BR-REPORT-004 | Giá trị giao dịch | 041–046,055–057,059 | Dữ liệu lịch sử theo giao dịch hợp lệ; tách sale/return; không nhân số lượng/giá trị theo số lần thu. |
| BR-REPORT-005 | Doanh thu thực thu | 049–054,060,062–063 | Dùng BR-REV: tiền hàng sau giảm đủ điều kiện, cọc khi phân bổ hợp lệ, COD thực nhận, nợ cũ phần mới thu; ship thu hộ loại khỏi doanh thu. |
| BR-REPORT-006 | Hoàn tiền và cấn nợ | 055,057,063 | Trừ phần tiền hàng thực hoàn đủ điều kiện đúng một lần; cấn nợ chưa thu không tự giảm thực thu. |
| BR-REPORT-007 | Số lượng hàng | 058–059 | Bán hoàn tất trừ trả hợp lệ, theo SKU và đơn vị cơ sở/tương thích; không cộng loại đơn vị khác nhau thành số vô nghĩa. |
| BR-REPORT-008 | Thu chi | 060–062 | Nguồn BR-CASH; dòng tiền và doanh thu là hai đại lượng, chuyển quỹ không phải doanh thu. |
| BR-REPORT-009 | Tổng và snapshot | 045,064–067,076 | Tổng toàn tập lọc; preview/PDF/in/Excel cùng kết quả được phép truy cập. |
| BR-REPORT-010 | Quyền và audit | 071–075 | Tách quyền xem/field/in/export; backend thực thi; audit xuất dữ liệu nhạy cảm. |
| BR-REPORT-011 | Read-only và trạng thái | 008,068–070 | Empty khác lỗi, refresh không mutate, VAT/rounding chỉ khi có hợp đồng nguồn. |

## Hợp đồng nguồn và giới hạn

[BR-REV](revenue-rules.md) và [BR-CASH](cashbook-rules.md) là canonical. Không thay quy tắc nguồn bằng phép cộng tất cả voucher. Xem [register](../07-management/integrations/report-daily-integration-register.md). Kỳ chọn theo thời gian hiệu lực của nghiệp vụ, không dùng timestamp tạo báo cáo. PROPOSED: khoảng nửa mở [start,end), một ngày từ 00:00 đến 00:00 ngày tiếp theo theo Asia/Ho_Chi_Minh; nếu giờ kết thúc được nhập, quy ước độ chính xác/biên cần chốt ở Technical Design. Không tự đưa VAT, phí hoặc dữ liệu chưa có vào bằng số 0 giả. Không coi cột thực thu là doanh thu thuần nếu còn tiền thu hộ, phí hoặc khoản chưa phân bổ.
