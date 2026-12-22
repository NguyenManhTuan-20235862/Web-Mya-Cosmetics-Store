# Chặng 147 · DATA-01 — Kiểm kê dữ liệu chuyển đổi

**Trạng thái:** công cụ và hợp đồng nhận dữ liệu đã chuẩn bị, fixture kiểm thử; **chưa kiểm kê nguồn thật, chưa đóng DATA-01**. Không truy cập DB, .env, backup nội bộ/PII, khách hàng hay tài khoản. Đã xem schema mã nguồn Origin và tài liệu Store, metadata file trong project. Không tìm thấy bản xuất danh mục hàng hóa Origin/KiotViet được xác nhận cho cutover. Thư mục backup Origin có dump lịch sử nhưng không dùng vì không phải bản xuất được duyệt và có thể chứa dữ liệu nhạy cảm; các file Schedule/Audit không phải nguồn hàng hóa.

## 1. Nguồn trường cần xin bản xuất đúng phạm vi

| Nguồn | Trường cần lấy từ snapshot được cấp phép | Ghi chú |
|---|---|---|
| Origin (schema `backend/database/migrations/2026_10_11_000200_create_catalog_tables.php`, `...000300_create_inventory_tables.php`) | ID biến thể (ref), `product_variants.sku`, `barcode`, `cost_price`, `price`, `is_active` và liên kết product; lô `inventory_batches.variant_id`, `quantity`, `expiry_date` (HSD) | Một hàng/SKU biến thể, tồn toàn bộ lô theo variant phải tách tổng tồn khả dụng; giữ mã dạng text, không gộp tên. Origin cho SKU tối đa 80 ký tự, Store giới hạn 64 ASCII theo check; phát hiện thay vì tự sửa. Không truy vấn DB thật ở chặng này. |
| KiotViet | File Excel/CSV hàng hóa được chủ shop xuất: mã hàng, barcode, tồn, đơn vị tính cơ bản, giá vốn, giá bán (tên cột thực tế cần xác nhận) | Cùng thời điểm snapshot gần cutover, không chứa PII hay lịch sử giao dịch không cần. Cột barcode/mã hàng phải giữ text không mất số 0; giá vốn nguồn chính ADR 0010. Không tự đọc file cũ hay giả định header. |

**ADR 0002 / 0003 / 0010 / PM-19:** Store là nguồn danh mục, giá và tồn sau cutover. Chỉ chuyển tồn theo SKU, không tạo quản lý lô/HSD. Origin hiện loại lô có HSD **trước ngày kinh doanh** (HSD đúng ngày vẫn chưa hết hạn theo code hiện hành); công cụ phân loại theo ngày tham chiếu được cung cấp, không quyết định đưa lô hết hạn vào tồn. Tồn âm cũ giữ nguyên kèm giá vốn, không gán 0 và không được bán/ xuất khi ≤0. Giá vốn đầu kỳ ưu tiên KiotViet, nếu thiếu mới xem Origin; thiếu cả hai để trống, số 0 rõ ràng khác null. Không cộng tồn giữa hai hệ thống, không tự hợp nhất SKU/barcode, không tạo chứng từ hoặc price list trong DATA-01.

## 2. Hợp đồng audit offline

Dùng `node scripts/audit-cutover-data.mjs --input <file-json-chuẩn-hóa-được-duyệt>` từ repo. Script đọc **duy nhất file được chỉ định**, tối đa 50 MiB, 100.000 hàng/nguồn; không kết nối mạng, DB, không sửa file gốc hoặc nhập Store, in JSON kết quả. Dùng ref opaque tìm dòng trên file; không yêu cầu tên/số điện thoại/khách/NCC hoặc thông tin tài khoản. Trường ngoài hợp đồng bị từ chối để tránh đưa PII vô tình.

Tạo JSON normalized riêng sau khi xác nhận mapping header của **bản xuất thực tế**, không thay đè Excel/CSV gốc:

```json
{
  "referenceDate": "2027-01-17",
  "sources": [
    {
      "name": "Origin",
      "snapshotAt": "2027-01-17T00:00:00+07:00",
      "rows": [
        {"ref":"o-001","sku":"SKU-TEST","barcode":"000123","stock":"3","cost":"12000.000000","unit":"Hộp","lots":[{"quantity":"3","expiryDate":"2027-01-16"}]}
      ]
    },
    {
      "name":"KiotViet",
      "snapshotAt":"2027-01-17T00:00:00+07:00",
      "rows":[{"ref":"k-001","sku":"SKU-TEST","barcode":"000123","stock":"3","cost":"12500","unit":"Hộp","lots":null}]
    }
  ]
}
```

Ví dụ trên là **tổng hợp**, không phải số liệu của Mya. Ngày tham chiếu lấy từ kế hoạch cutover được duyệt, không dùng ngày hiện tại mặc định. Các giá trị mã/tiền/số lượng dạng chuỗi hoặc null để không mất precision/leading zeros; `lots:null` là chưa có nguồn lô, không suy thành 0. Trường expiryCoverage đánh dấu none/partial/complete; khi không quan sát được lô nào, số SKU/đơn vị hết hạn là null. `lots:[]` là xác nhận không có lô. `snapshotAt` bắt buộc ghi offset thời gian và công cụ báo hai snapshot có cùng mốc hay không.

## 3. Danh sách tồn đọng và xử lý

| Vấn đề | Hành động được đề xuất (DATA-02/PM-19, chưa tự thực hiện) |
|---|---|
| Mã thiếu/sai chuẩn, trùng sau trim/uppercase | Đối chiếu ID biến thể/đơn vị, duyệt mapping thủ công; giữ ID nguồn để đối soát. Không tự ghép hay bỏ hàng |
| Barcode duplicate/cross-conflict | Kiểm mã chuỗi, gồm leading zeros và case; xác nhận SKU thật trước bỏ/sửa. Trùng giữa hai hệ thống có thể chỉ cùng SKU |
| Tồn thiếu/sai phạm vi, tồn âm hoặc chênh giữa hai file | Chốt nguồn và đúng thời điểm/ngừng ghi, kiểm kê thực tế; tồn âm hợp lệ phải đi qua chứng từ tồn đầu kỳ, chặn xuất mới |
| HSD trước ngày tham chiếu, lô thiếu HSD, tổng lô lệch | Báo số SKU/lô và số lượng dương hết hạn; chủ shop quyết định xử lý vật lý/loại trước cutover. Không tự quyết thay PM-19 |
| Giá vốn thiếu cả hai hoặc không hợp lệ | Giữ null, đối chiếu hồ sơ, Admin bổ sung trước nghiệp vụ cần vốn. Zero được ghi riêng nếu thực sự có nguồn |
| Hai snapshot khác mốc hoặc thiếu nguồn | Giữ trạng thái chưa đối soát; không diễn giải 0 ngoại lệ khi chưa có dữ liệu |
| SKU chỉ có một nguồn, barcode/mã không thống nhất | Kiểm mapping theo nguồn và đơn vị; không coi cặp trùng tên là đồng nhất |

Công cụ báo số hàng, nhóm duplicate và refs, so sánh chênh tồn/mã vạch giữa SKU candidate duy nhất, phân loại nguồn giá vốn đề xuất/thiếu/mơ hồ theo ADR; không sinh danh mục đầu kỳ. Kết quả không thay cho quyết định chủ shop và DATA-02–04.

### Kiểm tra bổ sung sau review

- Đối chiếu đơn vị sau khi bỏ khoảng trắng hai đầu, chuẩn hóa Unicode NFC và chuyển về chữ thường. Cặp SKU thiếu hoặc lệch đơn vị được ghi trong `cross.refs.unitMissing` hoặc `cross.refs.unitMismatch`. Vẫn kiểm mã vạch, nhưng chưa so tồn hay đề xuất giá vốn cho đến khi xác nhận đơn vị. Với SKU chỉ có ở một nguồn và thiếu đơn vị, giá vốn cũng được xếp vào nhóm chưa xác định.
- `cross.refs.originOnly` và `cross.refs.kiotVietOnly` liệt kê mã tham chiếu từng dòng có SKU duy nhất chỉ xuất hiện ở một bên. SKU trùng vẫn nằm trong nhóm cần phân giải riêng.
- `counts.expiredLotCount` đếm từng lô còn số lượng dương có HSD trước ngày tham chiếu. Hai lô 4 và 8 đơn vị cùng SKU cho kết quả 2 lô, 1 dòng SKU, 12 đơn vị. Khi thiếu toàn bộ dữ liệu lô, cả ba chỉ số là `null`. Nếu dữ liệu lô chưa đủ, chỉ tính phần đã xác minh và đọc kèm `expiryCoverage`.
- [Kiểm thử đối soát](../../tests/unit/cutover-audit.test.ts) đạt 6/6 trên dữ liệu tổng hợp, gồm 3 ca hồi quy mới.
