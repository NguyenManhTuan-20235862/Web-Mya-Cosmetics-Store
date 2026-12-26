# 171.6 — FE-33, FE-37, FE-39 (bằng chứng kỹ thuật; chưa UAT)

## FE-33: SCR-SETTINGS-CASH-001, câu 01–68

Bổ sung sáu cột theo đặc tả; tên quỹ nội bộ và dấu Mặc định giữ cạnh số tài khoản, dòng quỹ tiền mặt vẫn có mặt vì nghiệp vụ đang dùng. Số đếm chỉ gồm BANK; không trình bày số dư ngân hàng thực. Thêm/sửa dùng chung hộp thoại, bộ lọc mã ngân hàng từ danh mục hỗ trợ của API, giữ mã cũ đang chọn; không tự thay đổi lựa chọn khi tìm. Ngừng hoạt động phải xác nhận ở hộp thoại riêng; nút Hủy/quay lại không gửi PATCH; có lỗi giữ form. Quyền, tiền, tồn, công nợ, dữ liệu và schema không thay đổi.

| Câu | Đối chiếu code/kiểm thử (không coi tự động là 68 ca nghiệm thu riêng) |
|---|---|
| 01–04 | Admin-only route và API; `cashbook-workspace.test.ts` “denies staff, wrong Origin, and a non-enabled app”; nút hoặc link chỉ xuất hiện theo quyền; `stage-155-route-smoke.spec.ts` Staff settings redirect. |
| 05–08 | API `listFundSettings` dùng cùng bảng cashbook_cash_accounts; UI không có tab Ví điện tử/phạm vi; `stage-166-cashbook.test.ts` từ chối WALLET. |
| 09–17 | `CashbookSettings.tsx` danh sách, nút thêm, đếm BANK, sáu cột, không số dư, trạng thái và rỗng riêng; SQL `order by created_at desc nulls last,id`. `stage-171-cash-settings.spec.ts` 390/768/1440 và `phone-cards.spec.ts`. |
| 18–32 | Modal và danh mục mã từ API, HTML input text/inputMode numeric với pattern giữ số 0; API schema bắt buộc ngân hàng/tên chủ, ghi chú cho phép rỗng; cặp mã+số unique và retry idempotent, không hỏi OTP/PIN. `cashbook-reconciliation.spec.ts`, `order-settings-links.spec.ts`, `cashbook-workspace.test.ts` “keeps bank numbers as strings, deduplicates account creation and locks versions”. |
| 33–38 | Sửa dùng modal chung; API `updateFund` kiểm tra phiên bản và từ chối đổi mã/số đã được tham chiếu. UI chưa khóa trước hai ô khi có giao dịch vì không có cờ wasUsed trong danh sách; API là chốt cuối. Tên chủ/Ghi chú chỉnh riêng, không đổi tên trên chứng từ cũ. |
| 39–45 | Checkbox hoạt động giữ nghiệp vụ hiện có, hộp xác nhận trước PATCH khi chuyển từ active sang inactive; 3 viewport chứng minh Escape không ghi, API lỗi giữ chú thích, retry cùng requestId, thành công cập nhật trạng thái. API cấm ngừng khi còn số dư hoặc cọc OPEN, cấm xóa đã tham chiếu. `cashbook-workspace.test.ts` “posts/replays an exact transfer and reverses both legs without duplicating money”; “keeps bank numbers…” chứng minh ngừng/xóa quỹ chưa phát sinh. Chưa chạy một ca giao diện riêng cho tái kích hoạt. |
| 46–52 | Kiểm nguồn: cùng catalog cashbook dùng ở POS và các luồng thu chi; quỹ inactive không chọn cho giao dịch mới. `stage-151-counter-permissions.test.ts` quyền; `order-settings-links.spec.ts` Admin/Staff, `cashbook-workspace.spec.ts` tạo tài khoản rồi chọn ngay ở thu chi. Không thêm nút cấp quyền. |
| 53–57 | Kiểm nguồn: `createFund` chỉ INSERT account và audit; không có phiếu thu/chi, số dư ledger bằng 0 khi chưa phát sinh. Số dư đầu kỳ và tổng quỹ giữ nguồn quyết định hiện tại; không chỉnh công thức; P08 mapping thanh toán/thẻ cũ vẫn Pending. |
| 58–68 | Kiểm nguồn: POST/PATCH/remove chỉ bảng tài khoản + audit + operation key; API audit before/after che số tài khoản đầy đủ, không sửa chứng từ lịch sử. Phiếu thanh toán phải xác nhận thủ công. Kiểm thực API trùng và version tại `cashbook-workspace.test.ts`; UI lỗi giữ form, không ghi nếu hủy xác nhận, reuse requestId `stage-171-cash-settings.spec.ts`. Chưa lặp lại mọi biến thể công nợ/tồn/quỹ theo từng nghiệp vụ; không tuyên bố nghiệm thu 68/68. |

P01–P07 có giao diện hiện tại; không suy diễn ảnh tham khảo cũ. P08 giữ Pending theo baseline. Không có kết nối ngân hàng hoặc OTP.

Kiểm cục bộ FE-33: Chromium 16/16 (3 viewport FE-33 + 2 Sổ quỹ + 11 phone cards); PostgreSQL `cashbook-workspace.test.ts` 3 ca lọc đạt: Staff/Origin, chống tạo lặp giữ số 0, đối soát chuyển quỹ và từ chối ngừng khi còn số dư. Typecheck web và ESLint file thay đổi đạt. Nhóm e2e Sổ quỹ chạy lại ở worktree hợp nhất.

## FE-37

`print-templates.ts` dùng nhãn thật theo snapshot SQL (088/092/093), giữ renderer và watermark. Phiếu thu có Người nộp, Phiếu chi Người nhận, cả hai Số tiền và Quỹ mẫu; không nhãn hàng hay nợ. Phiếu kiểm kho chỉ Kho, Tồn trước/Thực tế/Chênh; không khách hàng. Mọi tiền là hằng minh họa; không chạm nghiệp vụ thật.

- Unit `print-templates.test.ts`: 12/12, đủ 11 mẫu + tập định dạng chính xác, nhận diện nhãn, watermark, phủ định nhãn sai.
- PostgreSQL/API `print-snapshots.test.ts`, “lists default print templates for Admin and renders a real trial PDF without document or cash changes”: 1/1 (chỉ chạy ca này, 8 ca ngoài lọc). GET thật 11 PDF: POS A4/K80, trả bán A4/K80, phiếu đặt, vận đơn, nhập, trả nhập, kiểm kho, thu, chi A4. HTTP 200, PDF magic/MediaBox đúng, header ban-in-thu; 401/403 và format không hỗ trợ 422; count print_documents, cashbook entries, POS invoices và stock movements không thay đổi. Không in giấy.

## FE-39: quét trợ năng tự động

`tests/ui/work-pages-layout.spec.ts`, nhóm "171.6 FE-39 scan": 27 route chính × 2 viewport (390, 1440 px) = 54 lượt quét. Dữ liệu UI fixture mẫu tại web thật (Chromium/Vite), không truy vấn dữ liệu thật. Dùng Chromium DevTools Accessibility.getFullAXTree để kiểm tên truy cập đã tính cho nút, ô nhập, liên kết và các điều khiển tương tác; DOM bổ sung kiểm ID trùng, tham chiếu aria-labelledby/describedby, ảnh alt, iframe title, control focusable nằm dưới aria-hidden, lang/title trang, focus sau Tab và độ tương phản chữ trên nền RGB có thể xác định. Ngưỡng chữ 4,5:1 (chữ lớn 3:1), coi <3:1 là lỗi nghiêm trọng; các trường hợp nền phức tạp, opacity/image/gradient, SVG/placeholder, CSS pseudo, phần ẩn và control disabled không thuộc kiểm tra tương phản này.

- Lượt đầu phát hiện liên kết thương hiệu không có tên ở 390 px (11 ca trước khi sửa); biểu tượng M aria-hidden và chữ Mya Cosmetics bị ẩn bởi CSS. Sửa `AppShell.tsx` bằng aria-label "Mya Cosmetics – Tổng quan"; không đổi điều hướng/quyền.
- Lượt mới đầy đủ exit 0: 29/29 Playwright gồm 27 ca quét (54 lượt, **0 blocker / 0 tương phản thiếu trong phạm vi thuật toán**), legacy catalogue và trang mẫu in; không skip, không flaky. JSON attachment lưu kết quả từng kích thước khi chạy. Các màn: Tổng quan, Hàng hóa; POS; NCC, Nhập/Trả nhập và form mới; Kiểm kho/form mới; Thiết lập giá; Phiếu đặt, Hóa đơn, Trả bán; Vận đơn, Quản lý giao/COD; Khách hàng, Nhân viên, Sổ quỹ, Báo cáo; Thiết lập Đơn hàng, Giao hàng, Sổ quỹ, Lịch sử, Mẫu in, Người dùng.
- Không cài gói mới. Quét tự động có phạm vi giới hạn, **không** khẳng định chứng nhận WCAG toàn hệ thống, toàn bộ trạng thái/role, trình đọc màn hình thực, keyboard workflow chi tiết, hay UAT.
- Thêm xác nhận focus trở lại nút Lưu quỹ sau Escape ở dialog xác nhận lồng: riêng 3/3 Chromium 390/768/1440 đạt; typecheck server cũng đạt.
