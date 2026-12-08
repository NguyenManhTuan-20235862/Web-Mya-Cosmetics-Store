# BR-INV — Tồn kho

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.



- Ngưỡng cảnh báo theo SKU, mặc định 5. Tồn lớn hơn ngưỡng là an toàn. Tồn dương và nhỏ hơn hoặc bằng ngưỡng là sắp hết. Tồn ≤ 0 được tính vào nhóm hết hàng; tồn âm giữ nguyên dấu và cảnh báo riêng (Dashboard v1.0). SKU còn hàng là tồn > 0; sắp hết là tập con còn hàng.
- Dùng số lượng và giá vốn từ Inventory. Thiếu giá vốn phải cảnh báo thiếu dữ liệu định giá. Tồn âm rồi nhập bù dùng kết quả định giá từ Inventory.
- SKU ngừng kinh doanh còn tồn vẫn được thống kê và loại khỏi danh sách cần nhập. Phạm vi từng bộ đếm, tổng lượng có dấu và cách tổng hợp khi thiếu giá vốn chờ DEP-DASH-015.

## Quy tắc dùng chung đã chốt
- Một cửa hàng, một kho. Thống kê theo tồn thực tế trên hệ thống; cho phép bán dẫn đến tồn âm, có cảnh báo. Giá vốn bình quân gia quyền di động; công thức thông thường khi tồn không âm: (Q_cũ × C_cũ + Q_nhập × C_nhập)/(Q_cũ + Q_nhập), mẫu số dương. Không áp dụng máy móc cho tồn âm; DEP-DASH-004/DEP-IC-003 vẫn Pending.
- Chỉ Inventory cập nhật tồn và giá vốn. Điều chỉnh tồn trực tiếp từ Hàng hóa cần chứng từ đã cân bằng nếu đủ quyền; tồn không đổi không sinh phiếu. Tạo SKU có tồn đầu >0 cần chứng từ; loại chứng từ/giá vốn ban đầu pending DEP-IC-007. Cập nhật chứng từ và biến động trong một giao dịch nguyên tử, chống gửi trùng.
- Phiếu kiểm kho giữ snapshot số lượng và giá vốn tại thời điểm cân bằng, không tính lại theo giá vốn hiện tại. Xem [BR-IC](stocktake-rules.md) cho vòng đời, công thức và thao tác. Cấm hủy phiếu đã cân bằng trong baseline; DEP-IC-004 chỉ dành cho khả năng hủy tương lai.


## Liên kết Product v1.0

Theo [PRD-BR-31–35](product-rules.md), một SKU vật lý dùng một tồn theo đơn vị cơ bản; lốc/thùng không tạo tồn hoặc SKU vật lý thứ hai. Form tạo/sao chép hiện chỉ khởi tạo tồn 0; BR-IC-064 tiếp tục áp dụng nếu tương lai mở luồng tồn đầu dương. Quy đổi xuyên chứng từ, độ chính xác và định giá tồn âm vẫn Pending.

## Addendum Trả hàng nhập v1.0
Trả hàng nhập: giảm tồn cơ bản từ snapshot dòng nguồn, xuất theo cost bình quân hiện tại, aggregate theo SKU; chặn vượt tồn, không hồi tố; chênh R−K theo dõi riêng, accounting Pending. Xem [BR-RET](purchase-return-rules.md).

## Đặt hàng — hợp đồng BOOK-D40–47

Phiếu đặt không giữ hàng, không xuất kho, không đổi giá vốn, định giá hay thẻ kho; KH đặt chỉ là nhu cầu riêng. Có thể bán không trừ KH đặt. Xuất kho chỉ từ nghiệp vụ hóa đơn liên quan, mốc giao hàng đã chốt Đã lấy hàng (DEL-D54). Xem [BR-BOOK](booking-rules.md).

## Trả hàng bán — SRET-D54–59

Chỉ nhập lại lượng đã thực nhận đủ điều kiện và từng xuất bán, theo cost lịch sử của lượng xuất tương ứng, cập nhật bình quân Inventory khi đủ dữ liệu. Hàng hỏng/đã dùng không tự vào tồn có thể bán; cách quản lý riêng Pending. Không đổi giá bán/giá nhập cuối; không sửa cost lịch sử. Thiếu cost hoặc tồn âm không tự suy diễn. Khác Trả hàng nhập (xuất theo cost hiện tại). [BR-SRET](sales-return-rules.md)

## Liên kết Vận đơn — SHIP-D73–77

Tạo/chỉnh metadata vận đơn không đổi tồn, giá vốn, thẻ kho. Mốc xuất kho giao hàng là Đã lấy hàng (DEL-D54), tránh ghi trùng với hóa đơn. Chuyển hoàn chỉ lượng đã xuất, thực nhận đủ điều kiện và không nhập trùng với RET; hủy còn Pending. [BR-SHIP](shipment-rules.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](delivery-rules.md).
