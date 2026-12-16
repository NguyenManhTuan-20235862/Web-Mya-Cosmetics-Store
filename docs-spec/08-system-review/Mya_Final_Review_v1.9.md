# Final Review — Mya Cosmetics v1.9 (candidate)

**Kết luận:** Đủ văn bản theo chỉ mục Thiết lập, đủ để đóng giai đoạn phục hồi nguồn 955 điều khoản. Chưa đạt điều kiện gắn nhãn Final Functional Baseline v2.0 không giới hạn: RET-002 Draft, các gate nghiệp vụ và kiểm thử chi tiết vẫn mở. Có thể bắt đầu thiết kế kỹ thuật phần đã chốt; không kích hoạt nhánh Pending.

## 1. Kiểm tra nguồn và phạm vi

- ZIP đầu vào: 385 file; CRC đạt; SHA-256 `b9dd2abe0758a1d0c86127533c23f63cdd42a2c204163aa4f047ac0b42908f93`.
- 44 Screen Spec Markdown ở 9 module. 13 trang Thiết lập. 43 baseline giới hạn + RET-002 Draft theo danh mục nguồn.
- Đối chiếu 955 mã duy nhất và dãy số từng trang với tài liệu nguồn: 955/955 khớp nội dung sau chuẩn hóa khoảng trắng. 8 TXT có bản tải lên trùng byte: 8/8, tổng 520 câu. 435 câu còn lại đối chiếu nội bộ với spec/decision register trong ZIP, không có transcript độc lập để chứng minh nguyên văn chat.
- Không kiểm chứng lại ảnh KiotViet hoặc mọi lượt trao đổi cũ; không kiểm thử ứng dụng.

| Trang | Số câu | Khớp nguồn | Nguồn |
|---|---:|---:|---|
| SCR-SETTINGS-PURCHASE-001 | 35 | 35 | [01-reference-analysis/thiet-lap/recovered-v1.6/mua-hang-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.6/mua-hang-source.txt) |
| SCR-SET-ORDER-001 | 85 | 85 | [01-reference-analysis/thiet-lap/recovered-v1.6/don-hang-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.6/don-hang-source.txt) |
| SCR-SETTINGS-CUSTOMER-001 | 66 | 66 | [01-reference-analysis/thiet-lap/recovered-v1.6/khach-hang-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.6/khach-hang-source.txt) |
| SCR-SETTINGS-CASH-001 | 68 | 68 | [01-reference-analysis/thiet-lap/recovered-v1.7/so-quy-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.7/so-quy-source.txt) |
| SCR-SETTINGS-DELIVERY-001 | 52 | 52 | [01-reference-analysis/thiet-lap/recovered-v1.7/giao-hang-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.7/giao-hang-source.txt) |
| SCR-SETTINGS-STORE-001 | 64 | 64 | [01-reference-analysis/thiet-lap/recovered-v1.7/thong-tin-cua-hang-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.7/thong-tin-cua-hang-source.txt) |
| SCR-SETTINGS-CURRENCY-001 | 60 | 60 | [01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-tien-te-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-tien-te-source.txt) |
| SCR-SETTINGS-USER-001 | 90 | 90 | [01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-nguoi-dung-source.txt](../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-nguoi-dung-source.txt) |
| SCR-SETTINGS-SECURITY-001 | 70 | 70 | [02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) |
| SCR-SETTINGS-LOCK-001 | 70 | 70 | [02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) |
| SCR-SETTINGS-AUDIT-001 | 105 | 105 | [02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) |
| SCR-SETTINGS-GOODS-001 | 105 | 105 | [07-management/decisions/settings-goods-decisions-v1.0.md](../07-management/decisions/settings-goods-decisions-v1.0.md) |
| SCR-SETTINGS-PRINT-001 | 85 | 85 | [02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) |

## 2. Rà soát 9 module

Đối chiếu quy tắc cấp hệ thống, chỉ mục module, BR nguồn và nhóm điều khoản liên quan; không tuyên bố đã kiểm từng yêu cầu của các module ngoài Thiết lập.

| Module | Screen Spec | Quy tắc / phát hiện | Điều kiện còn mở |
|---|---:|---|---|
| Tổng quan | 1 | BR-REV và SFB-06; thực thu, cọc hợp lệ, COD thực nhận; khác basis giao dịch. | G03/G07/G08 |
| Hàng hóa | 4 | SFB-01, SGO, BR-IC: cấm xuất vượt tồn, WAC, phiếu DRAFT trung lập; không nhóm khách trong bảng giá. | G01/G08; xóa/ngừng/in tem và lô/HSD theo nguồn |
| Mua hàng | 6 | PUR 11–28: chi phí nhập chưa bật; BR-IMP2-15/17 và BR-RET-39 giữ rounding nguồn; trả nhập không vượt tồn. | G01/G03/G05/G08 |
| Đơn hàng | 10 | ORD 9–18, SFB-01/02/04/08, DEL 28–39: đặt trung lập, xuất khi Đã lấy hàng, không tự COD/hoàn tiền. RET-002 vẫn Draft. | G01–G05; giới hạn trả hàng & thu khác Pending |
| Khách hàng | 1 | CUS 7–14, 31–44, BR-CUS-011: bỏ nhóm, validation chung, điều chỉnh nợ không sinh tiền. | G03/G08; cảnh báo nợ Pending |
| Nhân viên | 1 | USER 1–9, 40–60, 75–90: một employee/account, Admin/Staff, quyền chi tiết, snapshot. | G06; Admin bổ sung, mapping API |
| Sổ quỹ | 1 | CASH 6,49,57, BR-CASH-001/008/011: không ví, bank bắt buộc chuyển khoản mới, một cash event, transfer cặp. | G03/G05/G08; mapping thẻ/lịch sử |
| Báo cáo | 7 | 7 loại, BR-REPORT-005 / BR-RSALES-003; cùng basis/kỳ/scope mới đối soát, không báo cáo tài chính/Kênh bán. | G07/G08/G06 |
| Thiết lập | 13 | 13 trang, 955 điều khoản; VND, Admin/Staff, lock, audit, in; nguồn đủ từng câu, chưa đủ mọi contract. | 109 mục mã + 10 gate hệ thống (không cộng thành unique toàn hệ thống) |

## 3. Đối chiếu quyết định và mâu thuẫn

Không sửa văn bản nguồn. Chỉ mục dưới đây xác định chính sách hiện hành theo SFB và các quyết định Thiết lập; phần chưa có hợp đồng không tự chốt.

| ID | Mức độ | Nguồn điều khoản | Kết luận | Xử lý / gate |
|---|---|---|---|---|
| FR-01 | P0 | SFB-01 / ORD 9–18 / BR-BOOK-03 | Cấm xuất vượt tồn; đặt vượt tồn không giữ hàng. Mốc ghi thực kiểm đồng thời. | Đã chốt policy; G01 chưa đóng; không dùng cảnh báo cũ để cho xuất. |
| FR-02 | P0 | DEL-D54 / SFB-01 / DEL 28–39 | Xuất tại Đã lấy hàng; hoàn kho chỉ thực nhận hợp lệ đã xuất; không trùng trả bán. | G01/G02/G04: state machine và posting cần hoàn tất. |
| FR-03 | P0 | SFB-02 / BR-SRET-11 / RET-002 | Nhận hàng và hoàn tiền độc lập; trả theo hóa đơn, cap lũy kế. | RET-002 Draft, đổi hàng/trả nhanh chưa bật. |
| FR-04 | P0 | SFB-03/04 / BR-CASH-008/009/010 / BR-SHIP-09/11 | Tiền thực nhận một event; cọc allocation không thu lại; giao thành công không đồng nghĩa thu COD. | G03/G04: ID, custody, partial, fees, reconciliation. |
| FR-05 | P0 | LOCK 16/46/47 / ORD 38–49 | Cấm dời ngày giao dịch đã khóa; riêng nháp kiểm kho câu 46 cho chuyển ngày hợp lệ trước cân bằng. | Giữ quy tắc nguồn; cần contract phân biệt nháp chưa posting và posted; TC khóa 06 BLOCKED, không suy rộng ngoại lệ. |
| FR-06 | P0 | USER 51/54/63/81/83 / SEC / AUDIT 72 | Hai role cố định, Admin bổ sung Pending; quyền giá giữ giới hạn Admin-only. Audit không tạo quyền role mới. | G06; owner-only không mở cho Admin bổ sung; mapping action/state/field/scope/API. |
| FR-07 | P0 | CURRENCY 23–36 / BR-IMP2-15/17 / BR-RET-39 / SFB-07 | Decimal, WAC ≥6 decimal, HALF_UP, thực thu/chi/nợ VND nguyên; display 0–4 chỉ hiển thị. | G08: scale chính xác, điểm rounding, tie-break và dữ liệu tồn âm. Không làm tròn cost theo display. |
| FR-08 | P1 | SFB-06 / BR-REV / BR-REPORT-005 / BR-RSALES-003 | Phân biệt basis thực thu/giao dịch; phí thu hộ không doanh thu. | G07: cutoff, fixture đối soát cùng basis, tránh ghép cost khác kỳ. |
| FR-09 | P1 | CUS 7/13/14 / pricing-rules.md | Nhóm khách hàng bỏ; bảng giá Ưu đãi và giảm giá hóa đơn giữ. | PRICE-D31/D33 phần nhóm đã supersede; không tái mở loyalty/voucher/coupon web quản lý. |
| FR-10 | P1 | CASH 6/43/45/49/57 / BR-CASH-001 | Không ví; tài khoản bank không xóa khi đã tham chiếu, chuyển khoản mới chọn bank. | P08 mapping thẻ/lịch sử chưa gắn tài khoản; không tự migrate. |
| FR-11 | P1 | ORD 50–64 / PUR 11–20 / CUS 45–54 | Thu khác mặc định tắt, chi phí nhập và cảnh báo công nợ chi tiết Pending. | Không tự kích hoạt các nhánh mở; giữ nghiệp vụ gốc. |
| FR-12 | P1 | STORE PENDING-04 / PRINT 51/53/83 | In lại dùng dữ liệu chứng từ lịch sử; nguồn nhận diện shop riêng. | Không suy ra snapshot logo/tên/địa chỉ shop khi in lại; giữ Pending. |
| FR-13 | P1 | SFB-08 / ORD 79–85 / INV2-D14–16/D84 | Bỏ Kênh bán toàn hệ thống, không chi nhánh/đối tác/HĐĐT. | Override đã có; G09 kiểm API/UI/export & tương thích lịch sử. |
| FR-14 | P1 | AUDIT 77–84 / SEC 9–30 | Xuất Audit luôn reauth owner; export khác theo policy + quyền; in thường không phải export. | Recovery, retention, event mapping Pending; không tự purge. |
| FR-15 | P2 | ORD 65–78 / mã chứng từ module nguồn | Mã HD/DH/TH tăng dần, riêng bộ đếm, không tái dùng/reset, không giới hạn 6 chữ số. | Hợp đồng concurrent unique và failure/retry cần thiết kế; không thay prefix nguồn khác. |
| FR-16 | P1 | CURRENCY 48 / SFB-07 / UOM inventory | Định dạng tiền không áp dụng SL/%/UOM. | Precision UOM và quy đổi vẫn gate G08. |

Nguồn đối chiếu: [SFB](System_Functional_Baseline_v1.0.md) · [Override](System_Override_Index_v1.0.md) · [Reconciliation](reviews/System_Decision_Reconciliation_v1.4.md) · [BR Thiết lập](../04-business-rules/settings-cross-cutting-rules-v1.5.md) · [Decision trace](../07-management/traceability/settings-decision-trace-v1.8.md).

## 4. Truy vết và nghiệm thu

- [TSV truy vết 955 điều khoản](../07-management/traceability/settings-requirement-br-ac-tc-v1.9.tsv): từng dòng có nguồn, số dòng nguồn, BR ở điều khoản đã duyệt, kỳ vọng nghiệm thu và TC tham chiếu. Không tự cấp mã BR chuẩn mới. 105 AC/TC Hàng hóa có cặp theo câu từ nguồn; 850 câu còn lại liên kết tới ca nhóm, không phải 850 ca chi tiết.
- [Kế hoạch ca nhóm](../06-testing/settings-final-review-ac-tc-v1.9.md): 74 ca nhóm thiết kế bổ sung; tất cả NOT RUN, nhánh Pending BLOCKED. Các ca nhóm là đề xuất, cần QA tách tiếp theo từng action, state, lỗi, dữ liệu.
- 31 tài liệu kiểm thử Markdown gốc được bảo toàn. [Danh mục tài liệu v1.8](System_Traceability_Catalog_v1.8.md) dẫn nguồn module. Chưa xác nhận RTM toàn bộ 44 màn theo từng FR/BR/AC/TC, chưa chạy UAT.

## 5. Pending và release gate

- 109 khóa phạm vi duy nhất trong register Thiết lập (gồm 7 SGO-DEP). Triage nguồn giữ nguyên, đề xuất phân loại lại 39 mục X: B=41, N=68. B chặn nghiệp vụ liên quan, không mặc nhiên chặn cả dự án. Không đóng/xóa mục nào. [Register v1.9](../07-management/pending-settings-review-v1.9.md).
- G01–G10 giữ nguyên theo SFB; không cộng 109+10 thành tổng Pending duy nhất toàn hệ thống. Register module ngoài Thiết lập còn nguyên; chưa chuẩn hóa tất cả mã trùng và tham chiếu lịch sử ngoài phạm vi này.
- Điều kiện bắt đầu technical design: dùng source/override, lập state machine và ledger contract, RBAC matrix, precision/rounding, audit mapping. Chỉ bật phần posting/đổi trả/COD sau khi các gate liên quan được xử lý và kiểm thử.

## 6. Quyết định phát hành tài liệu

**Không gắn tên Final Functional Baseline v2.0.** Đây là gói Final Review Candidate v1.9, có thể sử dụng làm đầu vào thiết kế phần đủ nguồn. Không đổi quyết định nghiệp vụ, không sửa code, không truy cập ổ D, không deploy. Chỉ bổ sung báo cáo/trace/ca nhóm/triage và điểm vào README.

- Kiểm tra đường dẫn Markdown tương đối (không anchor/URL ngoài): 4780 lượt, 0 đích thiếu. Input theo cùng bộ đếm: 4571 lượt, 0 thiếu.
- 385 file gốc; 4 file mới (report, TSV, ca nhóm, triage), 1 README cập nhật; không xóa file. CRC kiểm tra sau đóng gói.
