# Tổng quan · Chặng 125 · Nguồn doanh thu và đối soát

Mốc đọc mã: `32a1631` trên `feature/store-dashboard-foundation`, sau chặng 123–124. Phạm vi BE-20/FE-18: chốt hợp đồng đọc để dùng cho chặng 126–127, chưa mở chỉ số tài chính, không đổi API, migration hoặc cấu hình. Xem [checklist 123–124](stage-123-dashboard-foundation.md), [BR-REV](../../../docs-spec/04-business-rules/revenue-rules.md), [SFB-06](../../../docs-spec/08-system-review/System_Functional_Baseline_v1.0.md), [ADR 0013](../../adr/0013-payment-and-cod.md) và [ADR 0017](../../adr/0017-report-scope.md). Các ADR ưu tiên hơn mô tả cũ ở BR-REV về Báo cáo Bán hàng.

## 1. Ba cơ sở số liệu, không dùng thay cho nhau

| Màn / cơ sở | Công thức, mốc ghi nhận |
| --- | --- |
| **Tổng quan · Tiền hàng đủ điều kiện** | Doanh thu gộp trong phạm vi chỉ số = phần tiền hàng sau giảm giá đã thu hoặc cọc đã phân bổ hợp lệ; trừ **tiền hàng thực hoàn** để ra doanh thu thuần. Không phải tổng mệnh giá hóa đơn hay toàn bộ tiền vào quỹ. |
| **Báo cáo Bán hàng · Ngày bán, ADR 0017** | Theo ngày hóa đơn được ghi nhận và ngày ghi nhận phiếu trả. Bao gồm hóa đơn còn nợ/chờ COD; loại hóa đơn hủy và phí giao hàng. Cột Đã thu/Còn phải thu lấy theo phân bổ tại thời điểm lập báo cáo. Lợi nhuận gộp dùng doanh thu thuần theo giao dịch trừ giá vốn ròng lịch sử cùng phạm vi; không lấy tiền thu Dashboard trừ giá vốn. |
| **Sổ quỹ · Ngày tiền thực vào/ra** | Phiếu thu/chi đã ghi theo tài khoản và `posted_at`, gồm cả cọc chưa phân bổ, phí hãng, các khoản thu/chi ngoài bán hàng và chuyển quỹ theo từng tài khoản. Không cộng cấn cọc lần thứ hai, không biến giảm nợ thành phiếu chi. |

## 2. Bảng nguồn và cổng đủ điều kiện

| Luồng | Khóa, nguồn và mốc dùng cho Tổng quan | Trạng thái phạm vi |
| --- | --- | --- |
| POS tiền mặt / chuyển khoản / kết hợp | Mỗi PT đủ điều kiện một lần theo `cashbook_cash_entries.id` và `posted_at`, nối FK `invoice_id` tới `sales_pos_invoices`; đối chiếu `sales_pos_tenders`, quỹ và `invoiceSettlement`. Lấy tiền ghi quỹ sau tiền thối, không lấy số khách đưa hoặc tổng hóa đơn. | Có nguồn trên luồng test. Không nhân số tiền khi nối nhiều dòng hàng, tồn, PT hoặc PC. Chứng từ cũ chỉ vào phạm vi nếu liên kết nguồn và cân bằng được chứng minh. |
| POS trả thiếu | Chỉ PT đã ghi vào doanh thu. `sales_pos_receivables` là khoản nợ ban đầu, không phải tiền. Khoản thu nợ sau chỉ đủ điều kiện khi có PT mới và phân bổ nguồn tới hóa đơn; khóa theo phần phân bổ có định danh, không cộng cả PT tổng và chi tiết. Không lấy chênh lệch nợ hoặc PT thủ công làm tiền hàng. | POS trả thiếu có nguồn. Thu nợ sau, phân bổ nhiều hóa đơn, điều chỉnh và nợ đầu kỳ: chưa có nguồn tổng hợp đã kiểm chứng, giữ mở. |
| Cọc Phiếu đặt | PT cọc độc lập chỉ vào Sổ quỹ; khi chuyển thành hóa đơn hợp lệ, đưa số `cashbook_deposit_allocations.amount_vnd` vào Dashboard theo `posted_at` của phân bổ, khóa bởi `receipt_id` của phân bổ, đối chiếu Phiếu đặt và hóa đơn đích. Không cộng lại PT cọc gốc. Hoàn cọc chưa phân bổ không phải trả hàng bán. | Có nguồn cọc quầy qua kỳ trong test. Không suy rộng sang Origin hoặc nhận trước có phí giao hàng. |
| COD | `delivery_cod_allocations.id` → `delivery_cod_batches.posted_at` → `shipments` → `delivery_invoices`; đối chiếu PT `DELIVERY_COD` và PC `DELIVERY_COD_FEE` bằng `delivery_cod_id`. Chỉ vận đơn hoàn tất được xác nhận thu. COD dự kiến, xuất kho, giao thành công, giảm COD do chuyển hoàn mà chưa thu đều không phải tiền. | Với phí thu khách bằng 0, `gross_vnd` đã đối soát là phần tiền hàng; `net_vnd` là số về quỹ, không dùng thay tiền hàng. Với phí thu khách > 0 và thu đủ, tổng tiền hàng bằng `goods_vnd`, nhưng nhiều lần thu qua ngày vẫn cần phân bổ trước khi đưa vào bucket. **Không đưa nhánh COD có phí vào số kỳ** cho tới khi có phân bổ phần hàng/phí theo từng lần; không tự ưu tiên trừ phí trước/sau. Không trừ PC phí hãng vào doanh thu hàng. |
| Trả hàng bán | `sales_pos_returns.completed_at` là ngày ghi nhận phiếu trả cho Báo cáo Bán hàng; `sales_pos_return_postings.debt_offset_vnd` giảm nợ gốc, `refund_due_vnd` là nghĩa vụ chưa chi. Dashboard chỉ trừ PC thực chi mà `sales_pos_return_disbursements.voucher_id` xác nhận có PT trực tiếp gốc hợp lệ, đúng quỹ và phiếu trả, theo ngày `cashbook_cash_entries.posted_at` của PC. | Có nguồn RET-001 cho POS trực tiếp. Hoàn cọc, RET-002, hoàn sau đối soát COD, hoàn có phí, dữ liệu cũ không chứng minh được và nghĩa vụ chưa chi không tự nhận diện qua phiếu chi chung. |
| Chống trùng và tính nhất quán | Chuẩn hóa thành các dòng sự kiện có khóa theo loại nguồn + ID, số nguyên VND, thời điểm, hóa đơn, kho và hướng thu/hoàn. Tiền và số hóa đơn lấy cùng lát dữ liệu đã cấp quyền. Một PT có nhiều kiểm chứng không thành nhiều sự kiện; loại trừ bản ghi đảo/hủy chỉ khi quy tắc vòng đời có chứng từ đối ứng được xác minh. | Nguồn đối soát hiện có là [invoiceSettlement](../../../apps/server/src/modules/cashbook/invoice-settlement.ts) và [reconciliation](../../../apps/server/src/modules/cashbook/reconciliation.ts). Không dùng kết quả OK toàn quỹ thay xác minh chi tiết. Không sửa chứng từ thật để cân số. |

Nguồn chạy hiện vẫn nằm trong các luồng được bảo vệ bằng fixture; bật Dashboard thật cần nguồn dữ liệu được chứng minh, không dùng dữ liệu mẫu và không gỡ cổng ở chặng 125. Xem [POS](../../../apps/server/src/modules/sales/invoice-directory.ts), [cọc](../../../apps/server/src/modules/cashbook/booking-deposits.ts), [COD](../../../apps/server/src/modules/delivery/settlement.ts), [trả hàng](../../../apps/server/src/modules/sales/return-refund.ts) và [cổng ứng dụng](../../../apps/server/src/bootstrap/app.ts).

## 3. Hợp đồng bàn giao cho 126 và 127

- Hôm nay: **Doanh thu** là tổng khoản thu đủ điều kiện, kèm số hóa đơn duy nhất có khoản thu dương trong ngày (không đếm phiếu hoàn là hóa đơn bán). Nếu một hóa đơn thu hai ngày thì mỗi ngày đếm một lần; không dùng tổng số đếm ngày làm số hóa đơn duy nhất của cả kỳ. **Trả hàng** là trị tuyệt đối tiền hàng thực hoàn trong ngày; **doanh thu thuần** = doanh thu − trả hàng, được âm kể cả ngày chỉ có hoàn tiền.
- Hai thẻ so sánh dùng **doanh thu thuần**: hôm nay tới thời điểm chốt so với **toàn bộ hôm qua**, và từ đầu tháng tới hôm nay so với cùng kỳ tháng trước. Tính tỷ lệ thay đổi trên kỳ gốc dương, không chia 0; trả `—` khi kỳ gốc 0. Kỳ gốc âm, tháng lệch ngày và chi tiết cuối kỳ cùng kỳ giữ `—` tới khi DEP-DASH-011 chốt; không tự kéo ngày. Xem [FT-DASH-001](../../../docs-spec/03-feature-specs/dashboard/FT-DASH-001-sales-summary.md).
- Múi giờ `Asia/Ho_Chi_Minh`, cắt ngày 00:00, khoảng lọc nửa mở [đầu kỳ, đầu ngày sau kỳ), cùng một mốc đọc cho cả thẻ. Ngày/giờ/thứ ở biểu đồ lấy cùng tập sự kiện và bộ lọc, không dùng thời gian của trình duyệt. Chỉ điền 0 cho ô/kỳ được xác nhận đầy đủ không có sự kiện; lỗi, thiếu quyền, nguồn hoặc phạm vi chưa phủ phải hiện riêng, không ẩn phần thiếu dưới một con số có vẻ đầy đủ.
- Phiên đầu triển khai tài chính chỉ Admin; kiểm phía server trước truy vấn và tổng hợp. Không suy quyền tài chính từ quyền xem hàng/kiểm kho. Chưa mở dữ liệu Staff theo doanh số toàn cửa hàng; dùng phạm vi quyền và một mốc đọc nhất quán trước khi mở thêm. Không trả PII hoặc số tài khoản trong payload tổng.

## 4. Ca đối soát bàn giao

| Ca | Kỳ vọng Dashboard | Đối soát độc lập |
| --- | --- | --- |
| POS 1.000.000, thu 300.000 ngày A và PT mới 700.000 ngày B, gửi lặp | A +300.000, B +700.000, mỗi ngày đếm 1 hóa đơn; retry không tăng. | Hóa đơn theo ngày bán +1.000.000 một lần. **Ca 700.000 kỳ sau chờ nguồn phân bổ thu nợ**; split tender cùng ngày đã có kiểm thử nguồn. |
| Cọc 100.000 ngày A, chuyển hóa đơn 350.000 ngày B và thu 250.000 | A không có doanh thu, B +350.000, 1 hóa đơn. | Quỹ +100.000 ngày A, +250.000 ngày B, không phát PT 100.000 lần hai. |
| Giao thành công ngày B, xác nhận COD ngày C: phải thu 330.000 gồm 30.000 phí thu khách, nhận ròng 270.000, hãng giữ 30.000 | B không ghi tiền; C **chưa đủ dữ liệu phân bổ phần hàng/phí**. Ca đối chứng phí thu khách 0: C chỉ cộng PT đã khớp, không dùng tiền ròng. | PT 300.000, PC 30.000, tăng quỹ 270.000, còn 30.000 phải thu. Ngày tạo/giao không phát phiếu. |
| Hóa đơn 1.000.000, đã thu 700.000, nợ 300.000, trả 400.000 ngày B, hoàn 100.000 ngày C | B không trừ doanh thu thực thu nếu chưa chi. C −100.000, 0 hóa đơn bán nếu không có giao dịch thu; retry không giảm thêm. | Báo cáo theo ngày bán giảm 400.000 ngày B; nợ gốc giảm 300.000; Sổ quỹ chỉ −100.000 vào ngày chi. |
| Dữ liệu giả lập chung: bán 2 × 150.000, giá vốn 110.000/đv, nhận đủ ngày A; ngày B trả 1 đơn vị bán được; ngày C hoàn 150.000 | Theo thứ tự +300.000, 0, −150.000; cả kỳ thuần 150.000, tổng Theo ngày/Giờ/Thứ bằng nhau. | Báo cáo thuần 150.000, giá vốn ròng 110.000, lợi nhuận gộp 40.000 trên cả kỳ; tăng tồn một đơn vị tại B, quỹ ròng +150.000 cả kỳ. Đây là fixture bàn giao, không phải kết quả chạy Dashboard. |
| 23:59:59 / 00:00:00 VN; không có bản ghi; lỗi nguồn / Staff | Hai ngày khác nhau; 0 chỉ khi nguồn kiểm chứng rỗng; lỗi và từ chối khác 0. | Toàn bộ hôm qua gồm giờ muộn hơn mốc đọc hôm nay; giữ các ca AC/TC [Dashboard](../../../docs-spec/06-testing/dashboard-test-cases.md). |

## 5. Bằng chứng tại chặng 125

Chạy lại `corepack pnpm exec vitest run tests/integration/invoice-pos.test.ts tests/integration/cashbook-workspace.test.ts tests/integration/delivery-workspace.test.ts --testTimeout 30000`: **38/38** trên PostgreSQL 18 / ICU, loopback, database riêng `dashboard125_test`. Có kiểm split tender, phần nợ không sinh PT, cọc qua kỳ, COD có PT/PC riêng, hoàn nhiều lần và retry không ghi trùng. Đây là kiểm lại **nguồn phát sinh chứng từ**; chưa có truy vấn Dashboard để kiểm các KPI, fixture chung và quyền đọc tổng ở chặng 126. Không chạy test giao diện, build hay sinh OpenAPI cho commit chỉ tài liệu.

## 6. Checklist

- [x] Đối chiếu BR-REV, ADR, migration và nguồn POS, cọc, COD, trả hàng; phân biệt rõ ba cơ sở.
- [x] Chốt bản đồ nguồn, khóa chống đếm trùng, cắt kỳ, trạng thái thiếu nguồn và ca bàn giao.
- [x] Chặng 126–127 đã kiểm payload, quyền và tổng ba chế độ biểu đồ trên PostgreSQL thử. Chủ shop nghiệm thu phạm vi thử ngày 21/12/2026. Xem [bằng chứng](stage-130-dashboard-acceptance.md).
- [ ] Không đóng toàn bộ DEP-DASH-001/002/003/009/011: còn dữ liệu cũ, thu nợ theo hóa đơn, COD có phí, hoàn sau COD, phạm vi Staff, kỳ gốc âm và tháng lệch ngày. Không đóng BE-20/FE-18 hay nghiệm thu live ở chặng này.
