# Chặng 165 — Bàn giao bản dùng thử lần 1

**Nhánh:** `feature/stage-165-first-trial` (Store); base `d2e3b38772f1753dd63ee2aee371a0ec9cbbecd8`, sau PR #85 ui-leftovers. Không sửa Origin, main, dev database hoặc production. Chủ dự án review, quyết định sửa/merge. Kết luận **chưa nghiệm thu người dùng, chưa được deploy**.

## Ma trận công việc

| Mã | Tiêu chí | Kết luận | Bằng chứng |
|---|---|---|---|
| 165.5 | ADR 0022, decision log, đặc tả và rule nhất quán | Đạt | [ADR 0022](../adr/0022-stage-165-staff-delivery-returns.md); DEC-165-001–005, quyền mặc định tắt. |
| 165.1 BE-16/17 | Sáu quyền mới, phụ thuộc, phạm vi người tạo/phụ trách, cấp/thu hồi; API từ chối ngoài phạm vi | Đạt kỹ thuật | Migration 113 chỉ thêm định nghĩa; down/up khi chưa có grant, từ chối rollback khi có grant. `delivery-workspace.test.ts` 22/22, `stage-145-security.test.ts` 8/8. |
| 165.1 BE-16/17 | Staff không bán thiếu/giảm giao trực tiếp, thu trước cần quyền thu; giữ giảm đã chốt của phiếu đặt | Đạt API | Đơn đặt 30.000 giảm 3.000 chuyển giao thành 27.000; booking ngoài phạm vi 404; tối thiểu danh mục chọn tài khoản nhận khi quyền thu, không có số dư/quỹ chi tiết. |
| 165.1 BE-17 | Nhận trả tại quầy hoặc đơn đã giao; ghi tồn một lần, nợ/hoàn đúng nguồn, Staff không chi hoàn; Admin lọc chờ hoàn | Đạt kỹ thuật | Test PostgreSQL thực: gọi trực tiếp COD, hãng nợ, hoàn tiền, hủy, phân phụ trách bị chặn; tồn, nợ, quỹ không đổi; replay POS và đơn giao không ghi hai lần. |
| 165.1 FE-14/15 | Menu theo quyền, POS Staff bán giao, luồng Admin cấp quyền → Staff giao, nhận trả → Admin hoàn | Đạt kỹ thuật | Chromium actual browser 2/2 (ca mới 9,6s); quyền bị thu hồi chặn. |
| 165.1 FE-14/15 | In chứng từ thuộc phạm vi Staff | Đạt kiểm soát API; chưa đủ nghiệm thu thao tác | Có quyền + phạm vi đọc source; thiếu quyền 403, ngoài phạm vi 404, PDF pending trả 409. Bản dùng thử render PDF A4/K80; chưa kiểm tải bytes PDF READY dưới phiên Staff đối với mọi loại. |
| 165.1 FE | Chuyển phiếu đặt giảm giá từ màn Staff | Đạt kỹ thuật (sửa sau review) | Nút hiện theo `shipment.create`; Staff chỉ nhận `availableDepositVnd`, không gọi phiếu thu cọc. `stage-165-booking-delivery.spec.ts` 2/2; API đơn 27.000 trừ cọc 7.000 còn COD 20.000. |
| 165.2 BE-13 FE-11/12/13 | Thêm khách nhanh POS/phiếu đặt, form dùng chung, trường theo settings, chọn hồ sơ đã có hoặc xác nhận tạo mới, giữ giỏ/tab, gửi lặp | Đạt kỹ thuật | `customer-directory-http.test.ts` 9/9; Chromium desktop/mobile 3/3 ca mới và 5/5 ca UI cũ; request ID giữ nguyên, trùng số chuẩn hóa 0/+84; thiếu quyền API 403 và nút ẩn. Actual HTTPS Staff bấm thêm khách thành công. |
| 165.3 TEST-08 | Hóa đơn tìm tên hàng phổ biến, Sổ quỹ trang sâu | Đạt | 30 lượt/ca, bản tích hợp p95 271,04 và 59,99 ms, trước 670,39 và 543,09 ms. 18/18 digest toàn payload (thứ tự, dòng tổng, count) khớp. |
| 165.3 TEST-08 | Mọi danh sách/tìm kiếm p95 <500ms | **Chưa đạt** | 45/46 ca x30 dưới 500; lọc khoảng nợ khách 1.128,25 ms, kiểm lại yên tải 607,37 ms. Query nợ không đổi, không nới ngưỡng; [chi tiết](stage-165-performance.md). |
| 165.4 | Dữ liệu 40 SKU/10 khách/3 NCC, hai Staff, tất cả nghiệp vụ mẫu; dựng mới/refuse reseed | Đạt kỹ thuật | Seed qua hàm nghiệp vụ, marker READY, từ chối chạy lại/dữ liệu không đánh dấu; 12 trạng thái vận đơn; chứng từ cùng ngày vì DEC-PND-001. Docker Compose HTTPS thật, Node xác minh CA/hostname. |
| 165.4 | 12 kịch bản và số liệu đối chiếu, tài liệu/ảnh | Đạt kỹ thuật; chưa nghiệm thu khách | [12 kịch bản](../huong-dan/kich-ban-dung-thu.md), [bằng chứng](stage-165-trial-proof.md), 8 ảnh màn thật. Thực chạy kết hợp thao tác Chromium và API qua phiên xác thực, không phải 12 luồng all-click do khách thực hiện. |
| 165.5 | Handoff, CI và review | Chờ CI/review | Bản này là kết quả trước CI, không xác nhận thay chủ dự án. |

## Kiểm tra cục bộ

- Pin dependency theo lockfile, cài offline; codegen OpenAPI bằng `corepack pnpm --filter @mya/api-client api:generate`, không có diff client sau sinh lại.
- Lint toàn repo, typecheck 3 workspaces; unit **150/150 (39 files)**; build production 328 modules, Vite cảnh báo chunk >500 kB (không nới threshold). Ban đầu gate module-boundaries phát hiện vòng delivery/sales; tách kiểm phạm vi dùng chung sang identity, unit gate qua.
- 11 suite integration đã chọn trên PostgreSQL test riêng: 93 ca. Lần đầu 91/93 (Admin nguồn không hợp lệ đổi 409→404 ngoài ý định, một test report timeout 30s); giữ nguyên mã lỗi Admin, scope Staff 404; chạy lại `invoice-pos.test.ts` **22/22** cùng timeout, `delivery-workspace.test.ts` **22/22** với kiểm migration 113. 93 ca đạt qua các lượt, không cộng test chạy lặp, không gọi đây là full integration. 10 suite còn lại đã đạt trên mã tích hợp trước sửa guard đối với Admin. Toàn bộ integration CI chạy trên stack tách riêng; không sử dụng RustFS dev có sẵn.
- UI: 3/3 mới + 5/5 cũ (Chrome mock API); Chromium e2e quyền giao/nhận trả 2/2 trên code trước khi di chuyển helper không đổi hành vi; trial HTTPS 12 ca kỹ thuật mixed API/browser. Local chưa chạy trọn bộ UI/E2E.
- Dữ liệu thử ban đầu: stock 3.497 = ledger 3.497, quỹ 620.000đ, nợ POS 70.000đ. Sau các kịch bản: stock 3.498 = ledger 3.498, quỹ 730.000đ, nợ POS 160.000đ, nợ NCC tổng 175.500.000đ, doanh thu snapshot tăng đúng 100.000đ. Chỉ số tổng hợp, không dữ liệu thật.
- Fixture test, backup test setup và HTTPS sample riêng được dọn; dev stack người dùng không bị dừng/sửa. Không có secrets thật/credentials trong PR hoặc ảnh.

## Còn mở

1. TEST-08 lọc khoảng nợ khách còn p95 607,37 ms ở lượt kiểm lại; chưa đủ tiêu chí mọi danh sách. Hai mục tối ưu 165.3 đạt.
2. Chưa có người dùng bấm xuyên suốt cả 12 kịch bản, kiểm máy in thật, và tải PDF READY theo đủ loại dưới Staff; không suy diễn nghiệm thu từ API.
3. CI toàn bộ Store và workflow Origin two-system phải xem kết quả đúng commit PR. Không sửa repo Origin; không tự merge, rerun CI đỏ hay deploy sau bàn giao.
4. Dữ liệu thật chặng 159, staging/UAT/Go 161–162, tiêu chí 166, báo cáo 167 vẫn ngoài phạm vi.

## Sửa sau review — 25/12/2026

- Ghép `main` có PR #87. Tiền đã thu, còn phải thu (dòng, tổng, chi tiết, tệp xuất) chỉ Admin; nhánh tìm hàng rộng trên 1.000 hóa đơn cũng trả tổng còn phải thu, có test so với danh sách không lọc.
- `shipment.view` bắt buộc kèm `customer.sensitive.view`, chặn cả lúc lưu quyền và ở API.
- Staff có `shipment.create` lập được đơn giao từ phiếu đặt trên màn hình.
- Hướng dẫn dùng tên quyền trên màn thay cho mã.
- Kiểm tại máy: unit 150/150, 14 suite tích hợp liên quan, giao diện 56/56, Chromium giao hàng 2/2. Chưa đo lại p95 sau khi ghép PR #87.
