# SCR-PRODUCT-001 — Danh sách hàng hóa

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** 1.0 — Functional Baseline giới hạn; 64/66 quyết định xác nhận, 2 câu Xóa hoãn; KHÔNG production-ready  
**Ngày cập nhật:** 01/12/2026  
**Phạm vi:** Danh sách hàng hóa, tìm kiếm và lọc, cấu hình cột, phân trang, tạo và chỉnh sửa hàng, chi tiết nội tuyến, biến thể, Thẻ kho, ngừng và kích hoạt lại kinh doanh. Không triển khai tab, cột, bộ lọc Liên kết kênh bán.  
**Nguồn:** `SCR-PRODUCT-001-v0.2.md` (bản tải lên, đối chiếu với bản v0.2 tìm thấy trong phiên trước); nội dung 28 quyết định được người dùng xác nhận trong chat “Viết spec màn hình” ngày 01/12/2026. Bản v0.2 ghi lại quan sát từ 16 ảnh đầu và 11 ảnh bổ sung. Bản v0.4 bổ sung 20 ảnh trực tiếp (tổng 47 ảnh qua ba đợt), mô tả người dùng về các thao tác chưa kiểm chứng, và đối chiếu trực tiếp ZIP `docs-spec-v1.zip` (40 mục file, kiểm tra CRC thành công).  
**Cập nhật v1.0:** kế thừa v0.5 (câu 29–59 ngoại trừ 52–53) và xác nhận đầy đủ 60–66. Giữ 47 ảnh và mọi ID hiện có. **Mục 17 là hợp đồng bổ sung có hiệu lực; mục 18 là ranh giới phát hành.** Các ghi chú lịch sử về việc chưa chốt không phủ định quyết định mới. Không bật chức năng hoặc nhánh tích hợp Pending.

**Nguyên tắc bằng chứng:** **OBSERVED** là giao diện tham chiếu ghi nhận từ v0.2/v0.3 hoặc 20 ảnh mới; không tự chứng minh hành vi sau lưu. **CONFIRMED** là quyết định người dùng. **PENDING** cần nguồn hoặc quyết định tiếp theo. Dòng tham chiếu KiotViet không tự trở thành yêu cầu của shop.

## 1. Bản đồ bằng chứng và phạm vi

| Nguồn | Nội dung đã ghi trong v0.2 | Trạng thái |
|---|---|---|
| Ảnh gốc 1–4 | Bố cục danh sách, thanh lọc, nhóm hàng, tồn, dự báo, thời gian tạo, thuộc tính, NCC, thương hiệu, vị trí, loại hàng, bán trực tiếp, trạng thái. Ảnh tham chiếu có lọc Liên kết kênh bán; bản thiết kế bỏ. Hàng tổng ví dụ tồn 7.772, khách đặt 0. | OBSERVED qua v0.2 |
| Ảnh gốc 5–8 | Sáu tiêu chí tồn; preset dự báo và lịch khoảng ngày; preset thời gian tạo có tháng/năm âm lịch. | OBSERVED qua v0.2 |
| Ảnh gốc 9–11 | Tìm kiếm nâng cao, menu 17 cột tham chiếu, phân trang tham chiếu 15 dòng và chuỗi `1 - 15 trong 3,278 hàng hóa (3,629 mã hàng)`. Cột Liên kết kênh bán bị bỏ, còn 16 lựa chọn đã quan sát. | OBSERVED qua v0.2; số dòng tham chiếu không phải mặc định thiết kế |
| Ảnh gốc 12–14 | Modal tạo hàng: tab Thông tin/Mô tả, trường mã, barcode, tên, nhóm, ảnh, giá, định mức, vị trí, trọng lượng, đơn vị, thuộc tính; footer Bỏ qua/Lưu/Lưu & Tạo thêm hàng. | OBSERVED qua v0.2 |
| Ảnh gốc 15–16 | Hàng đơn và nhóm cha có hai SKU; tồn SKU 0 và -1, cha -1 trong ví dụ; chi tiết nội tuyến và các nút Xóa, Sao chép, Chỉnh sửa, In tem mã, Thêm hàng hóa cùng loại, menu `…`. | OBSERVED qua v0.2 |
| Ảnh bổ sung 1–4 | Tab Mô tả, ghi chú; Thẻ kho; Tồn kho; Hàng hóa cùng loại. Tab Liên kết kênh bán bị bỏ. | OBSERVED qua v0.2 |
| Ảnh bổ sung 5–7 | Form Thêm hàng hóa cùng loại có dữ liệu điền sẵn, mã tự động, barcode trống, tồn 0 màu xám, nút Lưu & Thêm hàng hóa cùng loại. | OBSERVED qua v0.2 |
| Ảnh bổ sung 8–10 | Form Chỉnh sửa có tab Mô tả, thêm/xóa thuộc tính, checkbox Áp dụng thay đổi cho các hàng hóa cùng loại mặc định tắt. | OBSERVED qua v0.2 |
| Ảnh bổ sung 11 | Menu `…` hiện Ngừng kinh doanh. | OBSERVED qua v0.2 |

**Giới hạn:** Không suy ra API, quyền, thuật toán, validation, kết quả click hay responsive từ ảnh tĩnh. Giữ 28 quyết định trước; bổ sung 29 quyết định ở vòng 3, hai câu 52–53 về Xóa vẫn Pending. Người dùng yêu cầu để Pending những chức năng chưa đủ ảnh hoặc chưa quyết định; không thử xóa/ngừng/kích hoạt trên dữ liệu thật. Quan sát v0.4 vẫn giữ nguyên tư cách bằng chứng; các quyết định mới của v0.5 được ghi tại mục 12 và tích hợp trong quy tắc/kiểm thử.

## 2. Danh sách, tìm kiếm, lọc và phân trang

### 2.1 Bố cục và cột

Trang có panel lọc trái, tìm kiếm/thao tác và bảng bên phải. Bảng tham chiếu có checkbox, sao, mã, tên, giá, tồn, khách đặt, thời gian tạo, dự kiến hết hàng; có hàng tổng. Hàng tổng tính trên toàn bộ SKU khớp bộ lọc/tìm kiếm, không cộng trùng Product cha; chỉ cộng lượng khi quy đổi được. Checkbox giữ lựa chọn qua trang, xóa khi đổi bộ lọc; thao tác hàng loạt cụ thể, ý nghĩa icon phụ và responsive vẫn Pending. Sao đánh dấu dùng nghiệp vụ tài khoản riêng của Kiểm kho; đã đối chiếu baseline: click sao dòng bật/tắt, sao tiêu đề lọc, giữ sau tải lại. Phạm vi đánh dấu Product cha/SKU con PENDING. Checkbox cha/con và trạng thái trung gian đã có ảnh, xem mục 11.4.

Menu cột tham chiếu gồm Hình ảnh, Mã hàng, Mã vạch, Tên hàng, Nhóm hàng, Loại hàng, **Liên kết kênh bán**, Giá bán, Thương hiệu, Tồn kho, Vị trí, Khách đặt, Thời gian tạo, Dự kiến hết hàng, Định mức tồn ít nhất, Định mức tồn nhiều nhất, Trạng thái. **Thiết kế bỏ lựa chọn in đậm**, chỉ giữ 16 cột còn lại. Cấu hình lưu riêng từng tài khoản và bắt buộc giữ ít nhất một cột. Thứ tự kéo thả, mặc định chính xác và hành vi checkbox/sao khi tùy biến chưa xác nhận.

### 2.2 Bộ lọc

| Nhóm | Giá trị/điều kiện | Quy tắc |
|---|---|---|
| Nhóm hàng | Chọn nhóm, Tạo mới | OBSERVED mới: cây nhóm, ô tìm kiếm, checkbox nhiều nhóm, Chọn tất cả, Áp dụng, số đếm cạnh tên. CONFIRMED chọn nhiều nhóm, bao gồm nhóm con; công thức số đếm cạnh nhóm PENDING. |
| Tồn kho | Tất cả; Dưới định mức tồn; Vượt định mức tồn; Còn hàng; Hết hàng; Tùy chỉnh giá trị tồn | **Dưới định mức:** tồn SKU `<= min`; **Vượt định mức:** tồn SKU `> max`. CONFIRMED Còn hàng `stock > 0`; Hết hàng `stock <= 0`. Khoảng tùy chỉnh và nhập âm PENDING. |
| Dự kiến hết hàng | Toàn thời gian/Tùy chỉnh; Ngày mai, Ngày kia, 3/5/7 ngày tới, Tuần này/Tuần tới/2 tuần tới, Tháng này/Tháng tới/30 ngày tới/2 tháng tới/3 tháng tới; khoảng Từ–Đến, Hôm nay/Bỏ qua/Áp dụng | Giữ chức năng; thuật toán 30 ngày đã chốt ở mục 17.5. Nguồn giao dịch Sales, biên preset và tích hợp dữ liệu vẫn Pending. |
| Thời gian tạo | Toàn thời gian/Tùy chỉnh; Hôm nay/Hôm qua, Tuần này/trước, 7 ngày qua, Tháng này/trước, 30 ngày qua, Quý này/trước, Năm này/trước; ảnh có tháng/năm âm lịch | CONFIRMED bỏ preset âm lịch trong phiên bản đầu. Múi giờ và biên ngày PENDING. |
| Thuộc tính | TONE, MÀU SẮC, PHÂN LOẠI, DUNG TÍCH, MÙI HƯƠNG, CODE MÀU, SIZE, MÃ, CÂY, MIẾNG, SỐ Ô MÀU, BOX/UNBOX; Mở rộng/Thu gọn | OBSERVED mới: ô MÀU SẮC mở danh sách giá trị cuộn. Loại/giá trị tùy dữ liệu. Các loại thuộc tính khác nhau phải khớp **cùng một SKU**; hành vi chọn nhiều, xóa và áp dụng vẫn PENDING. |
| Nhà cung cấp, Thương hiệu, Vị trí, Loại hàng | Ô chọn tham chiếu; một số có Tạo mới | CONFIRMED một hàng hóa tối đa một thương hiệu, có thể có nhiều NCC; một SKU có thể có nhiều vị trí trong cùng kho. Nguồn quan hệ và giá trị Loại hàng vẫn PENDING. |
| Bán trực tiếp | Tất cả/Có/Không | OBSERVED tooltip: sản phẩm được phép bán và xuất hiện tại màn hình bán hàng; có checkbox theo đơn vị. Phạm vi cờ SKU/đơn vị, tương tác với trạng thái và luồng đơn hàng PENDING. |
| Trạng thái hàng hóa | Ảnh chọn Hàng đang kinh doanh | OBSERVED mới: Tất cả, Hàng đang kinh doanh, Hàng ngừng kinh doanh; đang chọn Hàng đang kinh doanh. Thao tác chuyển trạng thái PENDING; mặc định thiết kế Hàng đang kinh doanh (DEC-49). |

**Kết hợp điều kiện:** OR giữa các lựa chọn trong **cùng nhóm lọc**; AND giữa **các nhóm lọc** và tìm kiếm trên cùng SKU. Một Product cha được đưa vào kết quả khi ít nhất một SKU của nó thỏa toàn bộ điều kiện; không ghép kết quả của hai SKU khác nhau để tạo một match. Khi một mã SKU khớp tìm kiếm, hiện Product cha và tự bung SKU phù hợp. Tìm kiếm hỗ trợ một phần mã, tên, barcode và tiếng Việt không dấu; hai ô nâng cao kết hợp AND. Không ghép các điều kiện từ những SKU khác nhau.

**Tồn và Dashboard:** Bộ lọc Dưới định mức dùng `stock <= min`, bao gồm 0 và tồn âm. KPI Dashboard “tồn thấp” dùng `0 < stock <= min`. Vì hai tập khác nhau, liên kết từ KPI Dashboard phải giữ đúng tập KPI (bằng predicate/bộ lọc riêng hay ngữ cảnh tương đương), không được chuyển thành Dưới định mức đơn lẻ. `stock > max` mới là Vượt định mức; bằng max không thuộc tập này.

### 2.3 Tìm kiếm

Thanh chính có placeholder “Theo mã, tên hàng”; bảng nâng cao có thêm “Theo ghi chú, mô tả đặt hàng” và nút Tìm kiếm (OBSERVED). Tìm theo mã SKU phải hiện cha và tự bung SKU khớp. CONFIRMED tìm theo một phần mã hàng, tên hàng, mã vạch, hỗ trợ tiếng Việt không dấu; hai ô nâng cao kết hợp AND. Phạm vi nguồn tên/mô tả Product/SKU, chuẩn hóa riêng mã/barcode và thời điểm gọi tìm vẫn PENDING. Kết quả không có match cần trạng thái rỗng; nội dung UI chi tiết PENDING.

### 2.4 Phân trang và đếm

Thiết kế mặc định **20 Product cha/trang**, chọn 10/20/50/100. SKU con bung ra không chiếm dòng phân trang. Hàng đơn được tính là một Product. Điều hướng đầu/trước/sau/cuối theo ảnh. Sắp xếp mặc định hàng hóa mới tạo nhất trước. Sau lọc hoặc tìm kiếm, phân trang trên tập Product cha khớp. Hàng tổng tính trên toàn bộ SKU khớp, không cộng trùng cha. Cách tính con số “mã hàng” (đặc biệt đơn vị quy đổi) và page reset khi đổi điều kiện còn PENDING; không dùng chuỗi 3.278/3.629 của ảnh làm công thức.

## 3. Tạo hàng hóa và mô hình Product–SKU

Modal tạo hàng dùng chung quy tắc nhập với luồng dấu cộng SCR-IC-002. Luồng kiểm kho đã chốt: tạo thành công từ SCR-IC-002 tự thêm SKU vào bảng kiểm kho, ô Thực tế để trống; không áp dụng hành động này cho tạo từ Danh sách.

Tab **Thông tin** tham chiếu: mã hàng placeholder Tự động, barcode, Tên hàng và Nhóm hàng có dấu bắt buộc, Thương hiệu, ảnh (CONFIRMED tối đa 5 ảnh, mỗi ảnh không quá 2 MB), Giá bán, Định mức, Vị trí, Trọng lượng g, đơn vị cơ bản, Thêm đơn vị, Thêm thuộc tính, Bán trực tiếp. Tab **Mô tả** có công cụ định dạng và Mẫu ghi chú (hóa đơn, đặt hàng). Footer có Bỏ qua, Lưu, Lưu & Tạo thêm hàng cùng menu mũi tên. Validation và hành vi sau lưu đã xác nhận tại mục 16; xử lý ảnh/link/HTML, danh sách menu mũi tên và lỗi từng bước vẫn Pending. Ảnh mới xác nhận thông báo thiếu đơn vị cơ bản, tùy chọn g/kg, form tạo nhóm/thương hiệu, hộp chọn bảng giá và giao diện thuộc tính (mục 11).

**Mặc định thiết kế:** định mức thấp nhất **5**, cao nhất **999.999.999**, thay cho giá trị 0 thấy ở ảnh tham chiếu. Quản lý mã, barcode, giá bán, tồn theo SKU. Product cha là nhóm trình bày; ID/contract kỹ thuật cần xác nhận; mô hình vật lý đã chốt ở mục 17.1. Tồn cha chỉ được cộng từ SKU khi các đơn vị tương thích và quy đổi về cùng đơn vị cơ bản; trường hợp không quy đổi được không hiển thị tổng số sai đơn vị. Cách hiển thị thay thế và công thức quy đổi đã chốt ở mục 17.1; độ chính xác/biểu diễn chưa chốt. Tồn âm có thể xuất hiện theo ví dụ v0.2, không tự làm tròn về 0.

## 4. Chi tiết nội tuyến

Chỉ mở **một chi tiết hàng đơn hoặc SKU** cùng lúc. Nhóm cha vẫn có thể bung để truy cập SKU con; bung nhóm không được hiểu là mở một chi tiết thứ hai. Chuyển sang SKU khác thì chi tiết đang mở đóng. Trạng thái focus/cuộn và tác động đổi trang/lọc PENDING.

**Hàng đơn:** các tab Thông tin, Mô tả, ghi chú, Thẻ kho, Tồn kho. **SKU biến thể:** thêm tab Hàng hóa cùng loại. Tab Liên kết kênh bán trong ảnh tham chiếu bị loại. Tab Thông tin có ảnh, tên/nhãn, nhóm, loại, Bán trực tiếp, mã, barcode, tồn, định mức, giá, thương hiệu, vị trí, trọng lượng. CONFIRMED không triển khai nhãn và chức năng tích điểm trong phạm vi màn hình này; không suy rộng sang module khách hàng.

### 4.1 Mô tả, ghi chú

Tab có trạng thái rỗng và nút Chỉnh sửa (OBSERVED). Nút Chỉnh sửa mở **modal Chỉnh sửa hàng hóa tại tab Mô tả**. Phạm vi dữ liệu Product/SKU, định dạng lưu, mẫu ghi chú, bảo vệ nội dung nhập và quyền PENDING.

### 4.2 Thẻ kho

Thể hiện lịch sử biến động **tồn và giá vốn theo SKU**. Cột tham chiếu: Chứng từ, Thời gian, Loại giao dịch, Số lượng, Tồn cuối, Đối tác; ảnh có chứng từ CB000755 “Cập nhật giá vốn”, số lượng 0, tồn cuối 0. Giao dịch giá vốn số lượng 0 vẫn thuộc lịch sử; không suy ra giá vốn từ giá bán. Chọn mã chứng từ mở đúng chi tiết chứng từ **khi người dùng có quyền**; trường hợp không có quyền và UX thông báo PENDING. Xuất file hỗ trợ **Excel và CSV**, tái sử dụng Common Export. Phạm vi thời gian, cột xuất, phân quyền xuất, format/encoding cụ thể và cách xử lý lỗi PENDING.

### 4.3 Tồn kho

Ảnh tham chiếu có Chi nhánh, Tồn, KH đặt, Dự kiến hết, Định mức, Trạng thái. Thiết kế hiện tại **một shop, một kho**; nhãn Chi nhánh trong ảnh không mở rộng thành đa kho. Nguồn KH đặt, dự báo và cập nhật tồn PENDING. Không coi ô tồn màu xám là quyền sửa trực tiếp. Tồn/historical stocktake cần đối chiếu Inventory và SCR-IC-002.

### 4.4 Hàng hóa cùng loại

Tab tham chiếu có Mã, Tên, Giá, Tồn, Khách đặt; một hàng tổng thể hiện Tồn `---`. Ký hiệu này là quan sát, không đủ để chốt công thức hay điều kiện hiển thị. Giá/tồn/mã/barcode riêng của SKU; tổng cha tuân theo quy tắc tương thích đơn vị ở mục 3.

## 5. Thêm hàng hóa cùng loại và chỉnh sửa

### 5.1 Thêm hàng hóa cùng loại

Từ chi tiết mở modal với thông tin hiện tại được điền sẵn (ảnh cho thấy tên, nhóm, thương hiệu, giá và thuộc tính PHÂN LOẠI “Xanh (Ánh Trắng)”). SKU mới nhận **mã hàng mới**, **không sao chép barcode và tồn kho**; ảnh tham chiếu cho thấy mã Tự động, barcode trống, tồn 0 màu xám. Mã mới phải thỏa uniqueness như mục 5.2. Mọi SKU trong cùng Product phải có **tổ hợp giá trị thuộc tính duy nhất**; nếu tổ hợp kế thừa bị trùng thì không cho lưu cho đến khi sửa. Những trường khác kế thừa chính xác, hành vi lỗi và các trường kế thừa chi tiết PENDING; Lưu & Thêm hàng hóa cùng loại lưu SKU hiện tại rồi mở form SKU kế tiếp cùng Product; không mặc nhiên sao chép ảnh/mô tả/đơn vị hay sinh tồn từ hàng gốc.

### 5.2 Chỉnh sửa SKU

Modal tham chiếu có tab Thông tin/Mô tả, thêm/xóa thuộc tính và checkbox “Áp dụng thay đổi cho các hàng hóa cùng loại” mặc định tắt. Cho phép đổi mã SKU nếu **không trùng**; ID nội bộ không đổi và lịch sử giao dịch tiếp tục gắn đúng SKU. CONFIRMED mã SKU duy nhất toàn cửa hàng; cho nhập thủ công hoặc sinh tự động. Barcode không bắt buộc nhưng nếu có thì không được trùng giữa các mã hàng. Tổ hợp thuộc tính sau sửa cũng phải duy nhất trong Product.

Khi checkbox bật, **chỉ** lan truyền các trường dùng chung được xác định rõ. **Không** ghi đè mã SKU, barcode, tồn kho hoặc giá bán riêng. Whitelist đã xác nhận: tên cơ sở, nhóm hàng, thương hiệu, mô tả, ghi chú dùng chung. Các trường khác không lan truyền mặc định; phạm vi SKU đích, xem trước, nguyên tử/rollback và xung đột vẫn **PENDING**. Khi checkbox tắt, chỉ sửa SKU hiện tại. Không suy ra quyền sửa tồn từ ô màu xám.

## 6. Ngừng kinh doanh và kích hoạt lại

Menu `…` tham chiếu hiện Ngừng kinh doanh. Ngừng kinh doanh một SKU làm SKU đó **không được tham gia bán mới**, giữ tồn kho và lịch sử, vẫn được kiểm kho. Cho phép **kích hoạt lại** SKU đã ngừng kinh doanh. Quyền, xác nhận, nhãn trạng thái, tác động với đơn đặt hiện hữu và thao tác ở cấp Product/nhóm chưa có ảnh hoặc quyết định; không tự suy ra ngừng toàn nhóm. Người dùng nói không thử các thao tác này trên dữ liệu thật và hiện chưa quyết định; giữ DEC-21/22 như định hướng đã xác nhận trước đó, nhưng chưa chốt hoặc bật luồng chuyển trạng thái thực tế. Không yêu cầu thao tác thử trên production. Cập nhật giá vốn và kiểm kho cần giữ chứng từ/lịch sử theo quy tắc Inventory sau khi đối chiếu baseline.

## 7. Business rules

BR-01–17 được kế thừa; mục 16.1 bổ sung BR-18–30; mục 17 bổ sung BR-31–37. Quyết định mới hơn được ưu tiên; phạm vi bật chức năng xem mục 18.

| ID | Quy tắc | Bằng chứng |
|---|---|---|
| PRD-BR-01 | Một shop, một kho ở phạm vi hiện tại. | DEC-13 |
| PRD-BR-02 | Mã, barcode, giá bán, tồn gắn SKU; Product cha chỉ cộng tồn khi quy đổi hợp lệ. | DEC-08, 09 |
| PRD-BR-03 | Mặc định min 5, max 999.999.999; tồn có thể âm. | DEC-01, ảnh gốc 16 |
| PRD-BR-04 | Dưới định mức `stock <= min`; Vượt định mức `stock > max`; Dashboard tồn thấp `0 < stock <= min`. | DEC-27 và phạm vi KPI đã nêu |
| PRD-BR-05 | OR cùng nhóm, AND khác nhóm trên cùng SKU; một SKU khớp đưa Product cha vào kết quả. | DEC-28, 16 |
| PRD-BR-06 | Phân trang theo Product cha, mặc định 20, lựa chọn 10/20/50/100; SKU con không chiếm dòng. | DEC-03, 15 |
| PRD-BR-07 | Một chi tiết hàng/SKU mở mỗi lúc; cho bung cha để truy cập con. | DEC-14 |
| PRD-BR-08 | Cấu hình cột riêng tài khoản, ít nhất một cột; sao theo nghiệp vụ Kiểm kho. | DEC-04, 05 |
| PRD-BR-09 | Tạo hàng dùng chung form/quy tắc với SCR-IC-002; tác dụng tự thêm vào phiếu chỉ thuộc luồng kiểm kho. | DEC-07, v0.2 |
| PRD-BR-10 | Thêm cùng loại lấy thông tin hiện tại, mã mới, không copy barcode/tồn; tổ hợp thuộc tính trong Product duy nhất. | DEC-17, 18 |
| PRD-BR-11 | Áp dụng cả nhóm chỉ với trường dùng chung đã xác định; loại trừ mã SKU, barcode, tồn, giá bán riêng. | DEC-19,55; danh sách trường tại BR-28 |
| PRD-BR-12 | Đổi mã SKU nếu unique, giữ ID nội bộ và lịch sử. | DEC-20 |
| PRD-BR-13 | Ngừng KD chặn bán mới, giữ tồn/lịch sử, cho kiểm kho; có thể kích hoạt lại. | DEC-21, 22 |
| PRD-BR-14 | Thẻ kho theo SKU có biến động tồn và giá vốn; mã chứng từ mở chi tiết khi có quyền; xuất Excel/CSV qua Common Export. | DEC-23–25 |
| PRD-BR-15 | Nút Chỉnh sửa ở Mô tả mở modal edit tại tab Mô tả. | DEC-26 |
| PRD-BR-16 | Bỏ tab/cột/bộ lọc liên kết kênh bán; DEC-51 xác nhận không triển khai tích điểm trong phạm vi màn này. | DEC-11, 12 |
| PRD-BR-17 | Giữ tính năng Dự kiến hết hàng; thuật toán đã chốt DEC-65, nguồn Sales còn Pending. DEC-50 loại preset âm lịch trong phiên bản đầu. | DEC-10, 06 |

## 8. Acceptance criteria và test cases — draft

Các AC dưới đây chỉ nghiệm thu phần đã chốt; phần PENDING là điều kiện phụ thuộc, không tự lấp bằng giả định. TC là tình huống dự kiến chạy sau khi có ứng dụng.

| AC | Tiêu chí | TC tương ứng |
|---|---|---|
| PRD-AC-01 | Danh sách không hiện tab/cột/bộ lọc kênh bán; menu cột còn 16 lựa chọn quan sát được, giữ ít nhất một cột và lưu theo tài khoản. | PRD-TC-01: kiểm menu, bỏ cột cuối, đổi tài khoản/tải lại. |
| PRD-AC-02 | Mặc định phân trang 20 cha, chọn 10/20/50/100; bung con không đổi số cha trong trang. | PRD-TC-02: cha có nhiều SKU, trang đầu/cuối, đổi page size. |
| PRD-AC-03 | Mã SKU khớp tìm kiếm hiện cha và tự bung SKU khớp. | PRD-TC-03: một SKU khớp, nhiều SKU khớp, không khớp. |
| PRD-AC-04 | Các lựa chọn cùng nhóm OR, khác nhóm AND trên cùng SKU; không ghép thuộc tính từ hai SKU. | PRD-TC-04: hai SKU mỗi SKU khớp một nhóm, một SKU khớp cả hai. |
| PRD-AC-05 | Dưới min bao gồm bằng min, 0 và âm; Vượt max chỉ lớn hơn max. Link KPI Dashboard giữ `0<stock<=min`. | PRD-TC-05: -1, 0, min-1, min, min+1, max, max+1; theo link KPI. |
| PRD-AC-06 | Chỉ một chi tiết mở; cha có thể bung để mở con. | PRD-TC-06: mở SKU A rồi B, cha vẫn bung, chuyển trang/lọc cần contract bổ sung. |
| PRD-AC-07 | Tạo hàng có min 5/max 999.999.999, dữ liệu SKU riêng và form dùng chung SCR-IC-002; luồng kiểm kho tự thêm SKU, Thực tế trống. | PRD-TC-07: hai điểm vào, kiểm mặc định, kiểm kết quả trong phiếu. |
| PRD-AC-08 | Thêm cùng loại có mã mới, barcode trống, không copy tồn và chặn tổ hợp thuộc tính trùng. | PRD-TC-08: tổ hợp trùng/khác, lưu và đối chiếu SKU gốc. |
| PRD-AC-09 | Sửa mã unique giữ ID/lịch sử; checkbox tắt chỉ sửa SKU hiện tại; bật không ghi đè bốn trường riêng. | PRD-TC-09: mã trùng, mã hợp lệ, checkbox tắt/bật; whitelist BR-28; phạm vi đích/tích hợp còn chờ. |
| PRD-AC-10 | Nguyên tắc ngừng KD chặn bán mới, vẫn còn tồn/lịch sử và cho kiểm kho; kích hoạt lại cho bán mới. Chuyển trạng thái Deferred theo DEC-66. | PRD-TC-10: bán trước/sau, stocktake khi inactive, lịch sử, reactivation. |
| PRD-AC-11 | Thẻ kho theo SKU có giao dịch tồn/giá vốn kể cả qty 0; chứng từ mở đúng chi tiết nếu có quyền. | PRD-TC-11: CB000755, SKU khác, chứng từ có/không quyền. |
| PRD-AC-12 | Xuất Thẻ kho thành Excel và CSV qua Common Export. | PRD-TC-12: hai format và đối chiếu dữ liệu; phạm vi export chờ contract. |
| PRD-AC-13 | Nút Chỉnh sửa trong Mô tả mở đúng modal và tab Mô tả của SKU đang xem. | PRD-TC-13: hàng đơn/SKU con, dữ liệu rỗng/có nội dung. |
| PRD-AC-14 | Nhãn Không tích điểm không hiện trong phạm vi màn hình v1. | PRD-TC-14: cấu hình shop không loyalty; nhánh có loyalty chờ phạm vi. |
| PRD-AC-15 | Tồn cha chỉ có tổng hợp số khi các đơn vị quy đổi hợp lệ. | PRD-TC-15: cùng đơn vị, quy đổi hợp lệ, không quy đổi được; cách hiển thị nhánh cuối chờ chốt. |

**Trạng thái cần thiết để thiết kế/kiểm thử sau:** tải, rỗng, lỗi, thành công của danh sách/lưu/xuất; lỗi ảnh >2 MB, mã/tổ hợp trùng, mất mạng, chỉnh sửa đồng thời; focus modal, bàn phím, nhãn nút icon và thông báo đọc được. Đây là yêu cầu chất lượng cần đặc tả UI/contract cụ thể trước nghiệm thu; ảnh tĩnh chưa xác minh. Sao chép nay có AC/TC dự thảo về mở form và prefill (mục 13); chưa đặt AC chính thức về lưu. Xóa và In tem mã tiếp tục Pending.

## 9. Phụ thuộc và điểm còn chờ

| ID | Nguồn/đầu việc | Phần bị chặn |
|---|---|---|
| PRD-DEP-01 | ZIP baseline Kiểm kho đầy đủ; `inventory-rules.md`, `stocktake-rules.md`, SCR-IC-001/002 | Đối chiếu form dùng chung, nguồn tồn/giá vốn, chứng từ, stocktake inactive, rollback. Đã đọc trực tiếp ZIP và các quy tắc liên quan trong lần cập nhật v0.4; các hợp đồng nghiệp vụ còn thiếu vẫn Pending. |
| PRD-DEP-02 | Contract Product–SKU–Attribute–Unit | Quy đổi, giá/đơn vị và sinh biến thể đã chốt DEC-60–62; còn độ chính xác, tổng không tương thích, mã/barcode theo đơn vị và hợp đồng tích hợp. Unique mã toàn shop và barcode giữa mã hàng đã chốt. |
| PRD-DEP-03 | Forecast và Dashboard | Thuật toán đã chốt DEC-65; nguồn Sales/Return, kỳ thiếu dữ liệu, phạm vi bộ đếm, điều hướng KPI còn phụ thuộc. |
| PRD-DEP-04 | Common Export, RBAC, document detail | Phạm vi file, quyền xem chứng từ/xuất, trạng thái không quyền. |
| PRD-DEP-05 | Shop configuration | Bỏ âm lịch v1, bỏ loyalty trong màn này; không suy rộng sang module khác. |
| PRD-DEP-06 | Ảnh/tương tác bổ sung | Xóa, Sao chép, In tem mã; Thêm đơn vị/thuộc tính; tooltip checkbox áp dụng nhóm; popup Ngừng kinh doanh; menu cạnh Lưu & Tạo thêm hàng; Tạo mới nhóm/thương hiệu/vị trí; thanh công cụ chọn nhiều. |

**Còn mở:** kỹ thuật và hợp đồng tích hợp ở mục 18. Tồn đầu qua form bị giới hạn 0; dự báo, quy đổi, sinh biến thể và đích sao chép đã chốt. Xóa/In tem mã/chuyển trạng thái/bulk mutation tiếp tục hoãn.

## 10. Nhật ký quyết định

Người dùng đã đồng ý **10/10** quyết định vòng 1 và **18/18** quyết định vòng 2 ngày 01/12/2026. Mã 01–28 trong bảng được giữ nguyên từ v0.3; PRD-DEC-01–10 của v0.2 đã được ánh xạ lại theo đúng thứ tự câu hỏi (v0.2 từng gộp min/max thành một dòng).

| ID | Quyết định đã xác nhận |
|---|---|
| PRD-DEC-01 | Min mặc định 5. |
| PRD-DEC-02 | Max mặc định 999.999.999. |
| PRD-DEC-03 | Phân trang 20 mặc định; 10/20/50/100. |
| PRD-DEC-04 | Sao đánh dấu dùng nghiệp vụ Kiểm kho. |
| PRD-DEC-05 | Cột theo tài khoản, ít nhất một cột. |
| PRD-DEC-06 | Không cần âm lịch nếu shop không có nhu cầu. |
| PRD-DEC-07 | Form tạo chung SCR-IC-002. |
| PRD-DEC-08 | Giá, tồn, mã, barcode riêng SKU. |
| PRD-DEC-09 | Tồn cha cộng khi quy đổi được về đơn vị cơ bản. |
| PRD-DEC-10 | Giữ Dự kiến hết hàng, thuật toán chốt riêng. |
| PRD-DEC-11 | Bỏ tab, cột, bộ lọc Liên kết kênh bán. |
| PRD-DEC-12 | Bỏ nhãn Không tích điểm nếu shop không có loyalty (được cụ thể hóa bởi DEC-51). |
| PRD-DEC-13 | Một shop, một kho. |
| PRD-DEC-14 | Một chi tiết hàng/SKU mở mỗi lúc, cha có thể bung. |
| PRD-DEC-15 | Phân trang theo cha; con không chiếm dòng. |
| PRD-DEC-16 | Tìm khớp SKU hiện cha và tự bung SKU khớp. |
| PRD-DEC-17 | Thêm cùng loại kế thừa thông tin hiện tại, mã mới, không copy barcode/tồn. |
| PRD-DEC-18 | Tổ hợp thuộc tính duy nhất trong Product. |
| PRD-DEC-19 | Chỉ lan truyền trường dùng chung được định nghĩa; không ghi đè mã/barcode/tồn/giá riêng. |
| PRD-DEC-20 | Đổi mã nếu unique, giữ ID nội bộ/lịch sử. |
| PRD-DEC-21 | Inactive chặn bán mới, giữ tồn/lịch sử, cho kiểm kho. |
| PRD-DEC-22 | Cho kích hoạt lại. |
| PRD-DEC-23 | Thẻ kho có lịch sử tồn và giá vốn theo SKU. |
| PRD-DEC-24 | Click chứng từ mở chi tiết tương ứng nếu có quyền. |
| PRD-DEC-25 | Xuất Excel/CSV qua Common Export. |
| PRD-DEC-26 | Chỉnh sửa ở Mô tả mở modal tại tab Mô tả. |
| PRD-DEC-27 | Dưới min `<=`; trên max `>`; link KPI Dashboard giữ đúng scope `0<stock<=min`. |
| PRD-DEC-28 | OR cùng nhóm, AND khác nhóm trên cùng SKU. |

**Lịch sử v0.5:** khi đó chưa đồng bộ docs-spec. V1.0 rà soát ở mục 18; không thay đổi app code, không kiểm thử ứng dụng.


## 11. Bằng chứng bổ sung v0.4 — đợt ảnh thứ ba

Các ảnh được đánh số `REF-PROD-C01`–`REF-PROD-C20` theo đúng thứ tự gửi mới, không ghi đè số ảnh hai đợt cũ. Các tệp nguồn là PNG người dùng gửi ngày 01/12/2026; tên cuối bảng dùng để đối chiếu. Không nhấn Lưu, Xóa, Ngừng kinh doanh hoặc Kinh doanh trở lại trên dữ liệu thật để kiểm chứng. Ảnh chỉ chứng minh UI tại thời điểm chụp.

| REF | Tên tệp (hậu tố thời gian) | Quan sát |
|---|---|---|
| REF-PROD-C01 | 055408 | Sao chép hàng một mẫu: modal Tạo hàng hóa, ảnh gốc, tên cơ sở, nhóm PHẤN MÁ, thương hiệu JUDYDOLL, giá 195.000, mã Tự động, barcode trống, tồn 0 ô xám. |
| REF-PROD-C02 | 055701 | Thuộc tính PHÂN LOẠI 04 dạng chip xóa được, Chọn nhanh; giá đơn vị cơ bản 195.000; định mức 0 và 999.999.999 trên tham chiếu. |
| REF-PROD-C03 | 055714 | Tab Mô tả/Mẫu ghi chú rỗng; footer Lưu, Bỏ qua, Lưu & Tạo thêm hàng và mũi tên. |
| REF-PROD-C04 | 060014 | Sao chép nhóm nhiều mẫu: tên móc khóa Flower Knows, nhóm BỘ TRANG ĐIỂM, thương hiệu FLOWER KNOWS, giá 250.000; mã tự động, barcode trống, tồn 0 ô xám. |
| REF-PROD-C05 | 060029 | Hai chip PHÂN LOẠI Xanh (Ánh Trắng), Hồng (Ánh Hồng); bảng Hàng cùng loại với quy đổi 1, mã tự động, barcode trống, giá 250.000, tồn 0 từng dòng, xóa dòng, Thiết lập giá. |
| REF-PROD-C06 | 060040 | Tab Mô tả/Mẫu ghi chú của form sao chép nhóm; trống trong ví dụ. |
| REF-PROD-C07 | 060705 | Toast đỏ “Chưa nhập Đơn vị cơ bản”. |
| REF-PROD-C08 | 060834 | Tên đơn vị cơ bản chai, giá 250.000; lốc = 4 chai, giá 1.000.000; Bán trực tiếp được chọn ở cả hai dòng. |
| REF-PROD-C09 | 060909 | Chọn thuộc tính; placeholder Nhập giá trị thuộc tính và enter; Chọn nhanh, xóa; trước khi chọn loại, ô giá trị và Chọn nhanh hiển thị xám. |
| REF-PROD-C10 | 060948 | Tooltip phạm vi áp dụng thay đổi cho hàng hóa cùng loại (chi tiết mục 11.3). |
| REF-PROD-C11 | 061010 | Modal Tạo nhóm hàng: Tên nhóm, Nhóm cha, Bỏ qua, Lưu, X. |
| REF-PROD-C12 | 061024 | Modal Tạo thương hiệu: Tên thương hiệu, Bỏ qua, Lưu, X. |
| REF-PROD-C13 | 061041 | Modal Chọn bảng giá: Có 1 bảng giá đang hoạt động, ƯU ĐÃI, ô Giá bán, Bỏ qua, Xong, X. |
| REF-PROD-C14 | 061101 | Tooltip Bán trực tiếp: “Sản phẩm này được phép bán và sẽ xuất hiện tại màn hình bán hàng”. |
| REF-PROD-C15 | 061126 | Dropdown trọng lượng: g, kg; g được chọn. |
| REF-PROD-C16 | 061153 | Checkbox nhiều dòng, checkbox tiêu đề trạng thái chọn một phần (dấu trừ). |
| REF-PROD-C17 | 061213 | Nhóm (2) Mã hàng được chọn và cả SP042851, SP042852 cũng được chọn khi bung nhóm. |
| REF-PROD-C18 | 061320 | Popup nhóm hàng: Tìm kiếm, cây, số đếm, checkbox, handle chấm, Tạo mới, Chọn tất cả, Áp dụng. |
| REF-PROD-C19 | 061352 | Trạng thái: Tất cả, Hàng đang kinh doanh, Hàng ngừng kinh doanh; đang chọn Hàng đang kinh doanh. |
| REF-PROD-C20 | 061418 | Bộ lọc MÀU SẮC mở danh sách giá trị #01, #02, #03 Nâu, #04 Ghi Đá, #04 Snow Dancer. |

Tên đầy đủ của mỗi tệp mới: `image(20261201-HHMMSS).png` với hậu tố ở bảng. Mỗi ảnh đã được kiểm tra mở được bằng PIL trong phiên này. Tài liệu không sao chép ảnh dữ liệu shop vào ZIP baseline.

### 11.1 Sao chép hàng hóa — hai chế độ quan sát

Tái sử dụng modal Tạo hàng hóa; sao chép là đường vào của form, không phải mở form Sửa. Không thay đổi bản gốc khi chỉ mở modal. Ảnh cho thấy dữ liệu được điền sẵn, nhưng chưa kiểm chứng dữ liệu lưu thực tế hoặc việc phát sinh bản ghi trước Lưu; nguyên tắc không tạo bản ghi trước Lưu là đề xuất, chưa chốt cho Product. Tách `COPY_SINGLE` và `COPY_GROUP` ở đặc tả logic; tên mode là đề xuất, không phải API.

| Trường | Sao chép hàng đơn (C01–C03) | Sao chép nhóm (C04–C06) | Điều kiện nghiệm thu còn mở |
|---|---|---|---|
| Tên hàng | Tên cơ sở không kèm 04 | Tên cơ sở nhóm | Khi sửa tên, cách ghép tên biến thể |
| Mã hàng | Tự động | Tự động từng dòng | Unique toàn shop, nhập tay hoặc tự động (DEC-29); thuật toán sinh mã Pending |
| Mã vạch | Trống | Trống từng dòng | Optional, unique nếu có (DEC-30) |
| Nhóm, thương hiệu | Điền sẵn | Điền sẵn | Phạm vi kế thừa và sửa |
| Giá | 195.000, giá đơn vị trùng | 250.000 mỗi dòng | SKU khác giá, bảng giá phụ, thay đổi giá chung |
| Ảnh | Ảnh gốc được hiện | Chưa có ảnh trong ví dụ | Copy asset hay tham chiếu, quản lý ảnh khi sửa/xóa |
| Tồn | 0, ô xám | 0 mỗi dòng, ô dạng input | Form v1.0 chỉ cho tồn 0 (DEC-64); luồng nhập tồn đầu trực tiếp hoãn |
| Thuộc tính | PHÂN LOẠI 04 | Hai chip Xanh/Hồng và hai dòng biến thể | Tổ hợp duy nhất trong cùng Product đã chốt; bản sao thuộc Product mới độc lập (DEC-63) |
| Định mức | 0 / 999.999.999 ở KiotViet | 0 / 999.999.999 ở KiotViet | Hệ thống thiết kế mặc định min 5; có sao chép định mức gốc hay dùng mặc định chưa chốt |
| Mô tả/ghi chú | Rỗng | Rỗng | Không suy ra có/không copy từ ví dụ rỗng |
| Lịch sử/ID | Không hiển thị trong modal | Không hiển thị trong modal | Không sao chép lịch sử/chứng từ; mã mới (DEC-54); ID mới là yêu cầu logic để tách dữ liệu gốc |

**Phân biệt:** Thêm hàng hóa cùng loại (DEC-17) tạo SKU mới thuộc nhóm hiện tại theo định hướng, còn Sao chép nhóm đang có form với nhiều dòng. DEC-63 xác nhận sao chép tạo Product mới độc lập, không gắn nhóm gốc; thêm cùng loại thuộc Product gốc. Nút Xóa dòng trong bảng Hàng cùng loại chỉ loại tổ hợp chưa lưu theo DEC-62; không xóa hàng đã lưu. Lưu & Tạo thêm hàng: lưu rồi mở form tạo mới (DEC-58); các lựa chọn trong menu cạnh nút vẫn Pending. Hủy/rời form, lỗi một biến thể, xử lý trùng mã, lưu nguyên tử nhiều SKU và xử lý ảnh cần chốt ở v0.5 hoặc sau.

### 11.2 Đơn vị, thuộc tính và bảng biến thể

**Đơn vị tính:** ảnh C07 xác nhận UI có báo thiếu đơn vị cơ bản; chưa biết báo khi bấm Thêm đơn vị hay Lưu nên không cố định trigger. C08 có một dòng đơn vị quy đổi: Tên đơn vị, Giá trị quy đổi, tên đơn vị cơ bản hiển thị cạnh giá trị, Giá bán, checkbox Bán trực tiếp; nút Thêm đơn vị. Ví dụ 1 lốc = 4 chai, giá lốc 1.000.000 bằng bốn lần giá chai 250.000. Đây là ví dụ số, không chứng minh cơ chế tự tính hoặc giá bắt buộc theo hệ số.

| Dữ liệu logic đề xuất | Mục đích | Trạng thái |
|---|---|---|
| Base unit | Đơn vị chuẩn lưu kho cho một SKU vật lý | CONFIRMED DEC-60; độ chính xác Pending |
| Conversion unit | Tên đơn vị và hệ số quy về đơn vị cơ bản | CONFIRMED DEC-60–61; mã/barcode Pending |
| Conversion factor | Số lượng đơn vị cơ bản tương ứng một đơn vị quy đổi | CONFIRMED > 0; độ chính xác và giới hạn PENDING |
| Unit sale price | Giá bán theo đơn vị, có thể khác giá quy đổi tuyến tính | CONFIRMED giá gợi ý theo hệ số, cho sửa (DEC-61) |
| Direct sale | Cờ hiển thị bán theo đơn vị | OBSERVED; phạm vi cờ chung và cờ từng đơn vị chưa chốt |

**Quy tắc bảo toàn tồn (DEC-60–61):** dùng một tồn vật lý theo SKU, không lưu thêm tồn độc lập cho lốc/thùng của cùng SKU. Ví dụ tồn 20 chai, bán 2 lốc × 4 chai thì còn 12 chai; không cộng 20 chai và 5 lốc như hai SKU độc lập. Cần xác định quy đổi từng dòng chứng từ, số lẻ, barcode theo đơn vị, định giá và ảnh hưởng đổi hệ số sau giao dịch. Ví dụ minh họa quy tắc đã chốt; hợp đồng tích hợp Inventory chi tiết vẫn Pending. Không gộp các dung tích/màu khác nhau thành cùng SKU vật lý.

**Thuộc tính:** C09 có dropdown tên thuộc tính, nhập giá trị bằng Enter, Chọn nhanh và icon xóa. C02 và C05 có chip giá trị xóa riêng. Ảnh C05 chứng minh trường hợp một thuộc tính hai giá trị tạo hai dòng bảng Hàng cùng loại trên form. Chưa có ảnh nhiều thuộc tính; DEC-62 đã chốt tích Descartes và loại tổ hợp chưa lưu, không tự xóa SKU đã lưu. Thứ tự sinh, giới hạn, giữ dữ liệu dòng vẫn Pending. DEC-18 yêu cầu tổ hợp giá trị duy nhất trong Product; đề xuất chuẩn hóa tên/giá trị và chống trùng sau trim, không mặc nhiên áp dụng so sánh không dấu cho mã hoặc thuộc tính.

| Cột bảng Hàng cùng loại | Quan sát C05 | Pending |
|---|---|---|
| Giá trị thuộc tính | Tên biến thể, mỗi dòng một giá trị ở ví dụ | Nhiều thuộc tính, tên ghép, tổ hợp bị loại |
| Quy đổi | 1, ô xám | Đơn vị quy đổi, ràng buộc và nguồn hệ số |
| Mã hàng | Placeholder Tự động | Nhập thủ công hoặc tự động; unique toàn shop; xử lý đồng thời Pending |
| Mã vạch | Trống | Optional, unique giữa mã hàng; phạm vi barcode theo đơn vị Pending |
| Giá bán | 250.000 mỗi dòng | Hành vi mặc định và chỉnh giá riêng |
| Tồn kho | 0, ô dạng input | V1.0 tồn 0, không nhập trực tiếp qua form; nếu mở rộng cần chứng từ và giá vốn |
| Xóa | Icon thùng rác mỗi dòng | DEC-62 chỉ loại tổ hợp chưa lưu; xóa SKU đã lưu Pending |

### 11.3 Tooltip áp dụng nhóm và các modal phụ

**C10 — nguyên văn nội dung tooltip (xuống dòng được chuẩn hóa):** Chỉ áp dụng với những thay đổi trên các trường: Tên hàng, Nhóm hàng, Thương hiệu, Vị trí, Giá bán, VAT (%), Tỷ lệ tính thuế, Trọng lượng, Hình ảnh, Đơn vị cơ bản, Định mức tồn, Mô tả, Mẫu ghi chú (hóa đơn, đặt hàng).

| Trường | KiotViet tooltip | Thiết kế dự án |
|---|---|---|
| Tên, nhóm, thương hiệu, mô tả, mẫu ghi chú | Có | CONFIRMED danh sách câu 55 (chỉ trường dùng chung) |
| Vị trí, trọng lượng, ảnh, đơn vị cơ bản, định mức | Có | PENDING có áp dụng nhóm không, đặc biệt đơn vị ảnh hưởng chứng từ |
| Giá bán | Có | DEC-19 đã xác nhận **không ghi đè giá bán riêng của SKU**; không áp dụng tooltip tham chiếu thay cho quyết định |
| VAT, tỷ lệ tính thuế | Có | Phạm vi thuế PENDING; không tự bổ sung vào form |
| Mã SKU, barcode, tồn kho | Không nằm trong danh sách | DEC-19 không ghi đè; giữ nguyên |

Checkbox mặc định tắt; khi bật chỉ được lan truyền tên cơ sở, nhóm hàng, thương hiệu, mô tả và ghi chú dùng chung (DEC-55). Chưa cho thực thi production cho tới khi chốt quyền, phạm vi đích và xử lý xung đột. Không thay đổi thuộc tính hoặc giá trị quy đổi hàng loạt mà không kiểm tra giao dịch phụ thuộc. Đề xuất hiện số SKU bị ảnh hưởng và xác nhận trước khi lưu; rollback toàn bộ nếu lỗi, nhưng chưa quyết định.

**Tạo nhóm hàng (C11):** modal tên nhóm, nhóm cha (dropdown), Lưu/Bỏ qua/X. Đề xuất tên bắt buộc, nhóm cha tùy chọn, chặn cây vòng lặp, trùng tên cùng cha; quy tắc độ sâu, tự chọn nhóm mới sau lưu, quyền, sửa/xóa nhóm và dữ liệu trùng Pending. **Tạo thương hiệu (C12):** tên thương hiệu, Lưu/Bỏ qua/X; đề xuất tên bắt buộc và chống trùng; tự chọn sau lưu, quyền và quản lý thương hiệu Pending. **Tạo vị trí:** chưa có ảnh, Pending, không giả định giống hai modal này.

**Chọn bảng giá (C13):** modal tiêu đề Chọn bảng giá, số bảng đang hoạt động, danh sách Tên bảng giá và Giá bán, Bỏ qua/Xong/X. Ví dụ chỉ có ƯU ĐÃI và ô giá trống. Chưa biết ô trống là không override hay 0, scope SKU/nhóm, ngày hiệu lực, đồng bộ khi bấm Xong và Lưu, quyền sửa giá. Chờ SCR-PRICE-001; không tự tạo bảng giá hoặc coi giá bảng là giá vốn.

**Bán trực tiếp (C14):** tooltip xác nhận ý nghĩa tham chiếu là được phép bán và xuất hiện tại màn hình bán hàng. Trạng thái ACTIVE/INACTIVE đã có định hướng DEC-21; đề xuất chỉ bán mới khi SKU hoạt động và đơn vị có Bán trực tiếp, nhưng contract bán hàng còn Pending. **Trọng lượng (C15):** quan sát g/kg, g được chọn; quy đổi 1 kg = 1.000 g là quan hệ đơn vị, không tự xác định trường lưu hoặc cách làm tròn. Validation không âm và giới hạn cần chốt.

### 11.4 Chọn nhiều, lọc nhóm và trạng thái

C16 xác nhận checkbox tiêu đề có trạng thái indeterminate (dấu trừ) khi chỉ một phần dòng được chọn. C17 cho thấy một nhóm được chọn và hai SKU con đều tick. Không có ảnh lúc bỏ chọn một SKU con hoặc chọn toàn bộ nhiều trang. Không thấy thanh công cụ hành động hàng loạt đầy đủ. CONFIRMED giữ chọn qua trang và xóa khi đổi bộ lọc (DEC-48). Header chỉ chọn trang hiện tại, parent chọn các SKU hợp lệ trong phạm vi lọc, child chọn riêng, deduplicate theo ID là đề xuất chưa chốt; đặc biệt phạm vi cha khi một phần SKU bị lọc/ẩn hoặc không có quyền. Không tự triển khai xóa, xuất, in hoặc ngừng kinh doanh hàng loạt.

C18 xác nhận popup nhóm có tìm kiếm, danh sách cây, nhiều checkbox, bộ đếm, handle dạng chấm, nút Tạo mới, Chọn tất cả và Áp dụng. Đã xác nhận chọn nhóm cha bao gồm hàng thuộc nhóm con. Chưa xác nhận kéo thả, nguồn số đếm, chọn tất cả chỉ nhóm đang tìm hay cả cây, Bỏ qua hoặc đóng ngoài. OR/AND trên cùng SKU theo DEC-28; câu 43 đã xác nhận chọn nhiều nhóm gồm nhóm con. C19 bổ sung danh sách trạng thái đầy đủ **quan sát được**: Tất cả, Hàng đang kinh doanh, Hàng ngừng kinh doanh. C20 xác nhận bộ lọc thuộc tính mở danh sách các giá trị có sẵn; chưa biết đa chọn, tìm kiếm không dấu hoặc áp dụng ngay.

## 12. Phạm vi hoãn và nhật ký quyết định vòng 3

Người dùng nói nút Xóa sẽ xóa sản phẩm, nhưng không thử thao tác do đang trải nghiệm trên dữ liệu thật. Đây là mô tả mục đích, không phải xác nhận điều kiện xóa hay hard/soft delete. Không thực hiện xóa/ngừng/kích hoạt lại để lấy ảnh. In tem mã chưa quyết định. DEC-21 và DEC-22 vẫn được lưu làm nguyên tắc lịch sử; chi tiết chuyển trạng thái và khả năng phát hành chức năng tạm hoãn theo yêu cầu mới, chưa được coi là đã kiểm chứng hoặc được phép triển khai.

| ID | Vấn đề | Trạng thái v0.4 | Điều kiện mở lại |
|---|---|---|---|
| PRD-DEP-10 | Xóa hàng hóa: điều kiện, soft/hard delete, popup, quyền | PENDING; không bật chức năng | Quyết định nghiệp vụ và môi trường test |
| PRD-DEP-11 | Ngừng/kích hoạt: popup, trạng thái, quyền, đơn hàng hiện hữu | PENDING triển khai; DEC-21/22 lưu lịch sử | Quyết định hoặc sandbox test an toàn |
| PRD-DEP-12 | In tem mã | PENDING, chưa quyết định | Yêu cầu mẫu tem, dữ liệu barcode, khổ in và quyền |
| PRD-DEP-13 | Sao chép đơn/nhóm | Form đã quan sát; DEC-54/63 chốt nguyên tắc và đích; chi tiết lưu/prefill PENDING | DEC-54 đã chốt; DEC-63 chốt đích sao chép; còn hợp đồng đơn vị và phạm vi cấu hình chi tiết |
| PRD-DEP-14 | Tổ hợp thuộc tính và đơn vị | Quy đổi và sinh tổ hợp CONFIRMED; tích hợp lưu PENDING | Quyết định Product/Unit, nguồn tồn và giao dịch |
| PRD-DEP-15 | Apply group | Whitelist đã xác nhận; thực thi/rollback/quyền PENDING | Định nghĩa phạm vi đích, rollback, quyền; giữ DEC-19/55 |
| PRD-DEP-16 | Modal nhóm/thương hiệu/vị trí, bảng giá | OBSERVED nhóm/brand/giá; vị trí PENDING | Master data, SCR-PRICE-001, RBAC |
| PRD-DEP-17 | Checkbox và bulk action | OBSERVED chọn dòng/cha, toolbar PENDING | Phạm vi lọc và quyết định thao tác |
| PRD-DEP-18 | Ảnh bổ sung còn thiếu | PENDING; không bắt buộc thu thập hiện tại | Khi shop có thể cung cấp hoặc tự quyết thiết kế |

Các mục thiếu ảnh: popup Xóa/Ngừng KD/Kinh doanh trở lại; In tem mã; Chọn nhanh thuộc tính và nhiều loại thuộc tính; menu Lưu & Tạo thêm hàng; tạo vị trí; menu + Tạo mới; bánh răng; toolbar chọn nhiều; Tùy chỉnh giá trị tồn; dropdown Loại hàng; ví dụ tìm chính xác mã SKU; các trạng thái sau lưu. Không tự thêm hành vi vào phạm vi đã chốt.

**Cập nhật vòng 3 (v0.5):** câu 29–59 đã được xác nhận, ngoại trừ 52–53 về Xóa. Bảng dưới là nhật ký 31 câu, 29 CONFIRMED và 2 PENDING; không mở lại những quyết định đã xác nhận.

| Decision ID | Quyết định | Trạng thái |
|---|---|---|
| PRD-DEC-29 | Mã hàng duy nhất toàn cửa hàng, nhập thủ công hoặc tự động | CONFIRMED |
| PRD-DEC-30 | Barcode không bắt buộc, không trùng giữa mã hàng | CONFIRMED |
| PRD-DEC-31 | Tên hàng cho phép trùng | CONFIRMED |
| PRD-DEC-32 | Nhóm hàng hỗ trợ cha/con | CONFIRMED |
| PRD-DEC-33 | Tối đa một thương hiệu/hàng hóa | CONFIRMED |
| PRD-DEC-34 | Có nhiều nhà cung cấp/hàng hóa | CONFIRMED |
| PRD-DEC-35 | SKU nhiều vị trí trong một kho | CONFIRMED |
| PRD-DEC-36 | Tối đa 5 ảnh, mỗi ảnh 2 MB | CONFIRMED |
| PRD-DEC-37 | Giá bán >= 0 | CONFIRMED |
| PRD-DEC-38 | Tồn đầu mặc định 0; nếu cho phép nhập >0 phải có chứng từ; DEC-64 hoãn nhập trực tiếp qua form | CONFIRMED |
| PRD-DEC-39 | Min/max không âm, min <= max | CONFIRMED |
| PRD-DEC-40 | Sắp xếp hàng hóa mới tạo trước | CONFIRMED |
| PRD-DEC-41 | Tìm một phần mã, tên, barcode, hỗ trợ không dấu | CONFIRMED |
| PRD-DEC-42 | Hai ô tìm nâng cao kết hợp AND | CONFIRMED |
| PRD-DEC-43 | Chọn nhiều nhóm, gồm nhóm con | CONFIRMED |
| PRD-DEC-44 | Còn hàng >0 | CONFIRMED |
| PRD-DEC-45 | Hết hàng <=0 | CONFIRMED |
| PRD-DEC-46 | Hàng tổng theo SKU khớp, toàn bộ kết quả lọc, không đếm cha trùng | CONFIRMED |
| PRD-DEC-47 | Giá cha hiển thị khoảng min–max | CONFIRMED |
| PRD-DEC-48 | Giữ chọn qua trang, đổi lọc xóa chọn | CONFIRMED |
| PRD-DEC-49 | Mặc định Hàng đang kinh doanh | CONFIRMED |
| PRD-DEC-50 | Bỏ âm lịch v1 | CONFIRMED |
| PRD-DEC-51 | Không tích điểm trong phạm vi màn này | CONFIRMED |
| PRD-DEC-52 | Không xóa hàng đã có giao dịch — PENDING/hoãn | PENDING |
| PRD-DEC-53 | Chỉ xóa hàng không giao dịch, không chứng từ/đơn, tồn 0 — PENDING/hoãn | PENDING |
| PRD-DEC-54 | Sao chép cấu hình, mã mới, không copy barcode, tồn, lịch sử | CONFIRMED |
| PRD-DEC-55 | Apply nhóm: tên, nhóm, brand, mô tả, ghi chú; bảo vệ trường riêng | CONFIRMED |
| PRD-DEC-56 | Rời form chưa lưu hỏi xác nhận | CONFIRMED |
| PRD-DEC-57 | Lưu đóng form và cập nhật danh sách | CONFIRMED |
| PRD-DEC-58 | Lưu & Tạo thêm hàng mở form mới sau lưu | CONFIRMED |
| PRD-DEC-59 | Lưu & Thêm hàng cùng loại mở form SKU tiếp theo cùng Product | CONFIRMED |

## 13. AC/TC bổ sung và validation dự thảo (kế thừa)

Giữ 15 AC/TC v0.3 và 17 BR, không đổi ID. Mục 16 bổ sung AC/TC v0.5 và ghi rõ tiêu chí cũ đã được hoàn thiện bởi quyết định mới. Các mục sau chỉ là tiêu chí kiểm tra giao diện đã quan sát hoặc ứng viên nghiệm thu, không biến quy tắc chưa xác nhận thành baseline. PRD-AC-10 của v0.3 tạm hoãn kiểm thử chuyển trạng thái thực tế; phạm vi nguyên tắc đã thống nhất được lưu lại.

| AC ID | Tiêu chí dự thảo | TC ID và trường hợp |
|---|---|---|
| PRD-AC-16 | Form sao chép hàng đơn thể hiện prefill và mã/barcode/tồn khởi tạo theo thiết kế được chốt | PRD-TC-16: mở bản sao hàng có ảnh, giá, thuộc tính 04; so với dữ liệu gốc; không lưu dữ liệu thực |
| PRD-AC-17 | Form sao chép nhóm hiện đủ dòng biến thể và các cột quan sát | PRD-TC-17: nhóm Xanh/Hồng, mỗi dòng quy đổi 1, giá 250.000, mã auto, barcode trống, tồn 0; không thực thi lưu |
| PRD-AC-18 | Cảnh báo thiếu đơn vị cơ bản, hiển thị dòng quy đổi | PRD-TC-18: kiểm thông báo, ví dụ chai/lốc 4 chai; trigger và tự tính giá chờ quyết định |
| PRD-AC-19 | Thuộc tính có chọn tên, nhập giá trị, chip, chọn nhanh, xóa và bảng dòng theo contract | PRD-TC-19: một thuộc tính 2 giá trị; trùng, xóa, nhiều thuộc tính chờ contract |
| PRD-AC-20 | Tooltip thiết kế phản ánh whitelist đã chốt, không ghi đè giá riêng | PRD-TC-20: giá SKU A/B khác nhau; chỉnh tên và giá, tick apply; giá B giữ nguyên; whitelist theo DEC-55 |
| PRD-AC-21 | Modal nhóm có Tên nhóm/Nhóm cha và modal thương hiệu có Tên thương hiệu | PRD-TC-21: mở/đóng modal, trống/cha con/trùng sau khi chốt validation |
| PRD-AC-22 | Bảng giá hiển thị tên/giá của các bảng theo hợp đồng Pricing | PRD-TC-22: một bảng ƯU ĐÃI, giá trống, Xong/Bỏ qua; chưa chốt save |
| PRD-AC-23 | Tooltip Bán trực tiếp và dropdown g/kg thể hiện đúng lựa chọn | PRD-TC-23: trạng thái tick và không tick, g/kg; tác động bán và lưu trọng lượng chờ contract |
| PRD-AC-24 | Checkbox tiêu đề thể hiện trạng thái chọn một phần, chọn cha/con theo quy tắc sau chốt | PRD-TC-24: một vài dòng được chọn, cha có 2 SKU, bỏ một con, qua trang, lọc; hành vi cuối Pending |
| PRD-AC-25 | Popup nhóm hàng có cây, tìm kiếm, số đếm, checkbox, Chọn tất cả, Áp dụng | PRD-TC-25: tìm tên nhóm, bung cha, chọn nhiều, hủy; bao gồm nhóm con; số đếm Pending |
| PRD-AC-26 | Bộ lọc trạng thái gồm ba lựa chọn đã quan sát | PRD-TC-26: Tất cả/đang/ngừng với dữ liệu giả; mặc định Hàng đang kinh doanh (DEC-49) |
| PRD-AC-27 | Bộ lọc thuộc tính hiển thị giá trị dữ liệu | PRD-TC-27: MÀU SẮC có #01/#02/#03 Nâu; không ghép điều kiện khác SKU theo DEC-28 |
| PRD-AC-28 | Nghiệp vụ chưa quyết định không thực hiện thay đổi dữ liệu thật | PRD-TC-28: kiểm tra phạm vi thiết kế, không chạy Xóa/Ngừng/In trên production; khi triển khai phải có quyết định và RBAC |

Validation đã chốt: mã/barcode trùng (barcode nếu có), tổ hợp trùng, giá âm, min/max âm hoặc min > max, quá 5 ảnh hoặc mỗi ảnh > 2 MB. Tên và nhóm có nhãn bắt buộc theo quan sát; chi tiết lỗi và giới hạn khác còn Pending. Các vấn đề hệ số, độ chính xác theo đơn vị, lưu nhiều SKU lỗi một dòng, race khi sinh mã, thay đổi quyền, chỉnh sửa cùng nhóm đồng thời vẫn Pending. Không tự quyết giới hạn numeric hoặc định dạng file ngoài nội dung đã chốt. AC/TC là đặc tả kiểm thử; chưa chạy ứng dụng.

## 14. Đối chiếu ZIP baseline Kiểm kho và Dashboard

Đã mở trực tiếp `docs-spec-v1.zip` và kiểm tra CRC 40 file. Đọc các tài liệu liên quan trong ZIP (đường dẫn bắt đầu từ `docs-spec/`): `04-business-rules/inventory-rules.md`, `04-business-rules/stocktake-rules.md`, `02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md`, `03-feature-specs/dashboard/FT-DASH-006-inventory-summary.md`, `03-feature-specs/common/FT-COMMON-002-column-settings.md`, `03-feature-specs/common/FT-COMMON-003-export-data.md` và `00-overview/screen-inventory.md`. Đây là đối chiếu các điều khoản liên quan, không phải final review mọi file hoặc chạy app.

| Quy tắc baseline | Áp dụng vào Product v0.4 |
|---|---|
| BR-INV: một shop một kho; min mặc định 5; tồn âm giữ dấu | Nhất quán DEC-01/13; ảnh tham chiếu min 0 không ghi đè. |
| BR-INV: SKU còn hàng >0, hết hàng <=0, sắp hết 0<stock<=min | Điều hướng Dashboard phải đúng predicate; bộ lọc Dưới định mức DEC-27 bao gồm tồn <=0. |
| BR-INV: SKU ngừng KD còn tồn được thống kê, loại khỏi danh sách cần nhập; scope bộ đếm chờ DEP-DASH-015 | Không loại khỏi tổng vật lý chỉ vì ngừng bán; scope chi tiết giữ Pending. |
| BR-IC-032/035/064: điều chỉnh tồn có chứng từ, nguyên tử; tồn đầu >0 có chứng từ | Tồn 0 trong form sao chép không làm thay đổi tồn gốc. Nếu cho nhập tồn ban đầu ở bảng biến thể, bắt buộc Inventory xử lý chứng từ và định giá; DEP-IC-007 chưa đóng. |
| BR-INV/IC-DEC-22: giá vốn do Inventory, snapshot và thiếu giá vốn không tự gán 0 | Form giá bán/bảng giá không là giá vốn; Thẻ kho giữ lịch sử định giá và lượng. |
| BR-IC-025/050: giữ lịch sử khi đổi tên/ngừng KD và truy vết định giá | DEC-20 giữ ID nội bộ; không xóa lịch sử. |
| SCR-IC-002, IC-DEC-06 | Form Product chung; từ kiểm kho lưu thành công thì tự thêm SKU, Thực tế trống. Nếu tạo nhiều biến thể từ dấu cộng, quy tắc chọn SKU nào hoặc tất cả chưa chốt. |
| BR-IC-078 / IC-DEC-17 | SKU ngừng KD còn tồn khi sao chép phiếu kiểm được giữ và có cảnh báo; không mở rộng thành cho phép mọi SKU inactive mọi tình huống. |
| FT-COMMON-002 | Cột theo tài khoản và màn hình, ít nhất một cột được xem. Quy tắc cột tương tác cố định ở Kiểm kho không tự động xác nhận toàn bộ Product. |
| FT-COMMON-003 | Excel/CSV, quyền dữ liệu, không đổi trạng thái, chống formula injection; mẫu và phạm vi Thẻ kho chờ contract, không dùng nguyên mẫu phiếu kiểm kho. |

**Kết luận đối chiếu v0.4 (kế thừa):** chưa phát hiện mâu thuẫn mới buộc thay đổi các quyết định Inventory. Điểm xung đột tooltip giá bán đã ghi rõ. Các phụ thuộc nguồn tồn đầu, định giá khi tồn âm, đơn vị quy đổi, RBAC, Forecast, Đơn hàng, Pricing và các thao tác chưa quyết định vẫn mở. Không cập nhật ZIP baseline, chưa đồng bộ vào `docs-spec`, chưa triển khai code. 

## 15. Changelog và điều kiện chuyển giai đoạn

| Version | Trạng thái | Thay đổi |
|---|---|---|
| 0.1 | Superseded | 16 ảnh đầu; phân tích nền |
| 0.2 | Superseded | 10 quyết định, 11 ảnh bổ sung |
| 0.3 | Superseded | 18 quyết định tiếp theo, tổng 28 |
| 0.4 | Superseded | 20 ảnh mới, đối chiếu ZIP, 13 AC/TC bổ sung, giữ pending theo yêu cầu người dùng |
| 0.5 | Draft hiện hành | 29 quyết định mới; 52–53 hoãn; cập nhật quy tắc và kiểm thử, không có ảnh mới |
| 1.0 | Functional Baseline giới hạn | Chốt DEC-60–66; kiểm tra tài liệu và ranh giới phát hành, không production-ready |

Không cần thử chức năng phá hủy hoặc gửi lại ảnh đã có. Có thể chốt các nhóm nghiệp vụ độc lập khi người dùng sẵn sàng; những mục không có thông tin được giữ Pending, không tự phê duyệt. Bản v0.5 là tài liệu làm việc, không phải cam kết production-ready.


## 16. Quy tắc chức năng đã xác nhận vòng 3 — kế thừa v0.5

**Trạng thái:** 57/59 câu được xác nhận (28 + 29). 52–53 chỉ lưu đề xuất lịch sử, không phải yêu cầu được phép triển khai. Các câu 29–59 ở mục 12 là Decision Log; mục này là hợp đồng hành vi bổ sung cho màn hình. Không tạo ảnh hoặc kết quả kiểm thử giả.

### 16.1 Business Rules bổ sung

| Rule ID | Quy tắc CONFIRMED | Nguồn |
|---|---|---|
| PRD-BR-18 | Mã hàng duy nhất toàn cửa hàng, nhập tay hoặc sinh tự động; tên hàng có thể trùng. ID nội bộ bất biến khi đổi mã. | DEC-20,29,31 |
| PRD-BR-19 | Barcode không bắt buộc; barcode có giá trị không trùng giữa các mã hàng khác nhau. | DEC-30 |
| PRD-BR-20 | Nhóm hàng có cha/con; hàng hóa tối đa một thương hiệu, có thể nhiều NCC; SKU có thể nhiều vị trí trong một kho. Không suy ra tồn được tách theo vị trí. | DEC-32–35 |
| PRD-BR-21 | Tối đa 5 ảnh cho hàng hóa, không quá 2 MB mỗi ảnh; giá bán cho phép 0, cấm âm; định mức không âm, min <= max. | DEC-36,37,39 |
| PRD-BR-22 | Tồn ban đầu mặc định 0; tạo/sao chép qua form không cho nhập tồn khác 0 (DEC-64). Nếu mở luồng nhập đầu >0 trong tương lai phải có chứng từ và định giá. Không sao chép tồn gốc. | DEC-38,54; BR-IC-064 |
| PRD-BR-23 | Sắp xếp hàng hóa mới tạo nhất trước; tìm một phần mã hàng, tên và barcode, hỗ trợ tiếng Việt không dấu; hai ô nâng cao kết hợp AND cùng SKU, cùng với các bộ lọc hiện hành. | DEC-40–42,28 |
| PRD-BR-24 | Chọn nhiều nhóm hàng, bao gồm hàng thuộc nhóm con; còn hàng stock >0, hết hàng stock <=0. Dashboard tồn thấp vẫn 0<stock<=min. | DEC-43–45,27 |
| PRD-BR-25 | Hàng tổng trên toàn bộ SKU phù hợp bộ lọc, không cộng lại cha và con; chỉ tổng hợp số lượng tương thích đơn vị. Giá Product cha khác giá giữa SKU thì hiển thị khoảng min–max; tập SKU dùng tính khoảng giá khi lọc và thiếu giá vẫn Pending. | DEC-46,47,09 |
| PRD-BR-26 | Giữ lựa chọn qua các trang, xóa lựa chọn khi thay đổi bộ lọc; mặc định Hàng đang kinh doanh. Âm lịch loại khỏi v1; không triển khai nhãn/chức năng tích điểm trong màn này. | DEC-48–51 |
| PRD-BR-27 | Sao chép cấu hình, tạo mã mới, không sao chép tồn, barcode, lịch sử. DEC-63 chốt Product mới độc lập, copy nhóm tạo các SKU tương ứng; chi tiết prefill/đơn vị/bảng giá còn Pending. | DEC-54 |
| PRD-BR-28 | Apply nhóm chỉ cho tên cơ sở, nhóm hàng, thương hiệu, mô tả, ghi chú dùng chung; không ghi đè mã, barcode, tồn, giá riêng hoặc các trường ngoài whitelist. Checkbox tắt không yêu cầu lan truyền. | DEC-19,55 |
| PRD-BR-29 | Rời form có thay đổi chưa lưu phải có xác nhận; Lưu thành công đóng form, cập nhật danh sách. Lỗi lưu không được báo thành công. | DEC-56,57 |
| PRD-BR-30 | Lưu & Tạo thêm hàng: lưu hàng hiện tại rồi mở form tạo mới. Lưu & Thêm hàng hóa cùng loại: lưu SKU hiện tại rồi mở form SKU kế tiếp cùng Product. Chỉ chuyển form sau khi lưu thành công; dữ liệu form kế tiếp và các lựa chọn menu khác còn Pending. | DEC-58,59 |

### 16.2 Validation và luồng thao tác

| Input / thao tác | Điều kiện | Phản hồi và giới hạn |
|---|---|---|
| Mã hàng | Không trùng trong shop; bỏ trống nếu chọn tự động | Từ chối lưu trùng; sinh mã chính xác, độ dài, chuẩn hóa và race Pending. |
| Mã vạch | Có thể trống, không trùng nếu có | Từ chối trùng giữa mã hàng; quy tắc barcode theo đơn vị quy đổi chưa chốt. |
| Tên | Có thể trùng | Không dùng tên làm khóa định danh. Tên/nhóm có chỉ báo bắt buộc theo ảnh; chi tiết validation đang chờ. |
| Giá bán | >= 0 | 0 hợp lệ, âm không hợp lệ; precision và giới hạn Pending. |
| Định mức | 0 <= min <= max | Mặc định 5 và 999.999.999; không dùng 0 của KiotViet làm mặc định thiết kế. |
| Ảnh | Tối đa 5 ảnh, mỗi ảnh <= 2 MB | Không chấp nhận ảnh thứ 6 hoặc ảnh vượt kích thước. MIME, ảnh chính, kích thước byte chính xác và xử lý ảnh lưu lỗi chưa chốt. |
| Tồn đầu | Mặc định 0 | Không coi ô xám hoặc ô nhập bảng biến thể là bằng chứng có quyền sửa; nếu cho nhập >0, ghi chứng từ nguyên tử theo Inventory. |
| Bỏ qua/X/rời form | Có thay đổi chưa lưu | Hiện xác nhận rời form; chi tiết nút/popup Pending. |
| Lưu/Lưu tiếp | Đã lưu thành công | Thực hiện đúng hành vi DEC-57–59. Không giả định rollback nghiệp vụ nhiều SKU đã chốt. |
| Xóa | DEC-52/53 hoãn | Không bật thao tác xóa trong baseline hiện tại; chỉ mở lại sau quyết định. |

**Luồng sao chép:** chọn Sao chép hàng đơn hoặc nhóm → mở modal tạo với cấu hình kế thừa → mã mới, barcode trống, tồn mặc định 0, không sao chép lịch sử → sửa dữ liệu → kiểm tra điều kiện lưu → Lưu/Lưu & Tạo thêm hàng. DEC-63 chốt tạo Product độc lập và sao chép nhóm tạo các SKU tương ứng; chi tiết kế thừa ảnh/đơn vị/bảng giá và lưu nguyên tử nhiều dòng vẫn Pending.

**Luồng chỉnh sửa hàng cùng loại:** mở SKU → sửa thông tin → checkbox mặc định tắt. Nếu bật, chỉ xét whitelist DEC-55; dữ liệu riêng được bảo vệ. Ví dụ SKU A giá 250.000, SKU B giá 300.000: sửa tên cơ sở và giá A thành 270.000, bật checkbox thì giá B vẫn 300.000. Không áp dụng các trường VAT, vị trí, trọng lượng, đơn vị, ảnh, định mức chỉ vì có trong tooltip tham chiếu. Cơ chế xác nhận, phạm vi đích và rollback chờ quyết định.

### 16.3 Acceptance Criteria và Test Cases bổ sung

Giữ ID 01–28 của v0.4. 29–43 bổ sung tiêu chí cho phần đã xác nhận. Các AC cũ có nhánh còn Pending chỉ được nghiệm thu ở phạm vi đã chốt; các mục dưới ưu tiên khi cụ thể hóa. Không có kiểm thử ứng dụng nào được chạy.

| AC ID | Given / When / Then | TC ID / dữ liệu kiểm thử |
|---|---|---|
| PRD-AC-29 | Có SKU mã A; tạo hoặc sửa SKU khác thành A thì từ chối; tên trùng vẫn được phép. | PRD-TC-29: nhập mã trùng/mới, tự động sinh mã; kiểm ID khi đổi mã. |
| PRD-AC-30 | Barcode trống hợp lệ; barcode đã gắn mã khác không được dùng lại. | PRD-TC-30: hai barcode trống, hai mã có barcode giống, barcode khác. |
| PRD-AC-31 | Dữ liệu hỗ trợ nhóm cha/con, tối đa một thương hiệu, nhiều NCC và nhiều vị trí cùng kho. | PRD-TC-31: cây hai cấp, hai NCC, hai vị trí; không tạo tồn vật lý trùng. |
| PRD-AC-32 | Form từ chối ảnh thứ 6, ảnh quá 2 MB, giá âm, định mức âm hoặc min >max. | PRD-TC-32: 5/6 ảnh, dưới/trên giới hạn; giá 0/-1; min=5 max=4, min=max. |
| PRD-AC-33 | Tồn đầu mặc định 0; form hiện tại không cho nhập tồn dương; luồng tương lai phải có chứng từ. | PRD-TC-33: tạo mặc định 0; kiểm tra không thể nhập dương ở form hiện tại; nhánh tương lai chưa chạy. |
| PRD-AC-34 | Mở danh sách mặc định hàng mới trước; tìm một phần mã/tên/barcode, tên có/không dấu. | PRD-TC-34: mã SP042851, tìm 4285, tên có dấu/không dấu, barcode mẫu; kiểm thứ tự ngày tạo. |
| PRD-AC-35 | Hai ô tìm nâng cao đồng thời chỉ trả SKU thỏa cả hai; không ghép giữa hai con. | PRD-TC-35: một SKU khớp cả hai, hai SKU mỗi con khớp một ô. |
| PRD-AC-36 | Chọn nhiều nhóm gồm các nhóm con; còn/hết phân loại theo đúng dấu tồn. | PRD-TC-36: nhóm cha A và B, nhóm con A1; tồn -1, 0, 1. |
| PRD-AC-37 | Hàng tổng tính mọi SKU khớp trên tất cả các trang, không cộng Product cha lần hai. Giá cha biểu thị min–max khi giá khác. | PRD-TC-37: hai SKU cùng đơn vị tồn 0 và -1, nhiều trang; giá 250.000 và 300.000; tập giá khi lọc còn Pending. |
| PRD-AC-38 | Chọn nhiều, sang trang khác vẫn giữ; thay đổi bộ lọc xóa lựa chọn. | PRD-TC-38: chọn 1 SKU trang 1 và 1 SKU trang 2, đổi trạng thái lọc; không chạy bulk mutation. |
| PRD-AC-39 | Mặc định hàng đang kinh doanh, không có preset âm lịch và nhãn/chức năng tích điểm trong màn. | PRD-TC-39: mở mặc định, thử Tất cả/ngừng KD bằng dữ liệu giả, xem các preset. |
| PRD-AC-40 | Sao chép cấu hình không mang mã cũ, barcode, tồn hoặc lịch sử giao dịch gốc. | PRD-TC-40: bản gốc có tồn 7, barcode và thẻ kho; kiểm form và bản mới khi các contract lưu đã chốt. |
| PRD-AC-41 | Apply nhóm chỉ thay đổi các trường whitelist đã xác nhận và bảo vệ dữ liệu riêng. | PRD-TC-41: hai SKU giá khác nhau; sửa tên và giá của A, bật/tắt checkbox; B giữ giá. Chưa chạy phần lan truyền production. |
| PRD-AC-42 | Rời form thay đổi chưa lưu yêu cầu xác nhận; Lưu thành công đóng và cập nhật danh sách. | PRD-TC-42: sửa trường rồi Bỏ qua/X, thử hủy xác nhận, thử lưu lỗi và lưu thành công. |
| PRD-AC-43 | Lưu tiếp thành công mở đúng form tạo hàng mới hoặc SKU cùng Product; lỗi lưu không chuyển form. | PRD-TC-43: hai nút lưu tiếp, lỗi trùng mã, lưu thành công; kiểm Product ID cho cùng loại. |

### 16.4 Nhật ký câu hỏi vòng 4 (lịch sử v0.5; quyết định chính thức ở mục 17)

Không yêu cầu thêm ảnh thiếu hoặc thử thao tác phá hủy trên shop. Các câu hỏi dưới đây là nguyên văn đề xuất lịch sử; người dùng đã xác nhận cả 7 trong vòng 4, phạm vi có hiệu lực ở mục 17.

| Câu | Đề xuất cần xác nhận | Liên kết |
|---|---|---|
| 60 | Mỗi biến thể vật lý là một SKU; các đơn vị chai/lốc/thùng chỉ là đơn vị quy đổi của cùng SKU, không có tồn riêng. Mỗi đơn vị có ID và giá riêng; mã/barcode đơn vị cần quy tắc nhận diện riêng. | PRD-DEP-02/14 |
| 61 | Hệ số quy đổi >0, quy trực tiếp về đơn vị cơ bản; ví dụ 1 lốc=4 chai, 2 lốc trừ 8 chai. Giá gợi ý = giá cơ bản × hệ số, cho phép sửa; không đổi hệ số đã phát sinh giao dịch nếu chưa có cơ chế bảo toàn lịch sử. | PRD-DEP-02/14 |
| 62 | Nhiều loại thuộc tính sinh tích Descartes (2 màu × 3 dung tích = 6 SKU); cho loại tổ hợp chưa lưu, mỗi tổ hợp duy nhất; không tự xóa SKU đã lưu khi bỏ thuộc tính. | PRD-DEP-02/14 |
| 63 | Sao chép hàng đơn/nhóm tạo Product mới độc lập; sao chép cả nhóm tạo các SKU tương ứng, không liên kết nhóm cũ. Thêm hàng hóa cùng loại mới thuộc Product gốc. | PRD-DEP-13 |
| 64 | Form tạo/sao chép mặc định tồn 0, chỉ nhập tồn qua phiếu nhập/kiểm kho; nếu cần nhập tồn đầu trực tiếp thì thiết kế luồng chứng từ riêng sau. | PRD-DEP-01/14; DEP-IC-007 |
| 65 | Dự kiến hết hàng theo lượng bán ròng 30 ngày lịch hoàn tất gần nhất, quy về đơn vị cơ bản, không lấy doanh thu. Tồn <=0: 0 ngày; tồn dương và tốc độ >0: làm tròn lên tồn/tốc độ; không đủ dữ liệu hoặc tốc độ <=0: chưa xác định. Ngày dự báo = ngày hiện tại + số ngày; ngày và timezone theo shop. Nguồn hoàn tất/hoàn trả cần hợp đồng Sales. | PRD-DEP-03 |
| 66 | Không bật các thao tác Xóa, Ngừng/kích hoạt thực tế, In tem mã, bulk actions chưa chốt; tiếp tục để Pending và không cản chốt phạm vi chức năng độc lập nếu các luồng cốt lõi đủ điều kiện. | PRD-DEP-10/11/12/17/18 |

Ngoài các câu trên, vẫn cần xác định giới hạn số biến thể, đơn vị lẻ/độ chính xác, barcode theo đơn vị, nhánh tạo nhiều SKU từ Kiểm kho, mã tự động, nguồn Khách đặt, pricing, RBAC, mẫu export và quy tắc lưu nguyên tử. Không tự giải quyết bằng một ảnh tĩnh. Nếu không đủ dữ liệu, giữ Pending và xác định ranh giới phát hành rõ ràng.

**Lịch sử v0.5:** 47 ảnh, 57 quyết định xác nhận, 2 câu hoãn, 30 BR, 43 AC/TC. Xem mục 17–18 để biết baseline hiện tại.


## 17. Quyết định vòng 4 và hợp đồng chức năng v1.0

Người dùng xác nhận cả 7 câu 60–66. Các quy tắc sau được áp dụng cho phiên bản mới; ảnh tham chiếu không có quyền thay đổi các quyết định này. Hai câu 52–53 vẫn Pending.

| Decision ID | Nội dung | Trạng thái |
|---|---|---|
| PRD-DEC-60 | Mỗi biến thể vật lý một SKU; các đơn vị quy đổi chia sẻ tồn vật lý; giá theo đơn vị có thể khác nhau. | CONFIRMED |
| PRD-DEC-61 | Hệ số dương, trực tiếp về đơn vị cơ bản; giá gợi ý theo hệ số có thể sửa; không tùy ý đổi hệ số đã giao dịch nếu chưa bảo toàn lịch sử. | CONFIRMED |
| PRD-DEC-62 | Sinh tổ hợp thuộc tính theo tích Descartes; có thể loại tổ hợp chưa lưu; không tự xóa SKU đã lưu khi bỏ thuộc tính. | CONFIRMED |
| PRD-DEC-63 | Sao chép hàng đơn tạo Product mới độc lập; sao chép nhóm tạo Product mới và các SKU tương ứng; thêm cùng loại tạo SKU trong Product hiện tại. | CONFIRMED |
| PRD-DEC-64 | Tồn đầu khi tạo/sao chép = 0; tăng tồn qua Nhập hàng hoặc Kiểm kho; mở nhập tồn đầu trực tiếp chỉ sau thiết kế chứng từ. | CONFIRMED |
| PRD-DEC-65 | Dự kiến hết hàng theo bán ròng 30 ngày lịch hoàn tất gần nhất; tồn dương chia tốc độ dương làm tròn lên; tồn không dương 0 ngày; thiếu dữ liệu/chưa có tốc độ dương thì chưa xác định. | CONFIRMED công thức; nguồn dữ liệu Pending |
| PRD-DEC-66 | Hoãn Xóa, chuyển trạng thái Ngừng/Kích hoạt lại, In tem mã, thao tác hàng loạt và các tính năng chưa đủ thông tin; không bật trước khi hoàn thiện. | CONFIRMED phạm vi giới hạn |

### 17.1 Product – SKU – Attribute – Unit

| Thành phần logic | Quy tắc dữ liệu | Ghi chú |
|---|---|---|
| Product | Nhóm hiển thị và định danh các SKU vật lý; một hàng đơn cũng có một Product và một SKU | Không quản lý thêm tồn riêng tại cha |
| SKU vật lý | ID nội bộ bền vững, tổ hợp thuộc tính duy nhất trong Product, mã unique toàn shop, barcode optional unique giữa mã hàng | Giá, tồn, lịch sử, định mức theo SKU |
| Attribute / Value | Một kiểu thuộc tính và các giá trị được chọn | Tên, chuẩn hóa, thứ tự và giới hạn cần contract |
| Base unit | Đơn vị lưu số lượng vật lý của một SKU, hệ số 1 | Định mức/tồn/biến động quy về đơn vị cơ bản |
| Conversion unit | Đơn vị bán/nhập cùng SKU, hệ số f > 0 quy trực tiếp về base | Không tạo tồn mới; ID/mã/barcode và số lẻ chờ thiết kế |
| Inventory | Nguồn duy nhất cho tồn và giá vốn | Không dùng giá bán làm giá vốn |

Sơ đồ logic (không phải schema DB): `Product → SKU → {Attribute values, Base unit, Conversion units, Inventory balance, Stock ledger}`. Một SKU có một lượng tồn vật lý; các đơn vị quy đổi chỉ là cách biểu diễn/ghi giao dịch. Ví dụ 120 chai = 30 lốc (4 chai/lốc) = 6 thùng (20 chai/thùng). Không cộng 120 + 30 + 6. Bán 2 lốc trừ 8 chai, còn 112 chai. Giá chai 250.000, giá lốc gợi ý 1.000.000; người dùng có thể chọn giá bán khác không âm. Giá trị tồn được tính bởi Inventory theo đơn vị cơ bản, không theo các dòng giá bán quy đổi. Chai, lốc và thùng của cùng SKU không được đếm nhiều lần trong KPI Dashboard hoặc tổng tồn.

`quantity_base = quantity_transaction × factor`; hệ số base = 1. Chứng từ và thẻ kho phải bảo toàn nghĩa số lượng lịch sử khi quy đổi; không cho đổi tùy ý hệ số đã giao dịch khi chưa có cơ chế bảo toàn lịch sử. Nếu đơn vị chưa có contract độ chính xác/làm tròn, không âm thầm làm tròn số lượng. Phạm vi đơn vị chọn trong Kiểm kho và Nhập hàng cần được chốt trước khi bật quy đổi xuyên module.

### 17.2 Sinh và quản lý biến thể

Khi tạo mới Product, mỗi tổ hợp thuộc tính khác nhau tạo một SKU ứng viên; ví dụ hai màu Hồng/Xanh × ba dung tích 30/50/100 ml tạo sáu dòng. Có thể bỏ một tổ hợp không bán trước khi lưu; các SKU còn lại phải có mã mới duy nhất, barcode không trùng nếu nhập, giá bán không âm và tồn đầu 0. Khi không có thuộc tính biến thể, mô hình hàng đơn vẫn dùng một SKU. Không gộp màu/dung tích khác nhau thành một lượng tồn vật lý. Kiểm tra trùng tổ hợp trong Product trước khi lưu. Không tự xóa SKU đã lưu khi thay đổi hoặc bỏ thuộc tính; chức năng Xóa vẫn hoãn. Giới hạn số tổ hợp, trình tự sinh mã, bảo toàn dữ liệu dòng khi tái sinh và nguyên tử khi lưu nhiều SKU cần hoàn thiện (không tự coi đã chốt).

### 17.3 Sao chép, thêm cùng loại, lưu

| Thao tác | Đích khi lưu thành công | Dữ liệu bị loại |
|---|---|---|
| Sao chép hàng đơn | Product độc lập, SKU mới | Mã gốc, barcode, tồn, chứng từ và lịch sử |
| Sao chép nhóm | Product độc lập có các SKU tương ứng | Mã/barcode/tồn/lịch sử của từng SKU gốc |
| Thêm hàng hóa cùng loại | SKU mới thuộc Product hiện tại | Mã gốc, barcode, tồn; không lặp tổ hợp đã có |

Các quy tắc prefill đã chốt ở BR-27/DEC-54, trường cụ thể chưa xác định không tự mở rộng. Dữ liệu ảnh/đơn vị/bảng giá/định mức khi sao chép còn chờ hợp đồng. Khi Lưu & Tạo thêm hàng / Lưu & Thêm hàng cùng loại, chỉ mở form tiếp theo khi lưu thành công (DEC-58/59). Sao chép không phải nghiệp vụ nhập kho hay doanh thu. Cần chốt lưu nguyên tử nhiều SKU trước production; không để bản sao nửa chừng hoặc tự xử lý lỗi bằng việc xóa dữ liệu gốc.

### 17.4 Tồn ban đầu và liên module

Trong cả form tạo hàng, sao chép và bảng Hàng cùng loại, tồn đầu = 0. Không cung cấp thao tác chỉnh tồn trực tiếp trong những form này. Tăng tồn qua Nhập hàng hoặc Kiểm kho; phiếu tạm không thay đổi tồn, chỉ cân bằng thành công mới ghi nhận điều chỉnh. Quy tắc BR-IC-064 (chứng từ khi tạo tồn đầu > 0) vẫn được giữ cho khả năng mở rộng sau này; không phải quyền nhập tồn dương qua form hiện tại. Không tạo chứng từ điều chỉnh tồn 0 chỉ vì sao chép hoặc tạo SKU. Khi tạo hàng từ SCR-IC-002, thêm SKU vừa tạo vào phiếu với Thực tế trống, không lấy 0 của tồn đầu làm số kiểm đếm. Trường hợp tạo nhiều SKU từ dấu cộng chưa chốt chọn SKU nào, do đó không bật nhánh này khi chưa có hợp đồng. Các biến động tồn kho và giá vốn do Inventory xử lý; không tạo doanh thu khi điều chỉnh.

### 17.5 Dự kiến hết hàng

Gọi Q là tồn hệ thống hiện tại theo đơn vị cơ bản; S30 là tổng lượng bán ròng trong 30 ngày lịch đã kết thúc gần nhất (không gồm ngày đang diễn ra), quy về cùng đơn vị. Tốc độ V = S30/30. Kết quả D theo thứ tự:

| Điều kiện | Dự báo |
|---|---|
| Biết Q và Q ≤ 0 | 0 ngày, hàng đã hết/tồn âm |
| Q > 0; đủ dữ liệu và V > 0 | D = ceil(Q/V) ngày |
| Q > 0; thiếu dữ liệu hoặc V ≤ 0 | Chưa xác định, không gán 0 |
| Thiếu dữ liệu Q | Chưa xác định |

Ví dụ tồn 70, bán ròng 30 đơn vị trong kỳ: V = 1/ngày, D = 70 ngày. Tồn 7, bán ròng 10: D = 21 ngày. Tồn -1: 0 ngày. Tồn 7 và S30 = 0: Chưa xác định. Không dùng doanh thu tiền, số đơn chưa hoàn thành hay giá bán thay lượng bán ròng. Dự báo không phải cam kết ngày hết hàng; không tự sửa tồn. Ngày dự báo logic = ngày hiện tại + D; ngày lịch theo múi giờ cửa hàng. Chưa chốt đầy đủ cách nhận biết thiếu lịch sử của SKU mới, ngày ghi nhận bán/hoàn trả, hợp đồng nguồn Sales/Return, giới hạn thời gian, và cách lọc các dòng chưa xác định/hiển thị dự báo cha. Các nhánh tích hợp này không được bật bằng dữ liệu giả. Không dùng dự báo thay cho KPI tồn thấp của Dashboard.

### 17.6 Business Rules bổ sung

| ID | Quy tắc | Nguồn |
|---|---|---|
| PRD-BR-31 | Một tồn vật lý mỗi SKU; đơn vị quy đổi không có tồn độc lập và không đếm trùng ở Dashboard. | DEC-60 |
| PRD-BR-32 | Hệ số >0 quy trực tiếp về base, giá gợi ý base price × hệ số có thể sửa; bảo toàn lịch sử khi đổi hệ số. | DEC-61 |
| PRD-BR-33 | Sinh tích Descartes; loại được tổ hợp chưa lưu, không tự xóa SKU đã lưu. | DEC-62 |
| PRD-BR-34 | Copy tạo Product mới độc lập; thêm cùng loại vào Product hiện tại. | DEC-63 |
| PRD-BR-35 | Tạo/copy qua form có tồn 0, tăng qua Nhập hàng/Kiểm kho; nhập đầu trực tiếp ngoài phạm vi. | DEC-64 |
| PRD-BR-36 | Dự kiến hết hàng theo công thức và thứ tự điều kiện mục 17.5; nguồn Sales/Return phải hợp lệ. | DEC-65 |
| PRD-BR-37 | Không bật hành vi chưa chốt, kể cả chuyển trạng thái thực tế và các bulk mutation; giữ dữ liệu lịch sử. | DEC-66 |

### 17.7 Acceptance Criteria / Test Cases bổ sung

Giữ PRD-AC/TC-01–43; các tiêu chí chứa nhánh Pending chưa được nghiệm thu toàn bộ. TC ở đây là kế hoạch, không phải kiểm thử phần mềm đã chạy. Các mã dưới đây là bổ sung của phiên bản, không thay đổi các mã cũ.

| AC ID | Tiêu chí | TC ID / Given – When – Then |
|---|---|---|
| PRD-AC-44 | Đơn vị quy đổi chia sẻ tồn, không đếm trùng. | PRD-TC-44: tồn 120 chai, lốc 4, thùng 20; xem 120/30/6 nhưng KPI lượng chỉ 120 và một SKU vật lý. |
| PRD-AC-45 | Quy đổi lượng đúng, hệ số dương, giá gợi ý sửa được. | PRD-TC-45: 250.000 × 4 = 1.000.000; sửa giá 950.000; bán 2 lốc giảm 8 chai; hệ số 0 hoặc âm bị từ chối. Kiểm thử giao dịch chờ Sales/Inventory. |
| PRD-AC-46 | Không làm sai lịch sử khi đổi hệ số đã giao dịch. | PRD-TC-46: lốc 4 chai đã xuất; thử đổi thành 6 khi chưa có cơ chế bảo toàn, từ chối thay đổi; lịch sử còn 4. |
| PRD-AC-47 | Sinh đúng tổ hợp, loại được tổ hợp chưa lưu. | PRD-TC-47: 2 màu × 3 dung tích = 6; loại 1 còn 5; không có tổ hợp trùng; SKU đã lưu không tự xóa khi bỏ thuộc tính. |
| PRD-AC-48 | Đích sao chép khác Product gốc; thêm cùng loại giữ Product hiện tại. | PRD-TC-48: copy hàng đơn/nhóm 2 SKU, kiểm Product ID khác, SKU ID mới, barcode/tồn/lịch sử không sao chép; thêm cùng loại giữ Product ID. Phạm vi prefill chờ contract. |
| PRD-AC-49 | Form tạo/copy mọi biến thể có tồn đầu 0 và không sửa trực tiếp. | PRD-TC-49: nhập tồn dương trên UI/API tạo thông thường, không được tạo hàng có tồn dương; copy nguồn tồn -1 hoặc 7 đều ra tồn 0, không sửa nguồn. |
| PRD-AC-50 | Luồng kiểm kho thêm SKU với số thực tế chưa kiểm. | PRD-TC-50: tạo SKU đơn tồn 0 từ dấu cộng, tự thêm thực tế null; lưu tạm không đổi tồn; nhánh nhiều SKU chưa bật. |
| PRD-AC-51 | Dự báo tính đúng với nguồn đã đủ. | PRD-TC-51: Q=70, S30=30 →70 ngày; Q=7, S30=10→21; Q=1, S30=90→1; kiểm chỉ 30 ngày lịch kết thúc, quy đổi lượng. |
| PRD-AC-52 | Dự báo xử lý hàng hết, thiếu dữ liệu và tốc độ không dương. | PRD-TC-52: Q=-1/0→0 ngày; Q=7, S30=0/-1 hoặc thiếu lịch sử→chưa xác định; Q không biết→chưa xác định; không thay đổi tồn. |
| PRD-AC-53 | Các hành vi Pending không được bật. | PRD-TC-53: Xóa/Ngừng/Kích hoạt/In tem/Bulk mutation không khả dụng trong phạm vi phát hành; không thử trên shop thật; kiểm server không cho gọi hành vi chưa triển khai. |

## 18. Final Review và ranh giới phát hành

**Kết luận:** đủ điều kiện chốt Functional Baseline v1.0 cho phạm vi đã xác nhận. Không phải baseline sản xuất đầy đủ và không được suy ra rằng mọi chức năng ở ảnh tham chiếu đều sẵn sàng triển khai. Các điểm mở được quản lý bằng dependency, không cần thêm vòng hỏi về các quyết định đã chốt.

| Nhóm | Trạng thái | Điều kiện/giới hạn |
|---|---|---|
| Danh sách, bộ lọc, tìm kiếm, phân trang, cột, đánh dấu | Baseline logic | Nguồn dữ liệu, UI chi tiết và các hành vi phụ còn chờ; không giả lập dữ liệu production |
| Form tạo/sửa, sao chép, biến thể | Baseline logic | Chặn nhánh cần validation, hợp đồng đơn vị, atomic multi-SKU, apply group hoặc mã/barcode chưa hoàn thiện |
| Thẻ kho, Tồn kho, mở chứng từ, Export | Baseline logic | Inventory, quyền, mẫu và phạm vi export phải hoàn thiện |
| Dự kiến hết hàng | Công thức chốt | Chưa bật tính năng phụ thuộc nguồn bán ròng nếu Sales/Return chưa cung cấp dữ liệu hợp lệ |
| Xóa (52–53), chuyển trạng thái, In tem, bulk mutation, các chức năng thiếu thông tin | Deferred | Không bật; không suy ra quy tắc triển khai từ ảnh |
| Liên kết kênh bán, âm lịch, tích điểm trong màn hình | Out of scope | Loại khỏi phạm vi màn hình v1 |

### 18.1 Dependency Register hiện hành (tóm tắt có hiệu lực)

Giữ ID đã phát hành; 07–09 chưa được cấp trong v0.5 và không sử dụng lại tùy tiện. Các nhóm 01–06 và 10–18 có tổng 15 mã thực tế. Bảng này cập nhật trạng thái các mục cũ, không tạo ID mới chỉ vì đã chốt công thức.

| ID | Trạng thái v1.0 | Phần còn mở / ranh giới |
|---|---|---|
| PRD-DEP-01 | Partial | Đã đối chiếu baseline; chứng từ tồn đầu tương lai, SKU nhiều biến thể từ Kiểm kho, nguồn tồn/giá vốn, định giá tồn âm, tính nguyên tử |
| PRD-DEP-02 | Partial | Mô hình và công thức đã chốt; nhận diện đơn vị, barcode/mã, độ chính xác, giới hạn, tổng không tương thích, cách đếm mã hàng |
| PRD-DEP-03 | Partial | Thuật toán dự báo đã chốt; nguồn Sales/Return, đủ dữ liệu, phạm vi cha, preset và KPI |
| PRD-DEP-04 | Pending | RBAC, mở chứng từ, mẫu/encoding/phạm vi export |
| PRD-DEP-05 | Closed phạm vi màn hình | Bỏ âm lịch/loyalty trong màn này; không kết luận thay module khác |
| PRD-DEP-06 | Pending từng chức năng | Ảnh/hành vi UI còn thiếu; không bắt buộc người dùng thử dữ liệu thật |
| PRD-DEP-10 | Deferred | Xóa, quyết định 52–53 |
| PRD-DEP-11 | Deferred | Ngừng/kích hoạt thực tế; giữ nguyên tắc lịch sử DEC-21/22 |
| PRD-DEP-12 | Deferred | In tem mã |
| PRD-DEP-13 | Partial | Đích copy đã chốt; chi tiết kế thừa và atomic multi-SKU chưa chốt |
| PRD-DEP-14 | Partial | Quy đổi/tổ hợp/tồn đầu đã chốt; giới hạn, độ chính xác, mã đơn vị và integration |
| PRD-DEP-15 | Partial | Whitelist chốt; quyền/phạm vi đích, xem trước, xung đột/rollback |
| PRD-DEP-16 | Pending | Master data nhóm/brand/vị trí, Pricing, nguồn NCC, validation |
| PRD-DEP-17 | Partial / Deferred mutation | Chọn qua trang chốt; parent/child selection chi tiết, bulk action chưa bật |
| PRD-DEP-18 | Deferred | Icon, dropdown và các ảnh/hành vi không đủ dữ liệu |

### 18.2 Đối chiếu baseline Kiểm kho / Dashboard

Đọc trực tiếp ZIP `docs-spec_stocktake_baseline_v1.0.zip`, kiểm CRC và đối chiếu `inventory-rules.md`, `stocktake-rules.md`, `SCR-IC-002-create-stocktake.md`, `FT-DASH-006-inventory-summary.md` cùng danh mục tài liệu. Không có mã nguồn ứng dụng trong phạm vi kiểm tra.

| Quy tắc nguồn | Đối chiếu và kết quả |
|---|---|
| BR-INV: một shop một kho, min 5, tồn âm giữ dấu | Nhất quán; đơn vị quy đổi không thêm kho, không tăng số SKU vật lý |
| FT-DASH-006: còn hàng >0, sắp hết 0<stock<=min, hết <=0 | Giữ nguyên; dưới định mức Product có cả 0/âm nên điều hướng KPI phải có predicate chính xác |
| BR-IC-064 / DEP-IC-007 | Tồn đầu dương có chứng từ nếu mở rộng; form hiện tại chỉ cho 0, không làm mất quy tắc chứng từ |
| IC-DEC-06 | Tạo SKU đơn từ Kiểm kho tự thêm với thực tế null; nhánh tạo nhiều biến thể vẫn Pending |
| BR-IC: snapshot và kiểm đếm một SKU duy nhất | Quy đổi phải về base, không tạo dòng tồn riêng theo đơn vị; chọn đơn vị/độ chính xác và hợp đồng nhập kiểm kho chưa hoàn thiện |
| BR-INV: giá vốn và tồn do Inventory | Không lấy giá bán/giá gợi ý theo đơn vị làm giá vốn; giá vốn khi tồn âm vẫn Pending |
| BR-INV: SKU inactive còn tồn vẫn thống kê | Giữ tồn/lịch sử; chuyển trạng thái thực tế chưa bật; scope bộ đếm nguồn chờ DEP-DASH-015 |
| Common Export/Column Settings | Tái sử dụng, quyền dữ liệu và mẫu export riêng Thẻ kho còn Pending |
| Doanh thu bán hàng | Không dùng doanh thu để tính bán ròng số lượng; điều chỉnh/kiểm kho không phát sinh doanh thu |

### 18.3 Điều kiện trước production / Definition of Done

- Hoàn thiện từng contract còn chờ trước khi bật chức năng tương ứng, đặc biệt Product–Unit, Inventory, RBAC, Sales/Returns, Pricing và dữ liệu Khách đặt. Không mặc định tất cả quyền hoặc sử dụng giá vốn 0 khi thiếu dữ liệu.
- Hoàn thiện validation, tính nguyên tử/chống trùng, đồng thời, lưu nhiều SKU, apply nhóm; không coi các nhánh Pending trong AC/TC đã đạt.
- Thiết kế Figma chi tiết, responsive và accessibility; xác định rõ UI ẩn/vô hiệu hóa cho thao tác hoãn. Các nút đã quan sát không mặc nhiên được phép gọi backend.
- Kiểm thử chức năng, tích hợp, an toàn dữ liệu và phân quyền trên dữ liệu thử nghiệm; chưa chạy test ứng dụng. Không thử xóa/ngừng/kích hoạt trên dữ liệu thật.
- Giữ nguyên quyết định, AC/TC và ID trước đó. Tổng: 47 ảnh, 64/66 quyết định xác nhận, 2 câu Xóa hoãn, 37 BR, 53 AC/TC mỗi loại (bao gồm tiêu chí có phụ thuộc). Không coi các con số là tỷ lệ triển khai.

Các nội dung chưa được người dùng quyết định không tự bổ sung như yêu cầu chính thức. Đây là baseline chức năng giới hạn theo DEC-66. Bản sao ZIP tích hợp (nếu sử dụng) không thay đổi repository trên ổ D, không chỉnh mã nguồn ứng dụng.
