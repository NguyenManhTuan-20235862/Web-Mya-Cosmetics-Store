# ADR 0010 · Hợp đồng giá vốn

**Trạng thái** · Đã chốt ngày 12/12/2026 (việc PM-10 trong lịch dự án), người quyết định: chủ dự án.

## Bối cảnh

Đã chốt từ trước:

- Giá vốn tính theo bình quân gia quyền di động (WAC), chỉ Inventory được cập nhật (SGO-D067–071).
- Đơn giá và giá vốn lưu tối thiểu 6 chữ số thập phân. Thành tiền VND làm tròn half-up. Giảm giá toàn phiếu được phân bổ vào giá trị nhập (IMP2-D15–21).
- Trả hàng nhập xuất theo giá vốn bình quân hiện tại. Trả hàng bán nhập lại theo giá vốn lịch sử. Kiểm kho chốt snapshot giá vốn khi cân bằng (BR-IC-023/024).
- Cấm bán hoặc xuất vượt tồn (SFB-01).

Còn mở các điểm sau:

- giá vốn khi tồn âm (DEP-IC-003, DEP-DASH-004, G01);
- nguồn giá vốn đầu kỳ (DEP-IC-007);
- SKU chưa có giá vốn;
- chi phí nhập ngoài tiền hàng (IMP2-D42).

## Quyết định

### 1. Công thức cho mọi lần nhập có giá

Các trường hợp nhập có giá gồm phiếu nhập, trả hàng bán và kiểm kho tăng. Gọi Q_cũ, C_cũ là tồn và giá vốn trước khi nhập; Q_n, C_n là số lượng và đơn giá vốn nhập vào.

- **Khi Q_cũ > 0:** C_mới = (Q_cũ × C_cũ + Q_n × C_n) / (Q_cũ + Q_n).
- **Khi Q_cũ ≤ 0:** C_mới = C_n. Phần âm coi như đã bán ở giá vốn cũ, không phân bổ ngược.
- **Nghiệp vụ xuất** (hóa đơn, trả hàng nhập, kiểm kho giảm) dùng C hiện tại và không làm đổi C.
- **Kiểm kho tăng** định giá bằng C hiện tại, nên C không đổi.
- C lưu `numeric(18,6)`. Giá trị tiền trên chứng từ và báo cáo = round(Q × C) đến đồng, half-up.

| Ví dụ | Trước | Nhập | Sau |
|---|---|---|---|
| Thường | 10 × 100.000 | 5 × 130.000 | 15 × 110.000 |
| Tồn âm, nhập bù vượt | −3 × 100.000 | 10 × 120.000 | 7 × 120.000 |
| Tồn âm, nhập bù chưa đủ | −8 × 100.000 | 5 × 120.000 | −3 × 120.000 |

### 2. Tồn âm từ hệ thống cũ

- Tại cutover, SKU đang âm được chuyển nguyên số âm, kèm giá vốn đầu kỳ.
- Theo SFB-01, SKU có tồn ≤ 0 không bán, xuất hay trả hàng nhập được cho tới khi tồn dương trở lại qua nhập hàng hoặc kiểm kho.
- Dashboard và danh sách hàng hóa có bộ lọc/cảnh báo "Tồn âm" để shop xử lý dần.
- Giá trị kho của SKU âm hiển thị âm (Q × C). Không gán 0.

### 3. Giá vốn đầu kỳ

- Nguồn chính là cột giá vốn trong file hàng hóa xuất từ KiotViet ngay trước cutover.
- SKU không có trong file thì lấy `cost_price` của Origin.
- Còn thiếu cả hai thì để trống, và áp dụng mục 4.
- Tồn đầu kỳ (dương hoặc âm) được ghi bằng một chứng từ tồn đầu kỳ (BR-IC-064).

### 4. SKU chưa có giá vốn

- Kiểm kho tăng một SKU chưa từng có giá vốn: dòng đó bắt buộc nhập đơn giá vốn trước khi cân bằng, và chỉ Admin được nhập. Giá này thành giá vốn đầu của SKU.
- Staff gặp trường hợp này thì lưu phiếu tạm và báo Admin.
- Không bao giờ gán 0 (BR-IC-068).

### 5. Chi phí nhập ngoài tiền hàng

Phí ship hay bốc xếp **không** cộng vào giá vốn; các khoản này ghi bằng phiếu chi ở Sổ quỹ. Giá vốn chỉ gồm tiền hàng sau giảm giá dòng và giảm giá phiếu đã phân bổ. Đóng IMP2-D42 về chi phí.

## Hệ quả

- Đóng DEP-IC-003, DEP-IC-007 và phần "tồn âm, giá vốn" của G01. Phần làm tròn của G08 dùng mục 1.
- Bảng tồn (`stock_balances`) cho phép `on_hand` âm, nhưng chỉ chứng từ tồn đầu kỳ được tạo số âm. Kiểm tra đủ tồn khi xuất chặn mọi số âm mới.
- Mỗi biến động kho lưu `unit_cost` và `avg_cost_after` để truy vết và để báo cáo không phải tính lại.
