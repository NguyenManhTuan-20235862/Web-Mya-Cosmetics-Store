# SCR-PRICE-001 — Thiết lập giá v1.0.1

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Trạng thái:** Functional Baseline v1.0.1 giới hạn; chưa sẵn sàng production. **Ngày:** 02/12/2026. **Nguồn:** SCR-PRICE-001 v0.1, mô tả 14 ảnh đầu và 4 ảnh bổ sung trong cuộc trò chuyện, 55 đề xuất được người dùng chấp thuận. Các ảnh đã được cung cấp và phân tích trong hội thoại; không thực hiện lại thao tác ghi trên KiotViet; ZIP `docs-spec_product_baseline_v1.0.zip` đã được khôi phục ở lượt tích hợp; xem mục 10.

## 1. Phạm vi và mức chứng cứ

Màn hình quản lý Bảng giá chung và nhiều bảng giá bổ sung theo dòng hàng bán được (SKU × đơn vị bán theo đề xuất 02). Shop có một cửa hàng nên bỏ chọn chi nhánh. Các quy tắc **D01–D55** bên dưới là **proposal đã được người dùng xác nhận**, không được diễn đạt là hành vi KiotViet đã kiểm chứng. Những chi tiết quan sát từ ảnh được ghi riêng là **tham chiếu UI theo mô tả**, còn điểm thiếu bằng chứng hoặc quyết định vẫn là **Pending**. Không thay đổi Dashboard, Kiểm kho, Product baseline hoặc mã nguồn.

## 2. Bản đồ 18 ảnh tham chiếu

| Ảnh | Nội dung theo cuộc trò chuyện | Mức chứng cứ |
|---|---|---|
| 01 | Toàn cảnh danh sách, tìm kiếm, phân trang | Mô tả ảnh cũ |
| 02–04 | Sidebar bảng giá, nhóm hàng, nhiều chọn | Mô tả ảnh cũ |
| 05 | Bộ lọc tồn kho | Mô tả ảnh cũ |
| 06–08 | So sánh giá: năm toán tử; giá vốn, giá nhập cuối | Mô tả ảnh cũ |
| 09 | Sửa ô giá, liên kết Công thức | Mô tả ảnh cũ |
| 10 | Popup đặt giá theo công thức, preview, lựa chọn áp dụng tất cả | Mô tả ảnh cũ |
| 11 | Cấu hình cột; cột Tồn kho mặc định không chọn | Mô tả ảnh cũ |
| 12–14 | Tạo bảng giá, chế độ thu ngân, phạm vi áp dụng | Mô tả ảnh cũ |
| 15 | Nguồn popup Công thức: Giá hiện tại, Giá vốn, Giá nhập cuối, Giá chung | Người dùng mô tả ảnh mới |
| 16 | Nguồn form Tạo bảng giá: Giá vốn, Giá nhập cuối, Bảng giá chung, ƯU ĐÃI | Người dùng mô tả ảnh mới |
| 17 | Chọn hai bảng giá: mỗi bảng một cột và giá riêng; input khi SKU thuộc bảng, dấu + khi chưa thuộc | Người dùng mô tả ảnh mới |
| 18 | Dấu + cột ƯU ĐÃI mở popup thêm một hoặc tất cả 242 sản phẩm còn lại | Tham chiếu ảnh mới; phạm vi 242 trên KiotViet chưa kiểm chứng, quy tắc dự án đã chốt D41 |

Con số 3.629 và 242 chỉ là dữ liệu tại thời điểm chụp, không là hằng số sản phẩm.

## 3. Thành phần và chức năng

| ID | Chức năng | Hành vi baseline / giới hạn |
|---|---|---|
| FT-PRICE-001 | Danh sách giá | Một dòng cho SKU × đơn vị bán; Bảng giá chung là nguồn bán mặc định, không xóa. Loading, empty, error và phân trang 20 mặc định, tùy chọn 10/20/50/100. |
| FT-PRICE-002 | Tìm kiếm/lọc nhóm | Dùng quy tắc tìm kiếm Product; nhóm hàng nhiều chọn, gồm nhóm con. Hợp đồng Product đã đối chiếu ở mức nghiệp vụ; schema/API vẫn Pending. |
| FT-PRICE-003 | Lọc tồn và so sánh | Tồn theo Product; năm toán tử `<`, `<=`, `=`, `>`, `>=` với giá vốn hoặc giá nhập cuối. |
| FT-PRICE-004 | Chọn bảng giá | Chọn nhiều; mỗi bảng có cột riêng. Bỏ chọn hết: trở về Bảng giá chung (D47). |
| FT-PRICE-005 | Cấu hình cột | Lưu theo tài khoản; Tồn kho mặc định tắt theo ảnh 11. Bỏ bánh răng/dấu hỏi nếu không có chức năng. |
| FT-PRICE-006 | Sửa giá | Input ở ô của SKU đã thuộc bảng; lưu khi Enter hoặc blur nếu hợp lệ (D12). Hành vi Esc, lỗi kết nối, xung đột vẫn Pending. |
| FT-PRICE-007 | Công thức giá | Popup có bốn nguồn ở ảnh 15; tăng/giảm VND hoặc %, làm tròn đồng gần nhất; preview và áp dụng một hoặc tất cả. |
| FT-PRICE-008 | Tạo bảng giá | Tên bắt buộc/duy nhất, lịch ngày giờ, trạng thái, công thức tùy chọn; nguồn ở ảnh 16 là danh sách ví dụ tại ảnh, không hardcode tên ƯU ĐÃI. |
| FT-PRICE-009 | Membership | Dấu + cho SKU chưa thuộc bảng; popup chọn một SKU hoặc tất cả còn lại. D41–42: thêm một hoặc tất cả dòng phù hợp bộ lọc chưa có trong bảng; giá từ công thức bảng nếu có, nếu không dùng giá chung. |
| FT-PRICE-010 | Phạm vi/thu ngân | Người tạo: tất cả hoặc cụ thể; bỏ chi nhánh và nhóm khách (CUS-D02–04). Thu ngân chọn một bảng hợp lệ, mặc định Bảng giá chung. |
| FT-PRICE-011 | Quyền và audit | Tách quyền xem/sửa/tạo/bulk; ghi giá cũ/mới, người, thời gian. Mã quyền chờ RBAC. |

## 4. Quyết định nghiệp vụ D01–D40 (proposal được xác nhận)

| D | Quyết định |
|---|---|
| 01–04 | Bảng giá chung là giá mặc định, không xóa; dòng là SKU × đơn vị có mã riêng; phân trang 20 mặc định, 10/20/50/100; tìm kiếm theo Product. |
| 05–08 | Nhóm nhiều chọn gồm nhóm con; lọc tồn theo Product; năm toán tử so sánh; nguồn so sánh giá vốn/nhập cuối từ Inventory/Nhập hàng. |
| 09–11 | Nhiều bảng giá thành nhiều cột; cấu hình cột theo tài khoản; bỏ điều khiển bánh răng/dấu hỏi vô nghĩa. |
| 12–18 | Enter hoặc blur lưu giá hợp lệ; sửa giá chung đồng bộ giá bán SKU Product; nguồn công thức gồm giá hiện tại/vốn/nhập cuối/bảng khác; cộng/trừ VND/%; làm tròn một đồng; cho phép 0, cấm âm; thiếu nguồn báo lỗi, không thay bằng 0. |
| 19–22 | Có áp dụng công thức toàn bộ hàng thuộc bảng; xác nhận số đích trước bulk; kết quả là giá cố định tại lúc áp dụng; lưu lịch sử giá cũ/mới/người/thời gian. |
| 23–29 | Một bảng chung và nhiều bảng phụ; tên bắt buộc không trùng; thời gian bắt đầu/kết thúc; mặc định từ lúc tạo đến một năm sau và sửa được; trạng thái Áp dụng/Chưa áp dụng; hết hạn ngừng hiệu lực; công thức tạo bảng không bắt buộc, có thể đặt giá từng SKU. |
| 30–34 | Bỏ chi nhánh vì một shop; người tạo có tất cả/cụ thể; hiệu lực cần đồng thời thỏa thời gian, trạng thái, người tạo (điều kiện nhóm khách đã bỏ theo CUS-D02–04); khi bán thu ngân chọn một bảng hợp lệ, mặc định bảng chung. **D34 đã chốt, không Pending.** |
| 35–40 | Chế độ cho phép hàng ngoài bảng dùng giá chung; cảnh báo nếu bật; chế độ giới hạn chặn tìm/thêm SKU ngoài bảng; hóa đơn hoàn thành giữ giá lịch sử; tách quyền xem/sửa/tạo/bulk (mã chờ RBAC); đổi giá không đổi tồn, giá vốn, doanh thu lịch sử. |

## 5. Quy tắc vận hành và dữ liệu

`PriceRow` draft: `skuId`, `sellUnitId`, `code`, `name`, `commonPrice`, `membershipByPriceList`, `priceByPriceList`, `inventoryQuantity`. Đối chiếu Product baseline tại mục 10; khóa/API và chi tiết đơn vị vẫn Pending. Không dùng tên bảng giá làm khóa.

`PriceList` draft: `id`, `name`, `startsAt`, `endsAt`, `status`, `creatorScope`, `cashierMode`, `warnOutsideMembership`, `formula?`. Không có `branchScope` hoặc `customerGroupScope` trong phạm vi hiện hành. Timestamps cần múi giờ shop và kiểm tra `startsAt < endsAt` trước triển khai.

`PriceChange` draft: `priceListId`, `skuId`, `sellUnitId`, `oldPrice`, `newPrice`, `actorId`, `changedAt`, `operationId`. Sửa giá chung đồng bộ giá bán Product; hóa đơn đã hoàn thành bất biến. Với công thức, giá là snapshot, không liên kết động với nguồn. Phải chặn vòng tham chiếu lúc tạo/áp dụng công thức nếu hỗ trợ bảng giá làm nguồn.

**Membership:** SKU chưa thuộc bảng phụ hiển thị dấu +; SKU thuộc bảng hiển thị input giá riêng. Nhấn + ở ƯU ĐÃI mở hai lựa chọn: “Chỉ thêm hàng hóa này” và “Thêm tất cả”. 242 là số được thấy trong popup, chưa xác minh cách KiotViet tính tập đích. D41 chốt dự án lấy các dòng phù hợp bộ lọc chưa thuộc bảng đích, trên mọi trang; D42 dùng công thức bảng nếu có, nếu không lấy giá chung.

**Công thức:** popup sửa giá có nguồn Giá hiện tại/Giá vốn/Giá nhập cuối/Giá chung. Form tạo có nguồn Giá vốn/Giá nhập cuối/Bảng giá chung/các bảng giá hiện hữu (ƯU ĐÃI là ví dụ). D14 rộng hơn danh sách ảnh, nhưng danh sách cụ thể của từng ngữ cảnh cần tôn trọng. Thiếu nguồn của một SKU: báo lỗi và không lấy 0. D46: kiểm tra toàn bộ trước ghi, một dòng thiếu nguồn thì không cập nhật giá nào.

**Hiệu lực bán hàng:** điều kiện AND theo D33. Theo D34, thu ngân chọn đúng một bảng giá hợp lệ, mặc định bảng chung; không tự chọn bảng ưu tiên khi nhiều bảng hợp lệ. Hàng ngoài membership theo D35–37. D51: xem trước thay đổi giá và xác nhận khi giỏ có hàng; xử lý cụ thể dòng ngoài membership ở chế độ giới hạn còn chờ Bán hàng.

## 6. Luồng người dùng

1. **Xem/lọc:** tải dữ liệu và tổng; tìm kiếm, nhóm, tồn, so sánh, chọn nhiều bảng. Mỗi bảng được chọn có cột riêng; giá chỉ hiện ở membership. Đổi lọc đưa trang về trang hợp lệ. Empty phân biệt không có hàng và không có kết quả.
2. **Sửa một giá:** input giá hợp lệ → Enter hoặc blur → lưu giá và audit; sửa bảng chung đồng bộ giá Product. Nếu lỗi, giữ giá cũ, thông báo và cho thử lại. Esc/hủy đang Pending.
3. **Đặt giá theo công thức:** chọn nguồn, phép tính, VND/%, xem preview → xác nhận. Bulk phải hiển thị số lượng đích thực trước ghi; D45–46: toàn bộ kết quả lọc thuộc bảng đích trên mọi trang, kiểm tra tất cả trước ghi; lỗi thì không cập nhật giá nào. Chi tiết retry/concurrency chờ thiết kế kỹ thuật.
4. **Tạo bảng:** nhập tên/lịch/trạng thái/phạm vi/chế độ thu ngân; chọn công thức hoặc để trống; kiểm tra trùng tên, thời gian, nguồn → lưu. D43–44: lưu bảng rỗng, công thức nếu có chỉ là cấu hình khởi tạo khi thêm hàng.
5. **Thêm membership:** nhấn + tại SKU thiếu trong bảng phụ → chọn một hoặc tất cả còn lại → xác nhận số lượng và bảng đích → ghi membership và giá khởi tạo theo D41–42. Không coi 242 là số cố định.
6. **Bán hàng:** thu ngân chọn một bảng hợp lệ, mặc định chung; áp dụng giới hạn/cảnh báo hàng ngoài bảng; hóa đơn hoàn tất giữ giá cũ.

## 7. Acceptance criteria và test cases

| AC | Điều kiện chấp nhận | TC cần chạy khi triển khai |
|---|---|---|
| AC-PRICE-01 | Danh sách theo SKU × đơn vị, giá chung và phân trang D01–04 | TC-01: cùng Product nhiều đơn vị; trang 10/20/50/100; empty/error |
| AC-PRICE-02 | Nhóm, tồn, so sánh theo D05–08 | TC-02: nhóm cha/con, biên tồn, 5 toán tử, thiếu giá nguồn |
| AC-PRICE-03 | Mỗi bảng chọn có cột và membership/giá riêng | TC-03: hai bảng, SKU thuộc cả/một/không bảng; 0 bảng trở về bảng chung |
| AC-PRICE-04 | Cấu hình cột theo tài khoản; Tồn kho mặc định tắt | TC-04: bật/tắt, reload, tài khoản khác, keyboard/screen reader |
| AC-PRICE-05 | Enter/blur lưu giá hợp lệ; 0 hợp lệ, âm bị chặn | TC-05: Enter/blur, âm/0, lỗi mạng, stale update, audit; Esc chờ quyết định |
| AC-PRICE-06 | Công thức bốn nguồn popup, ± VND/% và làm tròn đồng | TC-06: từng nguồn, thiếu nguồn, giới hạn biên, preview/cancel |
| AC-PRICE-07 | Bulk xác nhận số đích, giá snapshot, audit | TC-07: có/không lọc, đổi trang, lỗi một SKU, retry; mọi trang trong tập lọc thuộc bảng đích; lỗi một dòng không ghi giá nào |
| AC-PRICE-08 | Tạo bảng theo D23–33, tên/lịch/trạng thái/phạm vi | TC-08: trùng tên, lịch sai, hết hạn, tất cả/cụ thể, không công thức |
| AC-PRICE-09 | Dấu + mở lựa chọn thêm một/tất cả còn lại | TC-09: membership có/không, lọc, số đích, lỗi; giá khởi tạo theo D42, không ghi đè membership hiện hữu |
| AC-PRICE-10 | D34–40 áp dụng khi bán và giữ hóa đơn lịch sử | TC-10: bảng hợp lệ/không hợp lệ, hàng ngoài bảng, cảnh báo, quyền, hóa đơn đã hoàn thành |

Các TC là thiết kế kiểm thử, **chưa chạy ứng dụng**. Các nhánh còn phụ thuộc hợp đồng kỹ thuật hoặc module nguồn được đánh dấu; không coi đó là nghiệm thu đã đạt.

## 8. Pending, phụ thuộc và an toàn triển khai

Pending/Deferred: quản lý bảng đã tạo (sửa cấu hình, xóa, sao chép, ngừng/kích hoạt); thao tác gỡ membership; xử lý dòng ngoài membership/không còn đủ điều kiện trong giỏ; lựa chọn nguồn bảng khác trong popup sửa giá chưa được ảnh xác minh; Esc/hủy và xử lý xung đột inline; UI giới hạn cột động; kết hợp chính xác ba ô tìm kiếm; độ chính xác/quy đổi và hiển thị tồn theo đơn vị; thời điểm đánh giá lại hiệu lực và biên thời gian; chi tiết audit/rollback, schema/API, quyền và tích hợp. D41–D53/D55 đã chốt nguyên tắc, không hỏi lại. D54 xác nhận hoãn. D12 và D34 vẫn có hiệu lực.

Phụ thuộc: hợp đồng Product về khóa bán được/đơn vị và kỹ thuật tích hợp; nguồn giá vốn và nhập cuối; nhân viên; bán hàng/giỏ; RBAC; audit; timezone. Cần xác định rollback cho bulk và migration/schema trước khi triển khai. Không có xác nhận production readiness, build, test hay kiểm thử tích hợp.

## 9. Nhật ký quyết định và thay đổi

| Ngày | Mục | Trạng thái |
|---|---|---|
| 02/12/2026 | D01–D40 | Proposal được user xác nhận toàn bộ; không xác nhận hành vi KiotViet |
| 02/12/2026 | Ảnh 15–18 (lịch sử v0.2) | Ghi nhận UI; scope tham chiếu chưa kiểm chứng. D41–42 đã xác nhận cho dự án ở v1.0. |
| 02/12/2026 | v0.2 | Cập nhật spec/AC/TC; bỏ chi nhánh; đã đối chiếu ZIP ở lượt tích hợp; xem mục 10 |

**Changelog v0.1 → v0.2:** hợp nhất 40 quyết định, bổ sung bốn ảnh, nhiều cột/membership, phân biệt nguồn công thức giữa popup và form tạo, nâng AC/TC, giữ các lỗ hổng nghiệp vụ ở Pending. Không thay đổi baseline cũ.


## 10. Đối chiếu baseline và phạm vi tích hợp

- [Product v1.0](../danh-sach-hang-hoa/SCR-PRODUCT-001.md): DEC-60/61 và BR-31/32 xác nhận mỗi SKU vật lý một tồn, đơn vị quy đổi chia sẻ tồn và có giá bán riêng. D02 là dòng bán được theo SKU × đơn vị có mã; không tạo SKU vật lý/tồn mới vì thêm đơn vị. Khóa kỹ thuật và cách nhận diện mã đơn vị còn PRD-DEP-02/14.
- [Inventory](../../../04-business-rules/inventory-rules.md): chỉ Inventory sở hữu tồn và giá vốn. D40 không sửa tồn/giá vốn/doanh thu lịch sử; thiếu giá vốn không thay bằng 0. Bộ lọc tồn theo Product, không nhầm dưới định mức với KPI tồn thấp Dashboard; chi tiết hiển thị tồn theo đơn vị quy đổi còn Pending.
- Product DEC-41/43/44/45: tìm một phần mã/tên/barcode, không dấu, nhóm gồm con, còn hàng >0, hết hàng <=0. Cách phối hợp tìm kiếm đầu trang với hai ô header vẫn cần chốt chi tiết.
- Product DEC-19/55: không lan truyền giá riêng của SKU khi áp dụng thay đổi cho hàng cùng loại; D13 chỉ đồng bộ giá chung cho đúng dòng bán được. Không thay đổi giá các SKU anh em. D50/53 xác nhận giá riêng không bị ghi đè và dùng chung nguồn dữ liệu giá.
- [FT-COMMON-002](../../../03-feature-specs/common/FT-COMMON-002-column-settings.md): dùng cấu hình cột theo tài khoản; cột giá động và giới hạn ẩn cột theo màn hình cần chi tiết, không sao chép checkbox/ngôi sao của Kiểm kho.
- Nguồn giá nhập cuối, định giá tồn âm, RBAC, lịch bán và giao dịch vẫn phụ thuộc module nguồn. Không đóng dependency cũ chỉ vì đã thêm Pricing.
- Đây là Functional Baseline v1.0 giới hạn của Thiết lập giá, chưa production-ready. Không thay đổi file đặc tả v1.0 cũ.

## 11. Quyết định vòng 2 (41–55)

| Câu | Nội dung | Quyết định xác nhận | Trạng thái |
|---|---|---|---|
| 41 | Thêm một hoặc tất cả | Tất cả là hàng phù hợp bộ lọc chưa thuộc bảng đích. | CONFIRMED |
| 42 | Giá khởi tạo | Dùng công thức bảng giá nếu có; nếu không lấy giá chung. | CONFIRMED |
| 43 | Tạo bảng có công thức | Chỉ lưu cấu hình, chưa tự thêm hàng. | CONFIRMED |
| 44 | Tạo bảng không công thức | Bảng giá ban đầu chưa có hàng. | CONFIRMED |
| 45 | Áp dụng công thức khi lọc | Tập kết quả phù hợp bộ lọc của bảng giá đích, mọi trang. | CONFIRMED |
| 46 | Lỗi hàng loạt | Kiểm tra toàn bộ trước lưu; có lỗi thì không ghi bất kỳ giá nào. | CONFIRMED |
| 47 | Bỏ chọn mọi bảng | Trở về Bảng giá chung. | CONFIRMED |
| 48 | So sánh giá khi nhiều bảng | Dùng Bảng giá chung làm giá đối chiếu. | CONFIRMED |
| 49 | Tham chiếu bảng khác | Giá cố định, không cập nhật dây chuyền. | CONFIRMED |
| 50 | Sửa giá chung | Không thay đổi giá đã lưu trong bảng phụ. | CONFIRMED |
| 51 | Đổi bảng khi giỏ có hàng | Xem thay đổi giá và yêu cầu xác nhận. | CONFIRMED |
| 52 | Giá vốn/nhập cuối đơn vị quy đổi | Quy đổi từ đơn vị cơ bản theo hệ số. | CONFIRMED |
| 53 | Form hàng hóa | Dùng chung nguồn dữ liệu giá. | CONFIRMED |
| 54 | Quản lý bảng đã tạo | Hoãn xóa/sao chép/sửa cấu hình cho đến khi đủ thông tin. | CONFIRMED — hành vi Deferred |
| 55 | Hàng ngừng kinh doanh | Giữ giá lịch sử, không bán mới. | CONFIRMED |

Người dùng xác nhận cả D41–D55 ngày 02/12/2026. D54 xác nhận quyết định hoãn, không xác nhận hành vi quản lý bảng giá đã tạo. D55 là nguyên tắc khi SKU ở trạng thái ngừng kinh doanh; không mở lại chức năng chuyển trạng thái đang Deferred của Product.

## 12. Business Rules v1.0 — giá và thành viên bảng giá

Các mã BR-PRICE-001–011 từ v0.1 được giữ theo nhóm nghiệp vụ; bổ sung BR-PRICE-012–025. Đây là quy tắc yêu cầu của dự án, không phải kết quả kiểm tra thao tác ghi tại website tham chiếu.

| ID | Quy tắc | Quyết định |
|---|---|---|
| BR-PRICE-001 | Một bảng chung không xóa; một dòng bán được là SKU × đơn vị bán có mã riêng; không gộp Product cha. | D01–02, D23 |
| BR-PRICE-002 | Tìm kiếm theo Product; phân trang 20 mặc định, 10/20/50/100. | D03–04 |
| BR-PRICE-003 | Lọc nhóm nhiều chọn gồm nhóm con. | D05 |
| BR-PRICE-004 | Lọc tồn theo Product: tất cả, dưới định mức (≤ min), vượt định mức (> max), còn (>0), hết (≤0). Không nhầm với chỉ số tồn thấp Dashboard 0<Q≤min. | D06 |
| BR-PRICE-005 | So sánh giá chung của dòng bán được với giá vốn hoặc nhập cuối bằng 5 toán tử. Thiếu nguồn không được coi là 0; kết quả hiển thị/filter null cụ thể chờ UI. | D07–08, D18, D48 |
| BR-PRICE-006 | Enter/blur lưu giá hợp lệ; công thức xem trước, Xong áp dụng, Bỏ qua không ghi. Giá 0 hợp lệ, âm bị chặn. | D12, D15–18 |
| BR-PRICE-007 | Bulk hiện bảng đích, số đích trước xác nhận. Tập đích là membership của bảng được chỉnh, giao với kết quả lọc mọi trang; lỗi validation một dòng không ghi bất kỳ giá nào. | D19–20, D45–46 |
| BR-PRICE-008 | Bảng phụ có tên bắt buộc duy nhất, ngày giờ bắt đầu/kết thúc, trạng thái áp dụng/chưa áp dụng. Mặc định một năm; hết hạn không hiệu lực. | D24–28 |
| BR-PRICE-009 | Thu ngân ngoài membership lấy giá chung nếu cho phép; cảnh báo tùy cấu hình; chế độ giới hạn chặn tìm và thêm. | D35–37 |
| BR-PRICE-010 | Bảng hợp lệ phải đồng thời thỏa thời gian, trạng thái, người tạo (không nhóm khách). Một shop không cần chọn chi nhánh. Thu ngân chọn một bảng hợp lệ, mặc định chung. | D30–34 |
| BR-PRICE-011 | Tách quyền xem/sửa/tạo/bulk; mã quyền theo RBAC; không để lộ dữ liệu giá vốn/nhập cuối khi thiếu quyền. | D39, yêu cầu bảo vệ dữ liệu |
| BR-PRICE-012 | Mỗi bảng đã chọn có một cột; không chọn bảng nào trở về bảng chung. Cấu hình cột riêng tài khoản. | D09–11, D47 |
| BR-PRICE-013 | Giá mới tính tại thời điểm áp dụng, làm tròn đến đồng gần nhất; tham chiếu không tạo cập nhật dây chuyền. | D14–18, D21, D49 |
| BR-PRICE-014 | Thêm một dòng hoặc toàn bộ kết quả lọc chưa thuộc bảng phụ; không cập nhật giá những dòng đã thuộc bảng. | D41 |
| BR-PRICE-015 | Giá khởi tạo thành viên từ công thức cấu hình của bảng nếu có, nếu không lấy giá chung; thiếu giá nguồn không gán 0. | D42, D18 |
| BR-PRICE-016 | Tạo bảng phụ rỗng; công thức không tự thêm hàng, chỉ lưu cấu hình. | D29, D43–44 |
| BR-PRICE-017 | Giá chung đồng bộ đúng dòng bán được với Product, không thay đổi giá riêng đã lưu trong bảng phụ hoặc SKU anh em. | D13, D50, D53; Product DEC-19/55 |
| BR-PRICE-018 | Khi giỏ có hàng, đổi bảng phải xem thay đổi giá và xác nhận trước áp dụng. | D51 |
| BR-PRICE-019 | Giá vốn và nhập cuối của đơn vị bán quy đổi từ đơn vị cơ bản × hệ số; không nhân bản tồn vật lý. | D52; Product DEC-60/61 |
| BR-PRICE-020 | Sửa giá không đổi tồn, giá vốn hay doanh thu giao dịch đã hoàn thành. Hóa đơn giữ snapshot giá. | D38, D40 |
| BR-PRICE-021 | Lưu audit giá cũ, giá mới, người và thời gian. | D22 |
| BR-PRICE-022 | Xóa, sao chép và chỉnh cấu hình bảng đã tạo chưa bật; hành vi chuyển trạng thái bảng cũng chưa chốt. | D54 |
| BR-PRICE-023 | SKU ngừng kinh doanh giữ giá lịch sử nhưng không bán mới; không bật thao tác chuyển trạng thái Product. | D55 |
| BR-PRICE-024 | So sánh nhiều bảng luôn dùng giá chung; không lấy tùy tiện giá phụ. | D48 |
| BR-PRICE-025 | Form tạo/sửa hàng hóa và màn giá sử dụng cùng nguồn dữ liệu giá, không tạo bản ghi giá chung thứ hai. | D53 |

### 12.1 Công thức và ví dụ nghiệm thu

Gọi B là giá nguồn hợp lệ trên đúng dòng bán được, a là mức điều chỉnh không âm. Cộng/trừ VND: `round(B ± a)`; cộng/trừ phần trăm: `round(B × (1 ± a/100))`. Giá kết quả âm bị từ chối. Làm tròn đến đồng gần nhất; quy tắc xử lý đúng nửa đồng và giới hạn số học cần chuẩn hóa Technical Design. Không dùng giá bán thay giá vốn hoặc lấy 0 khi thiếu giá nguồn. Giá nguồn 0 hợp lệ khác với null.

| Ví dụ | Kết quả |
|---|---|
| 185.000 + 10% | 203.500 |
| 185.000 − 15.000 VND | 170.000 |
| 100.000 − 100% | 0 (hợp lệ) |
| 100.000 − 101% | Từ chối vì âm |
| Giá vốn đơn vị cơ bản 80.000; lốc = 4 chai | Giá vốn lốc 320.000 (không phải 4 tồn kho mới) |
| Giá nhập cuối không xác định | Không tính công thức, không đổi thành 0 |
| Giá chung 250.000, giá phụ 220.000; sửa chung thành 260.000 | Giá phụ giữ 220.000 |

### 12.2 Phạm vi và tính toàn vẹn

- Thêm thành viên: lấy tập dòng bán được chưa thuộc bảng đích và thỏa bộ lọc hiện tại. Chỉ thêm dòng được bấm nếu chọn “Chỉ thêm hàng hóa này”. Con số 242 chỉ là ví dụ ảnh, không hardcode.
- Điều chỉnh giá hàng loạt: lấy giao của tập kết quả lọc toàn trang với thành viên bảng đích. Không tự thêm membership trong thao tác điều chỉnh giá; không cập nhật bảng khác.
- Kiểm tra đầy đủ quyền, dữ liệu, giá nguồn và kết quả trước khi ghi giá. Để bảo đảm D46 khi lỗi ghi giữa chừng, giao dịch nguyên tử/rollback là yêu cầu thiết kế kỹ thuật cần xác minh; không coi đã có implementation. Tập đích thay đổi giữa preview và confirm cần phát hiện và xác nhận lại; phương án concurrency/idempotency cụ thể chờ Technical Design.
- Với công thức bảng phụ, giá chỉ được tính khi thêm thành viên hoặc khi có yêu cầu chỉnh giá; không tự định giá lại thành viên hiện hữu. Khi tạo bảng có công thức tham chiếu một bảng chưa có giá của dòng cần thêm, báo thiếu nguồn (D18). Chu trình tham chiếu cấu hình cần thiết kế kiểm soát; snapshot không phải giá động.
- Tạo bảng có trạng thái Áp dụng chưa đồng nghĩa với đủ điều kiện hiệu lực; phải thỏa D33. Bảng chung là mặc định; chính sách biên thời gian, khách vãng lai và nhân viên ngừng hoạt động cần Bán hàng/RBAC.

### 12.3 Các hành vi không được bật trong baseline

Xóa/sao chép/sửa cấu hình bảng đã tạo, chuyển trạng thái bảng sau tạo, gỡ hàng khỏi bảng giá, thao tác chưa quan sát và chưa xác nhận. Không mở chức năng xóa/ngừng/kích hoạt Product đang hoãn. Popup chọn khách hàng/nhân viên cụ thể phụ thuộc master data, quyền và UX. Không tiến hành thay đổi trên dữ liệu thật để kiểm chứng.

## 13. AC/TC bổ sung cho vòng 2 và liên module

| AC | Given / When / Then | TC |
|---|---|---|
| AC-PRICE-11 | Chọn thêm tất cả khi có bộ lọc → chỉ thêm các dòng chưa thuộc bảng đích trong toàn bộ kết quả lọc. | TC-11: 3 dòng lọc ở 2 trang, 1 đã thuộc bảng, 2 dòng mới; không thêm ngoài lọc. |
| AC-PRICE-12 | Thêm một dòng → giá khởi tạo theo công thức nếu có, nếu không giá chung. | TC-12: hai bảng có/không công thức; nguồn thiếu báo lỗi, nguồn 0 hợp lệ. |
| AC-PRICE-13 | Tạo bảng với/không công thức → 0 membership ngay sau khi lưu. | TC-13: bảng có công thức chưa phát sinh giá; bảng trống không công thức. |
| AC-PRICE-14 | Áp dụng bulk trong tập lọc → mọi trang nhưng chỉ thành viên bảng đang chỉnh. | TC-14: nhiều trang, bảng khác, dòng ngoài lọc và không thuộc bảng. |
| AC-PRICE-15 | Một dòng không hợp lệ trong bulk → không có giá nào được thay đổi. | TC-15: nguồn thiếu, giá âm, lỗi giữa chừng (transaction cần kiểm chứng). |
| AC-PRICE-16 | Bỏ chọn mọi bảng → hiển thị bảng chung. | TC-16: bỏ từng tag đến hết, kiểm tra fallback. |
| AC-PRICE-17 | Chọn hai bảng và điều kiện so sánh → dùng giá chung. | TC-17: giá phụ khác chung, kiểm tra đủ 5 toán tử với hai nguồn. |
| AC-PRICE-18 | Áp dụng công thức và sau đó đổi nguồn → giá đã lưu không đổi. | TC-18: đổi giá nguồn chung/vốn/nhập cuối, đối chiếu snapshot. |
| AC-PRICE-19 | Sửa chung → giá phụ và SKU khác không đổi. | TC-19: hai biến thể, hai đơn vị, một bảng phụ; đổi đúng dòng. |
| AC-PRICE-20 | Giỏ có hàng, chọn bảng khác → hiện thay đổi, chưa ghi khi chưa xác nhận. | TC-20: bỏ qua và xác nhận; dòng không đủ điều kiện chuyển Bán hàng. |
| AC-PRICE-21 | Đơn vị lốc quy đổi 4 → giá nguồn ×4; tồn vật lý không nhân bản. | TC-21: chai/lốc/thùng, giá nguồn null và tồn âm theo Inventory. |
| AC-PRICE-22 | Sửa giá từ form Product → màn giá đọc cùng giá, và ngược lại. | TC-22: sửa đúng SKU/đơn vị, không ghi đè giá SKU anh em. |
| AC-PRICE-23 | Bảng đã tạo → không bật thao tác quản lý Deferred. | TC-23: kiểm tra UI/API không có đường ghi ngoài phạm vi. |
| AC-PRICE-24 | SKU ngừng kinh doanh → không bán mới, vẫn giữ lịch sử giá. | TC-24: fixture inactive, chứng từ cũ và giá không mất; không gọi chức năng đổi trạng thái. |
| AC-PRICE-25 | Thay giá thành công → audit và không biến động tồn/giá vốn/doanh thu lịch sử. | TC-25: đối chiếu inventory, stocktake snapshot, invoice, Dashboard trước/sau. |

TC-01–25 trong phạm vi Pricing; không đổi mã v0.2. Đây là kiểm thử đặc tả, chưa chạy ứng dụng. Các nhánh phụ thuộc module nguồn hoặc kỹ thuật phải chờ hợp đồng để nghiệm thu.

## 14. Trạng thái giao diện, lỗi và quyền

| Trạng thái | Xử lý |
|---|---|
| Loading/Empty/No results/Error | Hiển thị theo trạng thái tải và có thử lại; không coi lỗi tải là giá 0. |
| Editing/Invalid | Giữ bản nhập; giá âm, không phải số hoặc vượt giới hạn không gửi lưu. |
| Preview/Confirm | Hiện giá mới, loại thao tác, bảng và số dòng bị ảnh hưởng; Bỏ qua không ghi. |
| Saving/Failed | Tránh gửi trùng; nếu thất bại thông báo và giữ dữ liệu hợp lệ gần nhất. |
| Stale/conflict | Không âm thầm ghi đè; UX xử lý xung đột, retry và Esc còn Pending. |
| Unauthorized | Backend kiểm tra quyền; giá nguồn nhạy cảm không trả nếu không được cấp quyền. |
| Expired/ineligible | Không dùng bảng phụ khi không đủ D33; cách xử lý giỏ đã mở chờ Bán hàng. |

Tái sử dụng Global Layout, Common Column Settings và các quy tắc Product; chi tiết responsive/mobile và keyboard/focus cần thiết kế Figma. Không mô phỏng thao tác ghi thực tế trên KiotViet.

## 15. Tài liệu liên quan

- [Ảnh tham chiếu](../../../01-reference-analysis/hang-hoa/thiet-lap-gia/reference-notes.md)
- [Feature index](../../../03-feature-specs/hang-hoa/thiet-lap-gia/price-features.md)
- [Business rules](../../../04-business-rules/pricing-rules.md)
- [User flows](../../../05-user-flows/hang-hoa/thiet-lap-gia/price-flow.md)
- [AC/TC](../../../06-testing/hang-hoa/thiet-lap-gia/price-ac-tc.md)
- [Báo cáo tích hợp](../../../07-management/reviews/price-draft-integration-review.md)
- [Dependency Register](../../../07-management/dependency-register.md)

## 16. Chốt phạm vi và thay đổi phiên bản

02/12/2026: D01–D55 đã được xác nhận, D54 là quyết định hoãn. 11 nhóm feature theo namespace v0.2, 25 BR, 25 AC/TC; 18 ảnh tham chiếu. Functional Baseline v1.0 giới hạn; chưa triển khai production. Xem [Final Review module Hàng hóa](../../../07-management/reviews/goods-final-review-v1.0.md).


## Hiệu chỉnh phạm vi v1.0.1 — CUS-D02–04 (04/12/2026)

Thay thế D31 và điều kiện nhóm trong D33: bỏ tất cả trường/lọc/phạm vi theo nhóm khách hàng. Bảng giá không giới hạn theo nhóm khách; các điều kiện người tạo, thời gian, trạng thái, membership và giá đã snapshot giữ nguyên. D30/D32/D34 không đổi. Không tự xóa dữ liệu lịch sử; migration cấu hình cũ Pending. [Quy tắc khách](../../../04-business-rules/customer-rules.md).
