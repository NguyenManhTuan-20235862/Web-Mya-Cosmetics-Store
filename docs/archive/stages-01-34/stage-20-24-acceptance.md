# Hàng hóa · Nghiệm thu một lượt chặng 20–24 · 16/12/2026

**Ngày 17/12/2026, chủ shop đã nghiệm thu chặng 20–24 trong phạm vi local. Tổng 33/44 HH đã nghiệm thu.** HH08 được chốt; HH32, HH33, HH42 và HH44 chỉ nghiệm thu phần đã bàn giao. HH34 đã được nghiệm thu trước đợt này. Chỉ kiểm trên bản thử, chưa triển khai hoặc chạy migration trên dữ liệu thật.

| Chặng | Cách kiểm trên bản local sau khi mở môi trường thử | Kết quả mong đợi |
|---|---|---|
| 20 · HH08 | Tổng quan → **Sắp hết hàng** → **Xem hàng sắp hết**. So số đếm với danh mục; đối chiếu SKU đang kinh doanh bằng định mức, SKU hết hàng, vượt định mức và SKU ngừng. | Dashboard và danh mục cùng lấy SKU đang kinh doanh có **0 < tồn ≤ định mức tối thiểu**. Bộ lọc **Dưới định mức** vẫn hoạt động riêng. |
| 21 · HH32 | Admin mở Hàng hóa → SKU → **Tồn kho**. So SKU đã nhập, SKU có giá vốn 0 thật, SKU chưa có giá vốn. Lặp lại với Staff. | Admin thấy **Giá vốn bình quân** theo đơn vị cơ bản, giữ tối đa 6 số lẻ, phân biệt 0 và chưa có dữ liệu. Staff không thấy và API từ chối. |
| 22 · HH33 | Mở **Thẻ kho** của một SKU có nhật ký, thử mở phiếu nhập và xuất Excel/CSV bằng hai vai trò. Với dữ liệu thử đa nguồn, đối chiếu dòng Tồn đầu kỳ và bán đã ghi sổ. | Tối đa 100 dòng mới nhất, đúng SKU. Phiếu nhập chỉ mở theo quyền; loại chưa có màn nguồn không có liên kết giả. Chỉ Admin thấy và xuất giá vốn lịch sử. |
| 23 · HH42 | Dùng Staff chỉ xem danh mục, Staff có quyền Thẻ kho nhưng không có quyền phiếu nhập và Admin. Thử SKU trống, nhấn Tab/Enter/Escape trên màn hẹp. | Không hiện hành động ngoài quyền, không lộ thông tin phiếu, hủy không tải, focus trở về nút. SKU ngừng còn tồn có nút mở bán lại cho Admin nhưng bị chặn xóa. |
| 24 · HH44 | Đọc bằng chứng sao lưu/phục hồi bên dưới rồi xác nhận phạm vi local chung. | Không coi nghiệm thu local là bật production hay là đã diễn tập staging. |

## Bằng chứng thử nghiệm

- Hồi quy cuối: **158 ca unit/tích hợp, 92 ca giao diện và 1 ca đầu-cuối** đều đạt. Ca đầu-cuối đi từ Dashboard vào đúng SKU, đối chiếu giá vốn ở tab Tồn kho, rồi tải Excel/CSV Thẻ kho qua API và PostgreSQL thật của môi trường thử. Sinh lại OpenAPI client, lint, kiểm kiểu, build và kiểm diff đạt.

- HH08: PostgreSQL 24/24, Dashboard Chromium 7/7. HH32: API phân quyền 4/4, màn giá vốn 2/2. HH33: PostgreSQL 15/15, Chromium 1/1; gồm kế hoạch query dùng chỉ mục mới và hoàn tác không đổi dữ liệu. HH42: kiểm riêng 13/13 (quyền, danh mục, thẻ kho, phiếu nhập, bàn phím).
- HH44: trên PostgreSQL 18 ICU cô lập, chạy migration 001–017, lập và hoàn thành phiếu nhập thử qua API, gọi lại không ghi thêm biến động. Chạy 018 lên/xuống/lên, kiểm chỉ mục từng bước và đối chiếu dữ liệu. Tạo bản sao dạng custom và phục hồi vào DB thử riêng trong một giao dịch. Bản trước/sau và API của Thẻ kho/phiếu nhập trùng khớp: một SKU, tồn 3, giá vốn 2100.000000, một dòng biến động, phiếu 6300, snapshot PDF và job chờ. API Thẻ kho không có phiên trả 401.
- Migration 018 chỉ thêm một chỉ mục đầy đủ theo SKU và thứ tự sổ. Trên môi trường lớn cần đánh giá khóa/thời lượng riêng; lần này không chạy trên staging hay production.

## Còn mở

Chưa nối Khách đặt, dự báo hết hàng và chi tiết chứng từ ngoài phiếu nhập vì cần nguồn nghiệp vụ tương ứng. Không tạo điều chỉnh giá vốn lượng 0 giả. Chưa thử staging, PITR, thời lượng migration trên dữ liệu thật hoặc phục hồi byte PDF/S3. Không tính các phần này vào nghiệm thu local.