# Final Review — Module Hàng hóa v1.0

**Ngày:** 02/12/2026. **Kết luận:** Đủ điều kiện đóng baseline chức năng giới hạn bốn màn hình Hàng hóa, không đủ điều kiện triển khai production trọn module. Dashboard giữ baseline riêng. Không kiểm thử mã nguồn hoặc thao tác ghi dữ liệu thật.

## 1. Nguồn và phạm vi

Đã giải nén bản `docs-spec_price_draft_v0.2.zip` (53 file); đọc đặc tả Pricing, Product, danh sách/lập phiếu kiểm kho, Dashboard và các quy tắc liên quan trong ZIP. D01–D40 và D41–D55 được người dùng xác nhận trong cuộc trao đổi. Bản 18 ảnh tham chiếu là căn cứ giao diện; xác nhận phương án dự án không đồng nghĩa kiểm chứng mọi hành vi KiotViet. Không tái dựng các baseline cũ từ trí nhớ. Không sửa mã nguồn hay thư mục trên máy người dùng.

## 2. Rà soát theo màn hình

| Màn hình | Kết quả baseline | Điều kiện còn mở |
|---|---|---|
| [Dashboard](../../02-screen-specs/dashboard/SCR-DASHBOARD-001.md) | Giữ v1.0, chỉ đọc dữ liệu nguồn | Doanh thu, trả hàng, tồn âm, RBAC và báo cáo |
| [Danh sách kiểm kho](../../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md) | Giữ v1.0; công thức ròng; không hủy BALANCED | Mẫu xuất/in, quyền, định giá tồn âm |
| [Lập phiếu kiểm kho](../../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md) | Giữ v1.0; lưu tạm không đổi tồn; cân bằng có chứng từ | Đồng thời, import XLSX thực tế, đơn vị và giá vốn |
| [Danh sách hàng hóa](../../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) | Giữ v1.0; Product/SKU/Unit, tồn đầu 0, giá riêng | Xóa, chuyển trạng thái, in tem, bulk; master data, dự báo và quy đổi xuyên chứng từ |
| [Thiết lập giá](../../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) | Functional Baseline v1.0 giới hạn; D01–55, 11 feature, 25 BR, 25 AC/TC | Quản lý bảng đã tạo và các dependency tích hợp/UX/technical |

## 3. Ma trận nhất quán liên module

| Nội dung | Nguồn chuẩn | Kết quả rà soát / ranh giới |
|---|---|---|
| Một shop một kho | Inventory, Product, Kiểm kho | Pricing không có lựa chọn chi nhánh; không mở đa kho. |
| SKU vật lý và đơn vị bán | Product DEC-60/61, PRD-BR-31/32 | Pricing theo dòng SKU × đơn vị bán có mã riêng; lốc/thùng chia sẻ tồn vật lý, không đếm thêm SKU tồn. Khóa kỹ thuật chờ PRD-DEP-02/14. |
| Giá chung và giá phụ | Product DEC-19/55, Price D13/50/53 | Sửa đúng dòng bán được, không ghi đè biến thể anh em hay giá phụ; cùng nguồn dữ liệu với form hàng hóa. |
| Giá vốn và nhập cuối | Inventory BR-INV, Price D18/52 | Quy đổi từ đơn vị cơ bản × hệ số; tồn âm do Inventory xử lý; thiếu nguồn không coi là 0. Nguồn giá nhập cuối chờ Nhập hàng. |
| Tồn kho và định mức | Product DEC-27/44/45, Dashboard, Inventory | Dưới định mức ≤ min khác KPI tồn thấp 0 < Q ≤ min; còn >0, hết ≤0; giá không làm biến động tồn. |
| Chứng từ | Stocktake, Inventory | Sửa giá không tạo kiểm kho; tồn đầu form là 0; điều chỉnh tồn tương lai phải có chứng từ nguyên tử. Snapshot kiểm kho không tính lại theo giá bán. |
| Doanh thu và hóa đơn | BR-REV, Price D38/40 | Hóa đơn đã hoàn thành giữ snapshot, không tính lại doanh thu lịch sử khi sửa bảng giá. Mốc snapshot đơn đang mở chờ Bán hàng. |
| Hàng ngừng kinh doanh | Product DEC-21/22/66; Price D55 | Không bán mới, giữ giá và tồn/lịch sử; không bật thao tác ngừng/kích hoạt đang Deferred. |
| Áp dụng bảng giá | D30–37, D51 | Thu ngân chọn một bảng hợp lệ, mặc định chung; điều kiện người tạo AND thời gian/trạng thái (không nhóm khách); đổi bảng có giỏ cần xác nhận. Chờ xử lý SKU ngoài membership và hết hạn giữa giao dịch. |
| Tính toàn vẹn | D41–46, Inventory và RBAC | Tập thêm mới khác tập chỉnh giá; bulk mọi trang phù hợp lọc, lỗi không đổi giá nào; transaction/rollback và chống gửi trùng cần thiết kế/kiểm thử. |

## 4. Các điều kiện chặn production và kế hoạch chuyển tiếp

| Mức độ | Nội dung | Hành động |
|---|---|---|
| Blocker tích hợp | Định giá tồn âm, giá nhập cuối, nguồn giá vốn/giá nhập cuối theo đơn vị | Module Nhập hàng và Inventory giải quyết DEP-PRICE-002, DEP-IC-003, DEP-DASH-004. Không cho tính công thức khi thiếu nguồn. |
| Blocker bảo mật | Phân quyền đọc giá vốn/nhập cuối, sửa và bulk, tạo bảng | RBAC, kiểm tra backend; DEP-PRICE-008. |
| Blocker thao tác ghi | Atomicity, concurrency, idempotency, rollback và audit | Technical Design; DEP-PRICE-004/011. Không bật bulk cho đến khi kiểm thử giao dịch toàn bộ hoặc không gì. |
| Blocker bán hàng | Hiệu lực, nhân viên, xử lý giỏ đổi bảng, hóa đơn snapshot | Module Bán hàng, Khách hàng, Nhân viên; DEP-PRICE-007. |
| Major | Quy đổi xuyên chứng từ, mã đơn vị, độ chính xác, cách hiển thị tồn | PRD-DEP-02/14, DEP-IC-024, DEP-PRICE-001. |
| Major | Quản lý bảng đã tạo, gỡ membership, các chức năng Product đã hoãn | D54, DEP-PRICE-009 và PRD-DEP-10/11/12/17/18. Không bật nếu chưa xác nhận. |
| Major | Mẫu import/export/in, Figma responsive, biểu tượng và thao tác chưa có ảnh | Giữ các dependency tương ứng; không tạo hành vi giả định. |

## 5. Quyết định và tài liệu

D41–55 được ghi ở mục 11 của SCR-PRICE-001; D54 là quyết định hoãn chức năng, không phải hành vi đã nghiệm thu. Các ID feature v0.2 (001–011) và AC-PRICE-01–10/TC-01–10 giữ nguyên; bổ sung AC/TC 11–25. BR-PRICE-001–011 được chuẩn hóa theo phạm vi nhóm nghiệp vụ dự thảo, BR-PRICE-012–025 bổ sung. Crosswalk feature v0.1 → v0.2 giữ ở báo cáo tích hợp lịch sử. Không thay các mã của Dashboard, Kiểm kho và Product. Sửa đúng một câu ghi chú Dashboard còn nói SCR-IC-002 chưa chốt; không thay đổi quy tắc nghiệp vụ.

Nguồn chuẩn của Pricing là Screen Spec; feature/rules/flow/testing liên kết đến các mục tương ứng. [Decision Log](../decision-log.md), [Dependency Register](../dependency-register.md), [Changelog](../changelog.md) và các danh mục dùng chung đã được cập nhật. Không đánh dấu các dependency tích hợp là Closed chỉ vì xác nhận phương án.

## 6. Điều kiện chuyển sang module tiếp theo

Phạm vi chức năng đã được xác nhận đủ để chuyển sang Mua hàng — ưu tiên Nhập hàng để giải quyết nguồn giá nhập cuối, giá vốn và quy đổi chứng từ. Không cần hỏi lại 55 quyết định. Những phần chặn triển khai được giữ trong Dependency Register, không coi toàn bộ module đã sẵn sàng triển khai. Khi làm module nguồn phải đối chiếu lại những dependency liên quan. 

## 7. Kiểm tra gói tài liệu

- ZIP đầu vào: 53 file; bản mới: 54 file; 15 file cập nhật, 1 file mới, 0 file bị xóa.
- 3 file Screen Spec Kiểm kho/Product đối chiếu byte-for-byte, không thay đổi. Dashboard chỉ sửa ghi chú trạng thái SCR-IC-002 đã lỗi thời, không thay đổi nghiệp vụ.
- Kiểm tra 193 lượt liên kết Markdown tương đối đến file: 0 đích thiếu (không kiểm anchor trong trang).
- Kiểm tra nén ZIP đầu vào thành công; bản xuất được kiểm tra lại sau đóng gói.
- Không chạy ứng dụng, test case mới chỉ là thiết kế.

### File đã cập nhật

- `docs-spec/00-overview/feature-inventory.md`
- `docs-spec/00-overview/module-inventory.md`
- `docs-spec/00-overview/screen-inventory.md`
- `docs-spec/01-reference-analysis/hang-hoa/thiet-lap-gia/reference-notes.md`
- `docs-spec/02-screen-specs/dashboard/SCR-DASHBOARD-001.md`
- `docs-spec/02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md`
- `docs-spec/03-feature-specs/hang-hoa/thiet-lap-gia/price-features.md`
- `docs-spec/04-business-rules/pricing-rules.md`
- `docs-spec/05-user-flows/hang-hoa/thiet-lap-gia/price-flow.md`
- `docs-spec/06-testing/hang-hoa/thiet-lap-gia/price-ac-tc.md`
- `docs-spec/07-management/changelog.md`
- `docs-spec/07-management/decision-log.md`
- `docs-spec/07-management/dependency-register.md`
- `docs-spec/07-management/reviews/price-draft-integration-review.md`
- `docs-spec/README.md`

### File bổ sung

- `docs-spec/07-management/reviews/goods-final-review-v1.0.md`
