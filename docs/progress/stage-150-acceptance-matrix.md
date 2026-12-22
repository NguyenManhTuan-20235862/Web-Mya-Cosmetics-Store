# Chặng 150.5 — Ma trận AC/TC và trạng thái kiểm chứng

Ngày 23/12/2026. Đây là sổ truy vết, không phải biên bản nghiệm thu. Nguồn đặc tả từng dòng được liên kết. Chỉ ghi Đạt local khi có test kiểm trực tiếp; Đạt phần API/đã bật là chưa đủ cho nghiệm thu cả màn; Chưa đủ là thiếu bằng chứng riêng hoặc còn phụ thuộc. Không chuyển trạng thái Schedule, không bật production. Các quyết định ADR ưu tiên nội dung Pending cũ.

**Bằng chứng mới 150.5:** runner CI Hàng hóa riêng chạy 5/5 E2E không skip (HH34/37/38/39/40), có JSON reporter kiểm đủ 5. Các ca kiểm của 149/150 còn phải chạy lại trên stack ghép. RET dùng ma trận chi tiết 149.5. Test tên được ghi tương ứng để tìm trong tests/; không suy qua ca ngoài phạm vi.

## Danh sách Hàng hóa

[Nguồn đặc tả](../../docs-spec/02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| PRD-AC-01 / PRD-TC-01 | Chưa đủ | Đã kiểm phần hiện hành; theo ADR 0011/0018 và checklist. Forecast/giá vốn lượng 0/website/phần phát hành còn mở. |
| PRD-AC-02 / PRD-TC-02 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-03 / PRD-TC-03 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-04 / PRD-TC-04 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-05 / PRD-TC-05 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-06 / PRD-TC-06 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-07 / PRD-TC-07 | Đạt phần đã bật | Chặng 148 E2E receiving, group-shared-edit; 149.1 stocktake-draft; chưa nghiệm thu thao tác nguồn chưa bật. |
| PRD-AC-08 / PRD-TC-08 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-09 / PRD-TC-09 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-10 / PRD-TC-10 | Chưa đủ | Đã kiểm phần hiện hành; theo ADR 0011/0018 và checklist. Forecast/giá vốn lượng 0/website/phần phát hành còn mở. |
| PRD-AC-11 / PRD-TC-11 | Chưa đủ | Đã kiểm phần hiện hành; theo ADR 0011/0018 và checklist. Forecast/giá vốn lượng 0/website/phần phát hành còn mở. |
| PRD-AC-12 / PRD-TC-12 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-13 / PRD-TC-13 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-14 / PRD-TC-14 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-15 / PRD-TC-15 | Chưa đủ | Đã kiểm phần hiện hành; theo ADR 0011/0018 và checklist. Forecast/giá vốn lượng 0/website/phần phát hành còn mở. |
| PRD-AC-16 / PRD-TC-16 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-17 / PRD-TC-17 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-18 / PRD-TC-18 | Đạt phần đã bật | Chặng 148 E2E receiving, group-shared-edit; 149.1 stocktake-draft; chưa nghiệm thu thao tác nguồn chưa bật. |
| PRD-AC-19 / PRD-TC-19 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-20 / PRD-TC-20 | Đạt phần đã bật | Chặng 148 E2E receiving, group-shared-edit; 149.1 stocktake-draft; chưa nghiệm thu thao tác nguồn chưa bật. |
| PRD-AC-21 / PRD-TC-21 | Đạt phần đã bật | Chặng 148 E2E receiving, group-shared-edit; 149.1 stocktake-draft; chưa nghiệm thu thao tác nguồn chưa bật. |
| PRD-AC-22 / PRD-TC-22 | Chưa đủ | Đã kiểm phần hiện hành; theo ADR 0011/0018 và checklist. Forecast/giá vốn lượng 0/website/phần phát hành còn mở. |
| PRD-AC-23 / PRD-TC-23 | Đạt phần đã bật | Chặng 148 E2E receiving, group-shared-edit; 149.1 stocktake-draft; chưa nghiệm thu thao tác nguồn chưa bật. |
| PRD-AC-24 / PRD-TC-24 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-25 / PRD-TC-25 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-26 / PRD-TC-26 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-27 / PRD-TC-27 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-28 / PRD-TC-28 | Hoãn phần không chốt | ADR 0018 DEC-PND-007; không chạy production. |
| PRD-AC-29 / PRD-TC-29 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-30 / PRD-TC-30 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-31 / PRD-TC-31 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-32 / PRD-TC-32 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-33 / PRD-TC-33 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-34 / PRD-TC-34 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-35 / PRD-TC-35 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-36 / PRD-TC-36 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-37 / PRD-TC-37 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-38 / PRD-TC-38 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-39 / PRD-TC-39 | Chưa đủ | Đã kiểm phần hiện hành; theo ADR 0011/0018 và checklist. Forecast/giá vốn lượng 0/website/phần phát hành còn mở. |
| PRD-AC-40 / PRD-TC-40 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-41 / PRD-TC-41 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-42 / PRD-TC-42 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-43 / PRD-TC-43 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-44 / PRD-TC-44 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-45 / PRD-TC-45 | Đạt phần đã bật | Chặng 148 E2E receiving, group-shared-edit; 149.1 stocktake-draft; chưa nghiệm thu thao tác nguồn chưa bật. |
| PRD-AC-46 / PRD-TC-46 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-47 / PRD-TC-47 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-48 / PRD-TC-48 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| PRD-AC-49 / PRD-TC-49 | Đạt local | Chặng 148: product-catalog, catalog-master-data, product-list-columns, product-edit, products, product-selection, product-variants, group-shared-edit, catalog-settings-http; xem checklist Hàng hóa. |
| PRD-AC-50 / PRD-TC-50 | Đạt phần đã bật | Chặng 148 E2E receiving, group-shared-edit; 149.1 stocktake-draft; chưa nghiệm thu thao tác nguồn chưa bật. |
| PRD-AC-51 / PRD-TC-51 | Chưa đủ | Unit forecast có; HH36/BE-21 thiếu nguồn bán/trả 30 ngày, chưa bật. |
| PRD-AC-52 / PRD-TC-52 | Chưa đủ | Unit forecast có; HH36/BE-21 thiếu nguồn bán/trả 30 ngày, chưa bật. |
| PRD-AC-53 / PRD-TC-53 | Chưa đủ | Đã kiểm phần hiện hành; theo ADR 0011/0018 và checklist. Forecast/giá vốn lượng 0/website/phần phát hành còn mở. |

## Thiết lập giá

[Nguồn đặc tả](../../docs-spec/06-testing/hang-hoa/thiet-lap-gia/price-ac-tc.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| AC-PRICE-01 / TC-PRICE-01 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-02 / TC-PRICE-02 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-03 / TC-PRICE-03 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-04 / TC-PRICE-04 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-05 / TC-PRICE-05 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-06 / TC-PRICE-06 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-07 / TC-PRICE-07 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-08 / TC-PRICE-08 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-09 / TC-PRICE-09 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-10 / TC-PRICE-10 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-11 / TC-PRICE-11 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-12 / TC-PRICE-12 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-13 / TC-PRICE-13 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-14 / TC-PRICE-14 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-15 / TC-PRICE-15 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-16 / TC-PRICE-16 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-17 / TC-PRICE-17 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-18 / TC-PRICE-18 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-19 / TC-PRICE-19 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-20 / TC-PRICE-20 | Chưa đủ | Luồng bán, đổi bảng giá trong giỏ và inactive trên môi trường thật thuộc 151. |
| AC-PRICE-21 / TC-PRICE-21 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-22 / TC-PRICE-22 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-PRICE-23 / TC-PRICE-23 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |
| AC-PRICE-24 / TC-PRICE-24 | Chưa đủ | Luồng bán, đổi bảng giá trong giỏ và inactive trên môi trường thật thuộc 151. |
| AC-PRICE-25 / TC-PRICE-25 | Chờ kiểm stack | 150.1 formula, bulk, source snapshot, audit; đối chiếu PR 150.1 và rerun sau ghép đủ. |

## Nhà cung cấp

[Nguồn đặc tả](../../docs-spec/06-testing/mua-hang/nha-cung-cap/supplier-ac-tc.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| SUP-AC01 / TC01 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC02 / TC02 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC03 / TC03 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC04 / TC04 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC05 / TC05 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC06 / TC06 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC07 / TC07 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC08 / TC08 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC09 / TC09 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC10 / TC10 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC11 / TC11 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC12 / TC12 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC13 / TC13 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC14 / TC14 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC15 / TC15 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC16 / TC16 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC17 / TC17 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC18 / TC18 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC19 / TC19 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC20 / TC20 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC21 / TC21 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC22 / TC22 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC23 / TC23 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC24 / TC24 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC25 / TC25 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC26 / TC26 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC27 / TC27 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC28 / TC28 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC29 / TC29 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC30 / TC30 | Đạt phần API local | 149.2 supplier-debt.test.ts; trả nợ cash/bank, cap, audit/replay, rollback, điều chỉnh có lý do. |
| SUP-AC31 / TC31 | Chưa đủ | 149.2 supplier-debt.test.ts/149.3 UI fixture; kiểm đủ popup, bộ lọc, tổng nhiều trang trên stack. |
| SUP-AC32 / TC32 | Chưa đủ | 149.2 supplier-debt.test.ts/149.3 UI fixture; kiểm đủ popup, bộ lọc, tổng nhiều trang trên stack. |
| SUP-AC33 / TC33 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC34 / TC34 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC35 / TC35 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| SUP-AC36 / TC36 | Hoãn | Import NCC ẩn theo DEC-PND-007. |
| SUP-AC37 / TC37 | Hoãn | Import NCC ẩn theo DEC-PND-007. |
| SUP-AC38 / TC38 | Hoãn | Import NCC ẩn theo DEC-PND-007. |
| SUP-AC39 / TC39 | Chưa đủ | 149.2 supplier-debt.test.ts/149.3 UI fixture; kiểm đủ popup, bộ lọc, tổng nhiều trang trên stack. |
| SUP-AC40 / TC40 | Chưa đủ | 149.2 supplier-debt.test.ts/149.3 UI fixture; kiểm đủ popup, bộ lọc, tổng nhiều trang trên stack. |
| SUP-AC41 / TC41 | Chưa đủ | 149.2 supplier-debt.test.ts/149.3 UI fixture; kiểm đủ popup, bộ lọc, tổng nhiều trang trên stack. |
| SUP-AC42 / TC42 | Chưa đủ | Nợ âm theo DEC-PND-002 đã có luồng thu hoàn NCC 149.3; xóa/sửa số dư trực tiếp vẫn ẩn. |

## Lập phiếu nhập

[Nguồn đặc tả](../../docs-spec/06-testing/mua-hang/nhap-hang/purchase-receipt-create-ac-tc.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| AC-IMP2-01 / TC-IMP2-01 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-02 / TC-IMP2-02 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-03 / TC-IMP2-03 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-04 / TC-IMP2-04 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-05 / TC-IMP2-05 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-06 / TC-IMP2-06 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-07 / TC-IMP2-07 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-08 / TC-IMP2-08 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-09 / TC-IMP2-09 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-10 / TC-IMP2-10 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-11 / TC-IMP2-11 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-12 / TC-IMP2-12 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-13 / TC-IMP2-13 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-14 / TC-IMP2-14 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-15 / TC-IMP2-15 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-16 / TC-IMP2-16 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-17 / TC-IMP2-17 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-18 / TC-IMP2-18 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-19 / TC-IMP2-19 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-20 / TC-IMP2-20 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-21 / TC-IMP2-21 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-22 / TC-IMP2-22 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-23 / TC-IMP2-23 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-24 / TC-IMP2-24 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-25 / TC-IMP2-25 | Đạt local | 149.4 receipt-draft-workspace.test.ts, receipt-xlsx.spec.ts, receipt-workspace.spec.ts: template, preview, atomic, 0/null, duplicate, nháp. |
| AC-IMP2-26 / TC-IMP2-26 | Đạt local | 149.4 receipt-draft-workspace.test.ts, receipt-xlsx.spec.ts, receipt-workspace.spec.ts: template, preview, atomic, 0/null, duplicate, nháp. |
| AC-IMP2-27 / TC-IMP2-27 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP2-28 / TC-IMP2-28 | Đạt phần API local | receipt-workspace-post.test.ts, receipt-draft-workspace.test.ts, inventory-post.test.ts; 149.3 bank/refund và 149.5 đối chiếu. |
| AC-IMP2-29 / TC-IMP2-29 | Hoãn phần Pending | DEC-PND-007 không bật thuế/cost phụ/Thiết lập giá trong phiếu nhập. |

## Danh sách phiếu nhập

[Nguồn đặc tả](../../docs-spec/06-testing/mua-hang/nhap-hang/purchase-receipt-list-ac-tc.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| AC-IMP-01 / TC-IMP-01 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-02 / TC-IMP-02 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-03 / TC-IMP-03 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-04 / TC-IMP-04 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-05 / TC-IMP-05 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-06 / TC-IMP-06 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-07 / TC-IMP-07 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-08 / TC-IMP-08 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-09 / TC-IMP-09 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-10 / TC-IMP-10 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-11 / TC-IMP-11 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-12 / TC-IMP-12 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-13 / TC-IMP-13 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-14 / TC-IMP-14 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-15 / TC-IMP-15 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-16 / TC-IMP-16 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-17 / TC-IMP-17 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-18 / TC-IMP-18 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-19 / TC-IMP-19 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-20 / TC-IMP-20 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-21 / TC-IMP-21 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IMP-22 / TC-IMP-22 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-23 / TC-IMP-23 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-24 / TC-IMP-24 | Đạt phần API local | receipt-directory(-export), receipt-draft-workspace, receipt-workspace-post, purchase-return-directory, 149.5. |
| AC-IMP-25 / TC-IMP-25 | Hoãn phần Pending | DEC-PND-007; in thật chờ 151.6. |
| AC-IMP-26 / TC-IMP-26 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |

## Trả hàng nhập

[Nguồn đặc tả](../../docs-spec/06-testing/mua-hang/tra-hang-nhap/purchase-return-ac-tc.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| RET-AC01 / RET-TC01 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC02 / RET-TC02 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC03 / RET-TC03 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC04 / RET-TC04 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC05 / RET-TC05 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC06 / RET-TC06 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC07 / RET-TC07 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC08 / RET-TC08 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC09 / RET-TC09 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC10 / RET-TC10 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC11 / RET-TC11 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC12 / RET-TC12 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC13 / RET-TC13 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC14 / RET-TC14 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC15 / RET-TC15 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC16 / RET-TC16 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC17 / RET-TC17 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC18 / RET-TC18 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC19 / RET-TC19 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC20 / RET-TC20 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC21 / RET-TC21 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC22 / RET-TC22 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC23 / RET-TC23 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC24 / RET-TC24 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC25 / RET-TC25 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC26 / RET-TC26 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC27 / RET-TC27 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC28 / RET-TC28 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC29 / RET-TC29 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC30 / RET-TC30 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC31 / RET-TC31 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |
| RET-AC32 / RET-TC32 | Theo ma trận 149.5 | stage-149-ret-ac-matrix.md ghi từng RET-AC/TC và ca đã/chưa đủ; chờ kiểm tích hợp. |

## Lập phiếu kiểm: AC

[Nguồn đặc tả](../../docs-spec/06-testing/hang-hoa/kiem-kho/create-acceptance-criteria.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| AC-ICC-001 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-ICC-002 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-ICC-003 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-004 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-005 | Đạt phần đã bật | 149.1 API/SQL/fixture đạt phạm vi đã xác minh; thiếu một số thao tác UI cụ thể. |
| AC-ICC-006 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-007 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-008 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-009 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-010 | Đạt phần đã bật | 149.1 API/SQL/fixture đạt phạm vi đã xác minh; thiếu một số thao tác UI cụ thể. |
| AC-ICC-011 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-ICC-012 | Đạt phần đã bật | 149.1 API/SQL/fixture đạt phạm vi đã xác minh; thiếu một số thao tác UI cụ thể. |
| AC-ICC-013 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-ICC-014 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-015 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-016 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-017 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-018 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-019 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-020 | Đạt phần đã bật | 149.1 API/SQL/fixture đạt phạm vi đã xác minh; thiếu một số thao tác UI cụ thể. |
| AC-ICC-021 | Đạt local | 149.1 stocktake-drafts, draft-edit, finalization, files; stocktake-draft/workspace/finalize E2E, stocktake-xlsx UI. |
| AC-ICC-022 | Đạt phần đã bật | 149.1 API/SQL/fixture đạt phạm vi đã xác minh; thiếu một số thao tác UI cụ thể. |
| AC-ICC-023 | Đạt phần đã bật | 149.1 API/SQL/fixture đạt phạm vi đã xác minh; thiếu một số thao tác UI cụ thể. |

## Lập phiếu kiểm: TC

[Nguồn đặc tả](../../docs-spec/06-testing/hang-hoa/kiem-kho/create-test-cases.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| TC-ICC-001 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-002 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-003 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-004 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-005 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-006 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-007 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-008 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-009 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-010 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-011 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-012 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-013 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-014 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-015 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-016 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-017 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-018 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-019 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-020 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-021 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-022 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-023 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-024 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-025 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-026 | Đạt local | 149.1 bộ tích hợp/UI/E2E stocktake. |
| TC-ICC-027 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| TC-ICC-028 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |

## Danh sách kiểm kho: AC

[Nguồn đặc tả](../../docs-spec/06-testing/hang-hoa/kiem-kho/list-acceptance-criteria.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| AC-IC-001 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-002 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-003 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-004 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-005 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-006 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-007 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-008 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-009 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-010 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-011 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-012 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-013 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-014 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-015 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-016 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-017 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-018 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-019 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-020 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-021 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-022 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-023 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-024 | Chưa đủ | Mẫu in/worker 151.6. |
| AC-IC-025 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-026 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-027 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-028 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-029 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-030 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-031 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-032 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-033 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-034 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-035 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-036 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-037 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-038 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-039 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-040 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-041 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-042 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-043 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-044 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-045 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-046 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-047 | Hoãn | Chủ dự án 23/12 chốt FT-IC-018 không sửa trực tiếp tồn ở Hàng hóa. |
| AC-IC-048 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-049 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-050 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-051 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-052 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-053 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-054 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-055 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-056 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-057 | Chưa đủ | Mẫu in/worker 151.6. |
| AC-IC-058 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-059 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-060 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-061 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-062 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-063 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-064 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-065 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-066 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-067 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-068 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-069 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-070 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-071 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-072 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-073 | Đạt phần đã bật | 149.1 stocktake-directory/files/favorites/finalization/draft-edit, UI & E2E; không tuyên bố đủ thao tác thủ công. |
| AC-IC-074 | Hoãn | Chủ dự án 23/12 chốt FT-IC-018 không sửa trực tiếp tồn ở Hàng hóa. |
| AC-IC-075 | Hoãn | Chủ dự án 23/12 chốt FT-IC-018 không sửa trực tiếp tồn ở Hàng hóa. |
| AC-IC-076 | Chưa đủ | Số đầu kỳ thật chờ DATA-01/PM-19. |
| AC-IC-077 | Chưa đủ | Thao tác kiểm kho thủ công giữ; nhánh tự sinh phiếu từ Hàng hóa hoãn FT-IC-018. |
| AC-IC-078 | Chưa đủ | Thao tác kiểm kho thủ công giữ; nhánh tự sinh phiếu từ Hàng hóa hoãn FT-IC-018. |
| AC-IC-079 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-080 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-081 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |
| AC-IC-082 | Chưa đủ | Chưa liên kết ca kiểm riêng trong lượt này; không đánh dấu đạt dựa trên tên suite. |

## Danh sách kiểm kho: TC/EC

[Nguồn đặc tả](../../docs-spec/06-testing/hang-hoa/kiem-kho/list-test-cases.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| TC-IC-001 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-002 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-003 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-004 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-005 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-006 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-007 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-008 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-009 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-010 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-011 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-012 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-013 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-014 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-015 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-016 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-017 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-018 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-019 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-020 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-021 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-022 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-023 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-024 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-025 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-026 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-027 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-028 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-029 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-030 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-031 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-032 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-033 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-034 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-035 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-036 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-037 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-038 | Hoãn phần tự sinh | FT-IC-018, chốt 23/12; kiểm thủ công không bị hoãn. |
| TC-IC-039 | Hoãn phần tự sinh | FT-IC-018, chốt 23/12; kiểm thủ công không bị hoãn. |
| TC-IC-040 | Chưa đủ | DATA-01/số đầu kỳ thật. |
| TC-IC-041 | Hoãn phần tự sinh | FT-IC-018, chốt 23/12; kiểm thủ công không bị hoãn. |
| TC-IC-042 | Hoãn phần tự sinh | FT-IC-018, chốt 23/12; kiểm thủ công không bị hoãn. |
| TC-IC-043 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-044 | Hoãn phần tự sinh | FT-IC-018, chốt 23/12; kiểm thủ công không bị hoãn. |
| TC-IC-045 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-046 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-047 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-048 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| EC-IC-001 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-002 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-003 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-004 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-005 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-006 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-007 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-008 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-009 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-010 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-011 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-012 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-013 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-014 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-015 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-016 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-017 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-018 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-019 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-020 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-021 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-022 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-023 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-024 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-025 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-026 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-027 | Hoãn phần tự sinh | FT-IC-018, chốt 23/12; kiểm thủ công không bị hoãn. |
| EC-IC-028 | Hoãn phần tự sinh | FT-IC-018, chốt 23/12; kiểm thủ công không bị hoãn. |
| EC-IC-029 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-030 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-031 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-032 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-033 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-034 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-035 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-036 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-037 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-038 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-039 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-040 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-041 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-042 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-043 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-044 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-045 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-046 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-047 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| EC-IC-048 | Chưa đủ | Chưa chứng minh từng ca; xem kết quả 149.1. |
| TC-IC-049 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-050 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |
| TC-IC-051 | Đạt phần đã bật | 149.1 suite kiểm kho; kiểm phạm vi API/fixture, chưa mọi thao tác UI. |

## Thiết lập Hàng hóa

[Nguồn đặc tả](../../docs-spec/06-testing/settings-goods-acceptance-test-cases.md)

| Mã AC / TC | Kết quả | Bằng chứng / phần còn mở |
|---|---|---|
| AC-SGO-001 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-002 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-003 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-004 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-005 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-006 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-007 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-008 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-009 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-010 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-011 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-012 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-013 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-014 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-015 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-016 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-017 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-018 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-019 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-020 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-021 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-022 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-023 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-024 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-025 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-026 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-027 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-028 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-029 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-030 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-031 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-032 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-033 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-034 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-035 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-036 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-037 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-038 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-039 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-040 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-041 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-042 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-043 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-044 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-045 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-046 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-047 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-048 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-049 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-050 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-051 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-052 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-053 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-054 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-055 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-056 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-057 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-058 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-059 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-060 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-061 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-062 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-063 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-064 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-065 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-066 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-067 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-068 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-069 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-070 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-071 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-072 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-073 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-074 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-075 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-076 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-077 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-078 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-079 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-080 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-081 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-082 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-083 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-084 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-085 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-086 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-087 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-088 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-089 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-090 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-091 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-092 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-093 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-094 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-095 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-096 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-097 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-098 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-099 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-100 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-101 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-102 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-103 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-104 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |
| AC-SGO-105 | Đạt phần local | Hồi quy 148 goods-settings/catalog-settings/units/attributes + quyền Staff; xem goods-settings-checklist, TC-SGO-X10 còn mở. |

## Mười mục Hàng hóa vẫn mở

| Mục | Kết luận và điều kiện đóng |
|---|---|
| HH11 | Tổng tồn/giá nhóm qua nhiều trang và nguồn cọc local đạt; còn Origin/giao hàng. |
| HH12 | 14/15 cột đã kiểm; Dự kiến hết hàng chờ BE-21. |
| HH30 | Một SKU mở, keyboard/tab/lỗi đạt; còn dự báo và nguồn chứng từ chưa bật. |
| HH32 | Tồn, định mức, giá vốn Admin và Khách đặt local đạt; còn dự báo. |
| HH33 | Thẻ kho 100 màn/50.000 file, nguồn chứng từ đang bật; điều chỉnh vốn độc lập và nguồn chưa tích hợp mở. |
| HH35 | Cùng loại, giá/tồn/Khách đặt bản thử; chưa nối Origin/giao hàng. |
| HH36 | Forecast unit có, dữ liệu 30 ngày chưa đủ, giữ tắt UI. |
| HH38 | Ngừng/kích hoạt, nhập/kiểm kho và không bán mới ở local; chưa website/POS thật. |
| HH42 | RBAC, keyboard/mobile, nguồn local; quyền luồng 151 và source production chưa kiểm. |
| HH44 | Hồi quy local và hồ sơ khôi phục lịch sử có, chưa staging/cutover/cơ sở dữ liệu thật. |

TC-SGO-X10 vẫn mở: báo cáo lọc nhóm. TEST-02/TEST-03/PM-15 không đóng khi chưa đối chiếu phần thiếu, CI và chủ shop xác nhận. Không làm các chức năng hoãn hoặc ẩn theo ADR.
