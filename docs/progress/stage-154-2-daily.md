# 154.2 — Báo cáo Cuối ngày (BE-23)

Phạm vi: Daily Sales, Goods, Cash. Giữ ADR 0017 (ngày bán/ngày trả; thu & còn thu tại thời điểm lập), DEC-153-002 (tách tiền hàng theo tỷ lệ tích lũy). Không coi cọc chưa phân bổ, COD chưa thực nhận hoặc khoản hãng còn nợ là đã thu. Không sửa ledger.

- Bộ lọc bằng ID: customerId, sellerId/sellerIds (ID snapshot đã ghi trên chứng từ, kể cả nhân viên ngừng hoạt động), creatorId/creatorIds (users.id của người tạo chứng từ). OR trong nhóm; AND giữa nhóm, scope quyền luôn AND. Trả hàng dùng khách/người bán/phương thức gốc, người tạo phiếu trả cho creator.
- Hai nhóm riêng biệt SaleMethod POS/DELIVERY và PaymentMethod CASH/BANK. Có chứng minh tiền đã thu vào quỹ phù hợp mới match CASH/BANK; không tự phân loại COD chưa thu. Filter phương thức chọn toàn chứng từ đủ điều kiện, không nhân doanh thu hoặc tách doanh số theo từng khoản thu. Staff không quyền tiền không được lọc phương thức thanh toán. Thu chi chỉ nhận creator và phương thức quỹ.
- Daily Sales thêm ba cột tiền: phí giao đã thu, phí hãng đã chi, COD gross thực nhận. Phí giao = tổng thu thực chứng minh trừ phần tiền hàng DEC-153-002. Fee hãng riêng PC, không trừ doanh thu hàng. N/A nếu thiếu nguồn đã đối soát, null với phiếu không áp dụng.
- Nguồn điều hướng: invoice theo quyền counter thật (own/others và quyền phụ thuộc), delivery/returns/cash voucher Admin-only; giữ source trong snapshot từ hợp đồng chung.
- Cột tiền, totals, export giữ permission report; không cấp thêm quyền nguồn.

| AC | Bằng chứng local |
|---|---|
| AC-REPORT-014 | HTTP chọn hai khách cùng tên theo ID khác nhau. |
| AC-REPORT-015 | HTTP seller inactive có snapshot, creator khác ID. |
| AC-REPORT-016 | HTTP POS/DELIVERY và CASH/BANK; COD gross ngân hàng, không match CASH. |
| AC-REPORT-017 | OR seller/creator IDs, AND customer/method, filter áp trước totals. |
| AC-REPORT-019 | Regression report-basis & delivery-workspace, thu từng phần giữ doanh số gốc. |
| AC-REPORT-020 | Regression thu nợ và đảo thu as-of, không ghi lại doanh số. |
| AC-REPORT-021 | Regression cọc/đặt/phân bổ và cancel. |
| AC-REPORT-022 | Regression COD: tiền hàng, phí giao, fee hãng, gross riêng. |
| AC-REPORT-030 | Thu chi voucher nguồn, đảo phiếu ở ngày ghi đảo, không đếm chuyển nội bộ thành thu. |
| AC-REPORT-031 | Snapshot/export tổng toàn bộ kết quả lọc; shared contract/FE kiểm thử riêng. |
| AC-REPORT-035 | Scope owner, không tiền, filter phương thức bị 403 khi không quyền, không nhúng link nguồn ngoài quyền. |

Chưa nghiệm thu người dùng; không production/real data.

## Kết quả kiểm chứng

- 3 suite integration HTTP (delivery-workspace, report-basis, invoice-pos): 48/48 đạt, 81.59s, DB fixture riêng đã dọn sạch.
- Kiểm kiểu server và lint file phạm vi đều exit 0.
- Ca COD gross 300.000 trả 270.000 vào quỹ sau phí hãng 30.000; tiền hàng 272.727, phí giao 27.273, còn phải thu tiền hàng 27.273; cả 5 cột đã kiểm.
- AC031 snapshot/export chung và E2E hệ thống cần chạy lại trên stack tích hợp 154.1–154.4; đã cập nhật kỳ vọng E2E 5 cột, chưa chạy browser trong worktree này. AC030 quy tắc đảo phiếu giữ lịch sử, không xóa dòng quá khứ; hồi quy thu chi hiện có đạt.
