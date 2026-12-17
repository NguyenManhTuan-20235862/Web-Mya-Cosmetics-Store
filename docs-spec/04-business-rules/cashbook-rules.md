# Business Rules — Sổ quỹ

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Quy tắc | Trace CASH-D |
|---|---|---|
| BR-CASH-001 | Quỹ đơn/tổng; số dư khởi tạo có audit; không ví, không bank API | 001–010 |
| BR-CASH-002 | KPI theo quỹ/kỳ, thu dương chi âm, không tính phiếu hủy | 011–016 |
| BR-CASH-003 | Danh sách, sao cá nhân, pagination và lọc không tác động số dư | 017–039 |
| BR-CASH-004 | Phiếu thủ công chỉ tiền thật, dữ liệu bắt buộc, actor bất biến | 040–054,114 |
| BR-CASH-005 | Lưu rồi in; hủy in không hủy phiếu | 055–056,108 |
| BR-CASH-006 | Loại hệ thống/tùy chỉnh, không xóa lịch sử | 057–060 |
| BR-CASH-007 | Hạch toán bổ sung không trùng; vốn/chuyển nội bộ không KQKD | 061–067 |
| BR-CASH-008 | Một sự kiện thực nhận/thực chi một voucher, không sinh dòng tiền giả | 068–078,084–086,112 |
| BR-CASH-009 | FIFO hoặc thủ công có cap và theo dõi chưa phân bổ; không thu hai lần | 079–085 |
| BR-CASH-010 | COD dự kiến khác thực nhận, thu một phần, ship thu hộ không doanh thu | 087–092 |
| BR-CASH-011 | Chuyển quỹ cặp nguyên tử, không đổi tổng quỹ/debt/revenue | 093–096 |
| BR-CASH-012 | Chi thủ công thiếu số dư bị chặn; ngoại lệ Pending | 097 |
| BR-CASH-013 | Tiền/mã/actor/nguồn bất biến; sửa ghi chú/assignee có quyền | 098–101 |
| BR-CASH-014 | Hủy có lý do và gate nguồn; hoàn tiền thật tạo chứng từ mới | 102–106 |
| BR-CASH-015 | Xuất chọn hoặc toàn tập lọc; kiểm quyền in và export | 107–109 |
| BR-CASH-016 | Admin quản lý danh mục/quỹ/opening; audit, Staff deny-by-default | 109–111 |
| BR-CASH-017 | Sổ quỹ không trực tiếp thay tồn; không kế toán chuyên nghiệp | 113–115 |

## Bất biến và gate tích hợp
- Mỗi khoản tiền thực nhận/thực chi có ID nguồn duy nhất; allocation không phải cash movement. Không tự lấy số tiền cần trả làm số đã trả.
- Signed amount = +receipt / −expense. Với P là khoản tiền có thể phân bổ, 0 ≤ tổng phân bổ ≤ P; từng dòng ≤ nghĩa vụ hợp lệ chưa phân bổ; tiền còn chưa phân bổ = P − tổng phân bổ. Kiểm cap đối tượng dựa trên ledger đã đối chiếu, không trừ hai lần credit đã ghi.
- Hủy sai sót không xóa bản ghi, hủy cả cặp nếu transfer; ngày hiệu lực hồi tố và trạng thái kỳ lịch sử Pending. Không cho phép thay đổi số đã ghi bằng ghi đè.
- Transaction boundary theo từng sự kiện thực tế, không giả hoàn tiền đã xảy ra cùng lúc nhận hàng. Việc ghi nhận nội bộ không được tự gọi là xác minh ngân hàng.
- Số tiền VND nguyên, timestamp và unique event ID là đề xuất kỹ thuật; DB/API và nghiệm thu vẫn Pending.

[SCR-CASH-001](../02-screen-specs/so-quy/SCR-CASH-001.md) · [BR-REV](revenue-rules.md) · [BR-CUS](customer-rules.md) · [BR-SUP](supplier-rules.md) · [Tích hợp](../07-management/integrations/cashbook-integration-register.md)

## Phạm vi Báo cáo (05/12/2026)

Không có màn Báo cáo tài chính hay Kênh bán hàng; giữ hạch toán và dữ liệu nguồn. Thu chi cuối ngày đọc từ ledger; phân biệt subtotal có lọc với KPI theo quỹ/kỳ, transfer aggregate theo CASH-D95. Không link từ form Sổ quỹ đến Báo cáo tài chính đã loại. [BR-REPORT](report-daily-rules.md).
