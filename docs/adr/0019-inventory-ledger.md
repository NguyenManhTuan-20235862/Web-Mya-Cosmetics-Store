# ADR 0019 · Sổ kho dùng chung cho Store

**ARC-01 · Chủ shop duyệt ngày 12/12/2026.** Phạm vi gồm DB-01, DB-02, BE-02 và ca kiểm TEST-01. Kiểm chứng trên dữ liệu thử trước khi triển khai.

## Quyết định

Một SKU có một số dư cho mỗi kho, tính theo đơn vị cơ bản. Ví dụ A1 có 12 thỏi và A2 có 0. Bán 2 lốc A1, mỗi lốc 4 thỏi, chỉ A1 giảm từ 12 xuống 4. Phiếu đặt, bản nháp và thao tác in lại không ghi biến động. Khi thiếu tồn ở bất kỳ dòng nào, toàn bộ lần xuất bị từ chối.

Giữ lịch sử theo **dòng chứng từ** và kiểm đủ tồn theo **tổng lượng xuất của từng SKU**. Mỗi lần ghi có số thứ tự riêng cho SKU trong kho. Thẻ kho vẫn đọc đúng thứ tự khi hai giao dịch có cùng thời điểm. [ARC-02](0020-catalog-master-data.md) quản lý danh mục và đơn vị. Inventory là nơi duy nhất ghi tồn, thẻ kho và giá vốn.

## Sáu nghiệp vụ ghi sổ

| Nguồn | Khi nào ghi, mã sự kiện | Biến động theo đơn vị cơ bản | Định giá và giới hạn |
|---|---|---|---|
| Nhập hàng | Hoàn thành phiếu nhập · `RECEIPT` | Cộng lượng nhận | Tiền hàng ròng sau giảm giá chia cho lượng cơ bản. Không phân bổ phí vận chuyển vào giá vốn. |
| Kiểm kho | Cân bằng · `STOCKTAKE` | Thực tế trừ tồn đã kiểm | Khóa và so phiên bản của mọi dòng, kể cả dòng không lệch. Phiên bản đổi thì hủy cả lượt và yêu cầu kiểm đếm lại. Chốt giá vốn tại lần cân bằng. |
| Bán tại quầy | Ghi nhận hóa đơn POS · `POS_SALE` | Trừ lượng bán | Xuất theo giá vốn hiện hành. Ghi kho và hoàn tất hóa đơn trong cùng giao dịch. |
| Giao hàng | Chuyển vận đơn sang Đã lấy hàng · `PICKUP` | Trừ lượng giao | Kiểm đủ tồn khi lập hóa đơn và kiểm lại dưới khóa lúc lấy hàng. Không trừ thêm khi Đã giao hay khi nhận COD. |
| Trả hàng bán | Hoàn thành phiếu trả · `SALES_RETURN` | Cộng lượng đã xuất, thực nhận và còn bán được | Dùng giá vốn lịch sử của dòng xuất. Khóa nguồn, trừ phần đã trả trước đó. |
| Trả hàng nhập | Hoàn thành phiếu trả nhà cung cấp · `PURCHASE_RETURN` | Trừ lượng trả | Giới hạn bởi lượng còn trả được ở dòng nhập gốc và tồn thực tế. Xuất theo giá vốn hiện tại. Tiền nhà cung cấp hoàn tính riêng theo giá nhập ròng gốc. |

- **Chuyển hoàn** là nhánh của giao hàng. Khi xác nhận Đã chuyển hoàn, ghi `DELIVERY_RETURN` theo đúng dòng đã xuất ở `PICKUP`. Dùng chung giới hạn nhận lại với trả hàng bán để không cộng một món hai lần. Chỉ cộng lượng còn bán được theo giá vốn lúc xuất. Ghi lý do thiếu, hỏng trên vận đơn. Hóa đơn POS và hóa đơn giao hàng loại trừ nhau.
- **Đầu kỳ** là lần nạp riêng có chứng từ `OPENING`. Chỉ được nạp một lần cho mỗi kho và SKU vào sổ chưa có phát sinh. Giữ nguyên dấu âm lịch sử. Không dùng kiểm kho thông thường để tạo tồn âm. Một lần nhập bù chưa đủ có thể để lại số âm nhỏ hơn về độ lớn.
- **Không đổi lượng** thì lưu kết quả trên chứng từ và audit, không tạo chuyển động giả. Thẻ kho phải đọc được biến động 0 có căn cứ điều chỉnh giá vốn khi nghiệp vụ đó được duyệt. Chưa mở lệnh điều chỉnh giá vốn độc lập.
- Hủy nháp hoặc hủy hóa đơn giao trước lúc lấy hàng không đảo kho. Sau khi đã ghi sổ, sửa sai bằng chứng từ mới theo [ADR 0014](0014-cancel-reversal-matrix.md). Không sửa hoặc xóa biến động cũ.
- Phiếu đặt không giữ tồn. [ADR 0016](0016-store-origin-integration-business.md) quy định tồn web bằng `max(0, tồn thực tế − lượng chưa xử lý trên phiếu đặt mở)`. Chỉ tính khi đọc và kiểm lại lúc đặt. Tồn dùng để xuất tại Store là tồn thực tế.

## Mô hình dữ liệu

```mermaid
erDiagram
    warehouses ||--o{ stock_balances : "kho"
    products ||--o{ stock_balances : "SKU"
    stock_balances ||--o{ stock_movements : "theo phiên bản"
    source_lines ||--o{ stock_movements : "nguồn nghiệp vụ"
    stock_movements o|--o{ stock_movements : "dòng gốc được trả"
    stock_balances {
        uuid warehouse_id PK,FK
        uuid product_id PK,FK
        int on_hand
        int version
        decimal avg_cost
    }
    stock_movements {
        uuid id PK
        uuid warehouse_id FK
        uuid product_id FK
        int balance_version
        string document_type
        uuid document_id
        uuid line_id
        string kind
        uuid source_movement_id FK
        int delta
        int quantity_before
        int quantity_after
        decimal unit_cost
        decimal avg_cost_after
        datetime occurred_at
    }
```

- `source_lines` là ký hiệu trong sơ đồ cho dòng thật của từng loại chứng từ. Không tạo bảng chung mới. `document_id` là ID chứng từ nghiệp vụ, khác với ID tệp PDF trong `documents`. Dòng vận đơn tham chiếu dòng hóa đơn. Dòng trả tham chiếu cả dòng nguồn và `source_movement_id` của lần xuất hoặc nhập gốc.
- Giữ khóa số dư `(warehouse_id, product_id)`, trong đó `product_id = products.id` là SKU. Số dư chưa có tương đương lượng 0, phiên bản 0 và giá vốn chưa biết. Giữ `quantity_after = quantity_before + delta`. Ràng buộc dấu theo loại và chặn mọi lần xuất có tồn sau âm. Dùng số nguyên, kiểm tràn trước khi nhân, cộng và ghi cột PostgreSQL.
- Hai khóa duy nhất trên sổ là `(document_type, document_id, line_id, kind)` chống ghi trùng và `(warehouse_id, product_id, balance_version)` cho thứ tự. Với giao hàng, dùng cùng ID vận đơn và dòng vận đơn cho hai sự kiện khác nhau. Lần trả từng phần dùng ID phiếu trả riêng. Lập chỉ mục tra cứu `source_movement_id` cho đối soát trả lũy kế.
- Giữ khóa ngoại thật `receipt_line_id` cho phiếu nhập cũ và mới, chỉ cho phép trống với nguồn khác. Dòng nhập phải có `line_id = receipt_line_id`. Với từng nguồn, module sở hữu phải kiểm liên kết dòng, chứng từ, kho và SKU trong transaction, không nhận ID nguồn hay giá vốn tùy ý từ trình duyệt. Kiểm tra bản ghi mồ côi khi chuyển dữ liệu.
- Theo [ADR 0007](0007-conversion-units.md), DB-04 lưu trên dòng chứng từ mới `unit_id` trỏ tới `units.id`, `unit_name`, `unit_factor`, `quantity` và `quantity_base`. Kiểm cặp SKU và đơn vị trong `product_units` khi lập dòng. Hệ số cơ bản bằng 1, quy đổi nguyên từ 2. Sổ chỉ nhận `quantity_base = quantity × unit_factor` đã kiểm tra. Dữ liệu cũ dùng lượng gốc theo đơn vị cơ bản, giữ trạng thái chưa biết tên hoặc ID nếu thiếu chứng cứ.
- Ghi `occurred_at` theo giờ máy chủ tại lúc ghi sổ sau khi khóa, lưu `timestamptz`, hiển thị và lọc theo giờ Việt Nam. Không lùi ngày theo hóa đơn nhà cung cấp. Không dùng thời gian hoặc UUID để suy diễn thứ tự ghi đồng thời.

## Một giao dịch cho mỗi lần xác nhận

1. Controller kiểm phiên, quyền, phạm vi chứng từ, Origin và dữ liệu đầu vào. Use case mở transaction và truyền cùng `trx` cho `Inventory.post(trx, document, lines)`. Khi phải sinh mã mới, dùng bộ đếm trong giao dịch theo [ADR 0009](0009-auto-codes.md).
2. Khóa chứng từ và nguồn liên quan theo cùng thứ tự loại và ID, kể cả nguồn trả từng phần. Đọc lại trạng thái và lượng đã xử lý. Nếu cùng sự kiện đã hoàn tất thì trả kết quả cũ, kể cả khi người gửi đổi khóa yêu cầu. Nếu dùng lại một khóa cho nội dung khác, trả 409. Lệnh vừa tạo vừa ghi phải lưu khóa yêu cầu và dấu vết nội dung cùng chứng từ, có ràng buộc duy nhất theo người gọi và thao tác. Sự kiện không có dòng biến động vẫn được bảo vệ bằng trạng thái chứng từ.
3. Đổi tất cả dòng sang đơn vị cơ bản. Gom nhu cầu xuất theo cặp kho và SKU. Sắp cặp theo cùng thứ tự ID, tạo dòng số dư thiếu bằng `ON CONFLICT DO NOTHING` rồi khóa từng cặp `FOR UPDATE` theo thứ tự đó. Đọc lại số dư, phiên bản và giá vốn **sau khóa**. Kiểm toàn bộ nhu cầu trước khi ghi. Không bù dòng nhập vào lượng có thể xuất trong cùng lượt.
4. Nếu xuất khi tồn ≤ 0 hoặc tổng xuất lớn hơn tồn, trả 409 và hoàn tác cả giao dịch. Với kiểm kho, thực tế 0 là hợp lệ, bỏ trống chỉ được lưu nháp. Dòng tăng thiếu giá vốn yêu cầu Admin nhập trước khi cân bằng. Dòng cần định giá mà thiếu nguồn phải báo rõ SKU và giữ nháp.
5. Ghi từng biến động theo thứ tự dòng ổn định, cập nhật số dư và phiên bản tương ứng. Cùng transaction ghi trạng thái chứng từ, audit, các bút toán tiền liên quan, snapshot và job PDF khi cần, sự kiện đồng bộ khi tích hợp được bật. Worker chỉ tạo PDF, gọi S3 hay gửi ra ngoài sau commit.
6. Chỉ thử lại toàn giao dịch với cùng khóa khi deadlock hoặc lỗi tuần tự hóa, tối đa 3 lần tính cả lần đầu. Khi mất phản hồi, đọc lại kết quả theo khóa trước khi phát lại. Không tự thử lại lỗi nghiệp vụ. Ghi mã yêu cầu, loại sự kiện, ID chứng từ, kết quả và số lần thử. Không ghi giá vốn, thông tin khách hoặc thông tin đăng nhập vào log lỗi.

**Ca bắt buộc SFB-01.** A1 đang có 2 thỏi. Hai hóa đơn khác nhau cùng xuất 2. Phiên đầu khóa A1, ghi 2 → 0 rồi commit. Phiên sau đọc lại 0 dưới khóa, nhận 409. Chỉ một hóa đơn thành công và một lần xuất. Nếu phiên đầu rollback, phiên sau có thể dùng đủ 2 thỏi. A2 không thay đổi.

## Giá vốn bình quân di động

Áp dụng [ADR 0010](0010-cost-contract.md). `Q` và `C` là lượng và giá vốn trước lần ghi. `n` và `c` là lượng nhập cơ bản và giá vốn của một đơn vị nhập. Dùng phép tính thập phân chính xác, lưu `numeric(18,6)` cho `avg_cost`, `unit_cost` và `avg_cost_after`. Thành tiền VND làm tròn half-up đến đồng. Phân bổ giảm giá theo [ADR 0018](0018-pending-resolution.md), phần dư vào dòng cuối.

| Tình huống | Tồn trước | Nhập hoặc xuất | Tồn sau | Giá vốn sau |
|---|---:|---:|---:|---:|
| Nhập khi Q > 0, áp dụng (Q × C + n × c) / (Q + n) | 10 × 100.000 | +5 × 130.000 | 15 | 110.000 |
| Nhập khi Q ≤ 0, dùng c | −3 × 100.000 | +10 × 120.000 | 7 | 120.000 |
| Nhập bù chưa đủ, dùng c | −8 × 100.000 | +5 × 120.000 | −3 | 120.000 |
| Xuất, giữ C kể cả khi hết hàng | 12 × 110.000 | −12 | 0 | 110.000 |

Giá đầu kỳ ưu tiên KiotViet, kế đến giá vốn Origin, thiếu cả hai giữ `NULL`. Giá hàng tặng có căn cứ bằng 0 khác với chưa biết giá. Kiểm kho tăng dùng giá hiện tại, nếu chưa có thì giá Admin xác nhận là giá đầu tiên. Khi tồn dương thiếu giá vốn, chặn nghiệp vụ cần giá vốn cho đến khi đối soát xong, không tự điền 0. API chỉ trả giá vốn theo quyền được duyệt tại ARC-03.

## Nâng cấp, đối soát và quay lui

Trước DB-01, [migration 001](../../apps/server/migrations/001-initial.ts) chỉ cho nhập dương. [completeReceipt](../../apps/server/src/modules/receiving/receipts.ts) khóa phiếu và gọi [postStock](../../apps/server/src/modules/inventory/post.ts) từ BE-02. [Controller thẻ kho](../../apps/server/src/bootstrap/controller.ts) nối bắt buộc với dòng nhập, [giao diện](../../apps/web/src/features/products/StockLedgerDialog.tsx) đọc `receipt`. Mở ghi nguồn khác khi các bên đọc được nguồn đó.

1. **Trước DB-01** — Sao lưu và thử phục hồi trên bản sao cô lập. Đóng ghi trong cửa sổ chuyển đổi. Chụp số SKU, số dư từng kho/SKU, phiên bản, dòng kho, phiếu, dòng nhập, audit và tài liệu. Kiểm `reserved = 0` và rà mọi caller. Bất kỳ sai lệch nào đều phải đối soát trước khi bỏ cột.
2. **DB-01** — Thêm trường nguồn, phiên bản và chỉ mục. Nối `receipt_line_id` với dòng nhập và phiếu, giữ ID, thời gian, số trước/sau. Dựng phiên bản cũ theo chuỗi số trước/sau vì trước đây chỉ nhập dương. Chặn chuyển đổi nếu thiếu nguồn, chuỗi đứt, trùng hoặc số cuối khác tồn. Thay kiểm tra chỉ nhập dương, bỏ `reserved` sau khi code tương thích. Khóa cấu hình cột `reserved` của UI vẫn đại diện Khách đặt, không xóa theo cột DB.
3. **DB-02 và BE-02** — Tính lại giá vốn cũ theo phiên bản từ `purchase_receipt_lines.unit_price_minor` và lượng nhập thực, kiểm tay ba SKU. Phân biệt nạp đầu kỳ với phục dựng lịch sử để không cộng hai lần. Triển khai đồng bộ kiểu Kysely, bộ ghi và các bên đọc trong lúc ngừng ghi. Chạy lại cùng phép đối soát, kiểm `tồn cuối = tồn đầu + tổng delta sau đầu kỳ` cho từng cặp. Không đổi PDF đã chốt.
4. **API-02 và BE-11** — Tổng quát hóa kết quả thẻ kho trước khi bật nguồn mới. Giữ trường phiếu nhập và đường dẫn cũ cho dòng nhập, thêm tham chiếu có kiểu cho nguồn khác. Kiểm quyền xem từng chứng từ. Lọc và phân trang theo SKU cùng thứ tự phiên bản, tránh truy vấn một lần mỗi dòng. Sinh lại client từ OpenAPI và kiểm UI mở đúng nguồn. Chưa thay API trong ARC-01.
5. **Quay lui** — Nếu kiểm trước mở ghi thất bại, phục hồi bản sao trước migration cùng bộ API, worker và web tương ứng rồi đối chiếu lại. Sau khi có phát sinh mới, dừng ghi và lưu bản hiện tại. Không chạy API chỉ hiểu phiếu nhập trên sổ đa nguồn. Phục hồi cô lập, phát lại chứng từ phát sinh đã xác minh theo khóa sự kiện và đối soát đủ trước khi chuyển lại. Nếu bản cũ không biểu diễn được nghiệp vụ mới, giữ dừng ghi và triển khai bản sửa tương thích.

## Bằng chứng cần có trước khi bật ghi

- [ ] **TEST-01** trên DB `_test` riêng. Giữ [ba ca nhập hiện có](../../tests/integration/receiving.test.ts), thêm hai lệnh xuất 2 khi tồn 2, hai dòng cùng SKU vượt tổng, hai phiếu khóa nhiều SKU theo thứ tự đảo, phiếu kiểm sai phiên bản và lỗi sau khi ghi dòng đầu. Không có số dư, tiền, audit thành công hay job ghi dở.
- [ ] Thử lại cùng lệnh, mất phản hồi, hai khóa khác nhau cho cùng chứng từ, nhận hàng hoàn một phần, hàng hỏng và hai yêu cầu trả vượt nguồn. Không tăng, giảm hoặc hoàn tiền hai lần.
- [ ] Kiểm bốn ví dụ giá vốn, hàng tặng giá 0, giá chưa biết, quyền Admin/Staff, chênh lệch làm tròn, quy đổi lốc và đổi tên đơn vị sau giao dịch.
- [ ] Đối soát bản sao sau migration và diễn tập phục hồi. Kiểm quyền đọc giá vốn, mở chứng từ, chống ghi lúc thiếu quyền và truy vấn thẻ kho nhiều nguồn.
